from django.db.models import Avg, Case, Count, Q, TextField, Value, When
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

from .serializers import CategorySerializer, ProductSerializer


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
        queryset = ProductService.get_active_products()
        return ProductFilter._with_effective_price(queryset)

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
