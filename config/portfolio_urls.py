"""Serve the built storefront and assets on one loopback port for QA."""
from django.conf import settings
from django.conf.urls.static import static
from django.urls import path, re_path
from django.views.static import serve

from cms.views import store_error
from config.urls import urlpatterns as base
from seo.canonical_views import storefront_document

dist = settings.BASE_DIR / "frontend" / "dist"
urlpatterns = [
    *base,
    *static("/assets/", document_root=dist / "assets"),
    path("favicon.svg", serve, {"document_root": dist, "path": "favicon.svg"}),
    re_path(r"^(?:cart|checkout|login|account|orders|payments/fake)(?:/.*)?$", storefront_document),
    re_path(r"^(?!api/|products/api/|media/|assets/).*", lambda request: store_error(request, 404)),
]
