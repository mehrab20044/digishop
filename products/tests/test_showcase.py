from django.test import TestCase, override_settings
from django.utils import timezone

from orders.models import Coupon
from products.models import Category, Product


@override_settings(DEBUG=False, STOREFRONT_PUBLIC_COUPON="")
class ShowcaseTests(TestCase):
    def feed(self):
        response = self.client.get("/products/api/v1/products/showcase/")
        self.assertEqual(response.status_code, 200)
        return response.json()

    def test_only_public_products_and_explicit_public_coupon(self):
        category = Category.objects.create(name="Audio", slug="audio")
        for slug, active in (("visible", True), ("hidden", False)):
            Product.objects.create(
                category=category, name=slug, slug=slug, stock=2, price=800000,
                status=Product.Status.PUBLISHED, is_active=active,
            )
        Coupon.objects.create(code="LOCAL10", active=True, percent=10)
        coupon = Coupon.objects.create(code="PUBLIC", active=True, percent=15)
        feed = self.feed()
        self.assertEqual([row["slug"] for row in feed["results"]], ["visible"])
        self.assertEqual(feed["hot_ids"], [])
        self.assertIsNone(feed["offer"])
        with self.settings(STOREFRONT_PUBLIC_COUPON="PUBLIC"):
            self.assertEqual(self.feed()["offer"], {"code": "PUBLIC", "percent": 15})
            coupon.expires_at = timezone.now()
            coupon.save()
            self.assertIsNone(self.feed()["offer"])

    def test_brand_ranking_and_catalog_filter(self):
        from products.models import Brand

        category = Category.objects.create(name="Audio")
        for name, count in [("First", 2), ("Second", 1), ("Hidden", 3)]:
            brand = Brand.objects.create(name=name, slug=name.lower())
            for i in range(count):
                Product.objects.create(
                    name=name, slug=f"{name}-{i}", brand=brand, category=category, stock=2,
                    price=800000, status=Product.Status.PUBLISHED, is_active=name != "Hidden",
                )
        brands = self.feed()["top_brands"]
        self.assertEqual([(b["name"], b["count"]) for b in brands], [("First", 2), ("Second", 1)])
        data = self.client.get("/products/api/v1/products/", {"brand": "First", "in_stock": "true"}).json()
        self.assertEqual(data["count"], 2)
        self.assertTrue(all(row["brand"]["name"] == "First" for row in data["results"]))

    def test_best_sellers_order_by_completed_units_then_newest(self):
        from datetime import timedelta
        from uuid import uuid4

        from django.contrib.auth import get_user_model
        from orders.models import Order, OrderItem

        customer = get_user_model().objects.create_user(phone="09123456780")
        category = Category.objects.create(name="Audio")
        products = [
            Product.objects.create(
                name=name, slug=name, category=category, stock=10, price=10000,
                status=Product.Status.PUBLISHED, is_active=True,
            ) for name in ("first", "second", "third", "fourth")
        ]
        for index, status, units in [
            (0, Order.Status.PAID, 2), (0, Order.Status.SHIPPED, 3),
            (1, Order.Status.DELIVERED, 4), (2, Order.Status.CANCELLED, 50),
            (3, Order.Status.PENDING_PAYMENT, 60),
        ]:
            order = Order.objects.create(
                user=customer, request_id=uuid4(), status=status, subtotal=units * 10000,
                total=units * 10000, shipping_cost=0, expires_at=timezone.now() + timedelta(days=1),
            )
            OrderItem.objects.create(
                order=order, product=products[index], quantity=units,
                unit_price=10000, line_total=units * 10000,
            )
        response = self.client.get("/products/api/v1/products/", {"ordering": "-sales"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual([p["slug"] for p in response.json()["results"]],
                         ["first", "second", "fourth", "third"])
