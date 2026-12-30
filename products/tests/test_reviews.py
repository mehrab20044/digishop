import pytest
from rest_framework.test import APIClient

from products.models import Category, Product, ProductReview


@pytest.mark.django_db
def test_product_reviews(django_user_model):
    product = Product.objects.create(
        name="Phone", slug="phone", price=100, stock=5, is_active=True,
        category=Category.objects.create(name="Phones", slug="phones"),
    )
    api = APIClient()
    public = f"/products/api/v1/products/{product.pk}/reviews/"
    submit = f"/api/v1/customer/products/{product.pk}/reviews/"
    payload = {"rating": 4, "body": "Good phone", "approved": True}
    assert api.post(submit, payload).status_code in (401, 403)
    author = django_user_model.objects.create(phone="09123456780")
    api.force_authenticate(user=author)
    assert api.post(submit, {**payload, "rating": 6}).status_code == 400
    assert api.post(submit, payload).status_code == 201
    assert api.post(submit, payload).status_code == 409
    assert api.get(public).json()["count"] == 0
    ProductReview.objects.update(approved=True)
    for i in range(5):
        ProductReview.objects.create(product=product, rating=1, approved=True, body="OK!",
            author=django_user_model.objects.create(phone=f"0912345679{i}"))
    result = api.get(public).json()
    assert result["count"] == 6 and result["average"] == 1.5 and result["more"]
    last = api.get(public, {"before": result["results"][-1]["id"]}).json()
    assert not last["more"] and len(last["results"]) == 1
    assert last["results"][0]["body"] == payload["body"]
    assert set(last["results"][0]) == {"id", "body", "rating", "created_at"}
    product.is_active = False
    product.save()
    assert api.get(public).status_code == api.post(submit, payload).status_code == 404
