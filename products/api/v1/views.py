from datetime import timedelta

from django.conf import settings
from django.utils import timezone
from django.db.models import Sum, Avg, Case, Count, Max, OuterRef, Q, Subquery, TextField, Value, When
from django.db.models.functions import Replace
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import permissions, serializers
from rest_framework.decorators import action
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from rest_framework.views import APIView
from rest_framework.viewsets import ReadOnlyModelViewSet

from products.models import ProductReview
from products.filters import ProductFilter
from products.services.category_query_service import public_category_tree
from products.services.product_service import ProductService

from .serializers import CategorySerializer, ProductSerializer, ShowcaseSerializer


class CategoryViewSet(ReadOnlyModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        return ProductService.get_categories()

    @action(
        detail=False,
        methods=["get"],
        pagination_class=None,
    )
    def tree(self, request):
        return Response(public_category_tree())



def normalized_field(field):
    for source, target in (("ي", "ی"), ("ك", "ک"), ("\u200c", " ")):
        field = Replace(field, Value(source), Value(target), output_field=TextField())
    return field


class ProductSearchFilter(SearchFilter):
    def get_search_terms(self, request):
        table = str.maketrans("يك\u200c", "یک ")
        return [term.translate(table) for term in super().get_search_terms(request)]

    def filter_queryset(self, request, queryset, view):
        terms = self.get_search_terms(request)
        if not terms:
            return queryset
        queryset = queryset.alias(
            search_name=normalized_field("name"),
            search_description=normalized_field("description"),
        )
        queryset = super().filter_queryset(request, queryset, view)
        title_match = Q()
        for term in terms:
            title_match &= Q(search_name__icontains=term)
        return queryset.alias(search_rank=Case(When(title_match, then=0), default=1))


class ProductOrderingFilter(OrderingFilter):
    def filter_queryset(self, request, queryset, view):
        if request.query_params.get(self.ordering_param) != "-sales":
            return super().filter_queryset(request, queryset, view)

        from orders.models import Order, OrderItem

        # Aggregate separately so joins used by filters cannot multiply units sold.
        sales = OrderItem.objects.filter(
            product_id=OuterRef("pk"),
            order__status__in=[Order.Status.PAID, Order.Status.SHIPPED, Order.Status.DELIVERED],
        ).order_by().values("product_id").annotate(units=Sum("quantity")).values("units")
        return queryset.order_by(Subquery(sales).desc(nulls_last=True), "-created_at", "-pk")

    def get_ordering(self, request, queryset, view):
        ordering = super().get_ordering(request, queryset, view)

        if not request.query_params.get(self.ordering_param) and ProductSearchFilter().get_search_terms(request):
            return ["search_rank", "-created_at", "-pk"]

        if not ordering:
            return ordering

        return [
            item.replace("effective_price", "_effective_price")
            if item.lstrip("-") == "effective_price"
            else item
            for item in ordering
        ]


class ReviewInput(serializers.Serializer):
    rating = serializers.IntegerField(min_value=1, max_value=5)
    body = serializers.CharField(min_length=3, max_length=1500)


class ProductViewSet(ReadOnlyModelViewSet):
    serializer_class = ProductSerializer
    permission_classes = [permissions.AllowAny]

    filter_backends = [
        DjangoFilterBackend,
        ProductSearchFilter,
        ProductOrderingFilter,
    ]
    filterset_class = ProductFilter
    search_fields = ["search_name", "search_description"]

    ordering_fields = ["effective_price", "created_at"]
    ordering = ["-created_at"]

    def get_queryset(self):
        queryset = ProductService.catalog_products()
        return ProductFilter._with_effective_price(queryset)

    @action(detail=False, methods=["get"], filter_backends=[], pagination_class=None)
    def showcase(self, request):
        from orders.models import Coupon, Order, OrderItem

        now = timezone.now()
        catalog = self.get_queryset()
        available = ProductFilter({"in_stock": "true"}, queryset=catalog).qs
        hot_ids = list(OrderItem.objects.filter(
            order__status__in=[Order.Status.PAID, Order.Status.SHIPPED, Order.Status.DELIVERED],
            order__created_at__gte=now - timedelta(days=30),
            product_id__in=available.values("pk"),
        ).values("product_id").annotate(sold=Sum("quantity"))
            .order_by("-sold", "product_id").values_list("product_id", flat=True)[:10])
        # Rank across the whole available catalog, independently of the recent products limit.
        brands = list(available.exclude(brand=None).exclude(brand__name="متفرقه")
                      .values("brand_id", "brand__name")
                      .annotate(total=Count("pk", distinct=True), sample=Max("pk"))
                      .order_by("-total", "brand__name")[:12])
        samples = catalog.in_bulk([row["sample"] for row in brands])
        serializer = ShowcaseSerializer(context=self.get_serializer_context())
        top_brands = [
            {"id": row["brand_id"], "name": row["brand__name"], "count": row["total"],
             "images": serializer.get_images(samples[row["sample"]])}
            for row in brands if row["sample"] in samples
        ]
        recent = catalog.order_by("-created_at", "-pk").values("pk")[:48]
        items = catalog.filter(Q(pk__in=recent) | Q(pk__in=hot_ids)).order_by("-created_at", "-pk")
        offer = None
        public_code = settings.STOREFRONT_PUBLIC_COUPON or ("LOCAL10" if settings.DEBUG else "")
        if public_code:
            offer = Coupon.objects.filter(
                Q(expires_at__isnull=True) | Q(expires_at__gt=now),
                code=public_code, active=True, minimum=0,
            ).values("code", "percent").first()
        return Response({
            "results": ShowcaseSerializer(items, many=True, context=self.get_serializer_context()).data,
            "hot_ids": hot_ids,
            "top_brands": top_brands,
            "offer": offer,
        })

    @action(detail=True, methods=["get"], filter_backends=[])
    def reviews(self, request, pk=None):
        product = self.get_object()
        reviews = product.reviews.filter(approved=True)
        summary = reviews.aggregate(count=Count("id"), average=Avg("rating"))
        cursor = serializers.IntegerField(min_value=1, max_value=2**63 - 1).run_validation(
            request.query_params.get("before", 2**63 - 1)
        )
        rows = list(reviews.filter(id__lt=cursor).order_by("-id").values(
            "id", "rating", "body", "created_at"
        )[:6])
        return Response({**summary, "results": rows[:5], "more": len(rows) > 5})


class SubmitReview(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        product = get_object_or_404(ProductService.get_active_products(), pk=pk)
        form = ReviewInput(data=request.data)
        form.is_valid(raise_exception=True)
        _, created = ProductReview.objects.get_or_create(
            product=product, author=request.user, defaults=form.validated_data,
        )
        if not created:
            return Response({"detail": "قبلاً برای این محصول دیدگاه ثبت کرده‌اید."}, status=409)
        return Response({"approved": False}, status=201)
