"""Initial document head and public metadata endpoint for the storefront."""

import json
import re
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.http import HttpResponse, HttpResponsePermanentRedirect, JsonResponse
from django.utils.html import escape
from django.views.decorators.http import require_safe

from seo.services.canonical_service import canonical_document

TAG = re.compile(r"<link\b[^>]*\brel\s*=\s*(['\"])canonical\1[^>]*>|<meta\b[^>]*\bname\s*=\s*(['\"])robots\2[^>]*>", re.I)


def inject_canonical(html, data):
    html = TAG.sub("", html)
    html = re.sub(r'<script\b[^>]*\bid=[\'\"]seo-canonical[\'\"][^>]*>[\s\S]*?</script>', "", html, flags=re.I)
    head = f'<meta name="robots" content="{escape(data["robots"])}">'
    if data.get("canonical"):
        head += f'<link rel="canonical" href="{escape(data["canonical"])}">'
    if data.get("display_title"):
        html = re.sub(r"<title\b[^>]*>[\s\S]*?</title>|<meta\b[^>]*(?:name=.description.|property=.og:[\w:]+.)[^>]*>", "", html, flags=re.I)
        html = re.sub(r'<script id="store-schema"[^>]*>[\s\S]*?</script>', "", html)
        title = escape(data["display_title"])
        description = escape(data["description"])
        head += f'<title>{title}</title><meta name="description" content="{description}">'
        for key, value in (("title", data["display_title"]), ("description", data["description"]),
                           ("url", data["canonical"]), ("type", "website"), ("image", data.get("image"))):
            if value:
                head += f'<meta property="og:{key}" content="{escape(value)}">'
        if data.get("structured"):
            schema = json.dumps(data["structured"], ensure_ascii=False).replace("<", "\\u003c")
            head += f'<script id="store-schema" type="application/ld+json">{schema}</script>'
    payload = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    head += f'<script id="seo-canonical" type="application/json">{payload}</script>'
    return re.sub(r"</head\s*>", lambda _: head + "</head>", html, count=1, flags=re.I)


@require_safe
def canonical_metadata(request):
    try:
        data = canonical_document(request, request.GET.get("url", "/"))
    except ImproperlyConfigured:
        return JsonResponse({"detail": "Public storefront origin is not configured."}, status=503)
    response = JsonResponse(data)
    response["Cache-Control"] = "no-store"
    return response


@require_safe
def storefront_document(request, pk=None):
    try:
        data = canonical_document(request, request.get_full_path())
    except ImproperlyConfigured:
        return HttpResponse("Public storefront origin is not configured.", status=503)
    if data["redirect"]:
        return HttpResponsePermanentRedirect(data["redirect"])
    index = Path(settings.BASE_DIR) / "frontend/dist/index.html"
    if not index.is_file():
        return HttpResponse("Frontend build missing. Run npm run build.", status=503)
    html = index.read_text(encoding="utf-8")
    if getattr(settings, "PORTFOLIO_DEMO", False):
        html = html.replace("</head>", '<meta name="portfolio-demo" content="true"></head>')
    response = HttpResponse(inject_canonical(html, data))
    response["Cache-Control"] = "no-cache"
    response["X-Robots-Tag"] = data["robots"]
    return response
