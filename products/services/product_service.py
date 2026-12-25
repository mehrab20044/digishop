from django.db.models import Prefetch

from products.models import Category, Product, ProductAttributeValue, ProductVariant


class ProductService:
    @staticmethod
    def get_active_products():
        return (
            Product.objects.filter(
                is_active=True,
                status=Product.Status.PUBLISHED,
            )
            .select_related("category")
            .prefetch_related("images")
            .order_by("-created_at")
        )

    @staticmethod
    def catalog_products():
        return (
            ProductService.get_active_products()
            .select_related("brand")
            .prefetch_related(
                Prefetch("attribute_values", queryset=ProductAttributeValue.objects.select_related("attribute")),
                Prefetch("variants", queryset=ProductVariant.objects.order_by("price", "id"),
                         to_attr="catalog_variants"),
            )
            .order_by("-created_at")
        )

    @staticmethod
    def get_categories():
        return Category.objects.all().order_by("name")