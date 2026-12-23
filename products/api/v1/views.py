from django.db.models import Case, Q, TextField, Value, When
from django.db.models.functions import Replace
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import permissions
from rest_framework.decorators import action
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.response import Response
from rest_framework.viewsets import ReadOnlyModelViewSet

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
