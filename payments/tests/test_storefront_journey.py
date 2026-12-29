from secrets import token_hex
from unittest.mock import patch
from uuid import uuid4

import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient

from accounts.models import Address
from orders.models import Coupon, Order, StoreSettings
from products.models import Category, Product


@pytest.mark.django_db
@override_settings(DEBUG=True, PAYMENTS_FAKE_ENABLED=True)
def test_guest_checkout_cancel_retry_and_track():
    cache.clear()
    api = APIClient()

    def post(path, **data):
        response = api.post(f"/api/v1/{path}/", data, format="json")
        assert response.status_code in (200, 201), response.data
        return response.data

    customer = get_user_model().objects.create_user(
        phone="09120000001", first_name="مشتری", last_name="آزمایشی"
    )
    address = Address.objects.create(
        user=customer, recipient_name="مشتری آزمایشی", recipient_phone=customer.phone,
        province="تهران", city="تهران", street_address="خیابان آزمایشی",
        building_number="1", postal_code="1234567890", is_default=True,
    )
    StoreSettings.objects.create(shipping_cost=50000, express_cost=90000)
    Coupon.objects.create(code="DEMO10", percent=10, active=True)
    product = Product.objects.create(
        category=Category.objects.create(name="صدا", slug="audio"),
        name="هدفون", slug="headphones", price=100000, stock=5,
        is_active=True, status=Product.Status.PUBLISHED,
    )
    token = token_hex(32)
    api.credentials(HTTP_X_CART_TOKEN=token)
    item = dict(product_id=product.pk, quantity=2, request_id=str(uuid4()))
    post("cart/items", **item)
    assert post("cart/items", **item)["item_count"] == 2

    api.credentials()
    with patch("accounts.services.auth_service.send_otp") as sms:
        post("auth/otp/request", phone=customer.phone)
        session = post("auth/otp/verify", phone=customer.phone, code=sms.call_args.args[1])
    bearer = f"Bearer {session['access']}"
    api.credentials(HTTP_AUTHORIZATION=bearer, HTTP_X_CART_TOKEN=token)
    assert post("cart/merge")["item_count"] == 2
    api.credentials(HTTP_AUTHORIZATION=bearer)
    checkout = dict(address_id=address.pk, coupon_code="demo10", shipping_method="express")
    quote = post("orders/preview", **checkout)
    assert quote["discount"] == 20000
    assert quote["total"] == 270000
    checkout.update(expected_total=quote["total"], request_id=str(uuid4()))
    order = post("orders", **checkout)
    assert post("orders", **checkout)["id"] == order["id"]
    assert api.get("/api/v1/cart/").data["item_count"] == 0

    for outcome, status in (("cancel", "cancelled"), ("success", "succeeded")):
        attempt = post("payments/start", order_id=order["id"], request_id=str(uuid4()))
        gateway = f"payments/fake/{attempt['payment']['id']}"
        assert post(f"{gateway}/decision", outcome=outcome)["status"] == status
        assert post(f"{gateway}/verify")["status"] == status
        receipt = api.get(f"/api/v1/orders/{order['id']}/").data
        expected = Order.Status.PAID if outcome == "success" else Order.Status.PENDING_PAYMENT
        assert receipt["status"] == expected
        assert receipt["total"] == quote["total"]
        product.refresh_from_db()
        assert product.stock == 3
        feed = api.get("/products/api/v1/products/showcase/")
        assert feed.status_code == 200
        assert feed.data["hot_ids"] == ([product.pk] if outcome == "success" else [])
    assert Order.objects.count() == 1
