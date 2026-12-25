from urllib.parse import quote

from django.http import (
    Http404,
    HttpResponse,
    HttpResponsePermanentRedirect,
    JsonResponse,
)
from django.utils.html import escape
from django.views.decorators.http import require_GET

from seo.services.canonical_service import canonical_document, public_origin
from seo.canonical_views import inject_canonical

from products.models import Category
from products.services.category_url_service import PREFIX, breadcrumbs, current_paths, resolve_path


def metadata(request, path):
    resolved = resolve_path(path)
    if resolved is None:
        raise Http404("دسته پیدا نشد")
    category, canonical_path = resolved
    url = PREFIX + quote(canonical_path, safe="/")
    return category, url


@require_GET
def category_resolve(request):
    category_id = request.GET.get("id")
    path = request.GET.get("path", "")
    if category_id and category_id.isascii() and category_id.isdigit():
        path = current_paths().get(int(category_id), "")
    category, url = metadata(request, path)
    return JsonResponse({"id": category.pk, "name": category.name, "description": category.description, "url": url, "breadcrumbs": breadcrumbs(category)})


@require_GET
def category_sitemap(request):
    paths = current_paths()
    from seo.services.page_rules import sitemap_ids
    permitted = sitemap_ids("category", paths)
    paths = {pk: path for pk, path in paths.items() if pk in permitted}
    entries = "".join("<url><loc>" + str(escape(public_origin(request) + PREFIX + quote(path, safe="/"))) + "</loc></url>" for path in paths.values())
    return HttpResponse('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + entries + '</urlset>', content_type="application/xml")


@require_GET
def category_page(request, path):
    from pathlib import Path

    from django.conf import settings
    category, url = metadata(request, path.rstrip("/"))
    if request.path != url and quote(request.path, safe="/%") != url:
        query = request.META.get("QUERY_STRING", "")
        return HttpResponsePermanentRedirect(url + ("?" + query if query else ""))
    index = Path(settings.BASE_DIR) / "frontend" / "dist" / "index.html"
    if not index.is_file():
        return HttpResponse("Frontend build missing. Run npm run build.", status=503)
    html = index.read_text(encoding="utf-8")
    seo = canonical_document(request, request.get_full_path())
    if category.description.strip():
        content = f'<section class="sf-category-description"><h2>دربارهٔ {escape(category.name)}</h2><p style="white-space:pre-wrap">{escape(category.description)}</p></section>'
        html = html.replace('<div id="root"></div>', '<div id="root">' + content + '</div>')
    return HttpResponse(inject_canonical(html, seo))
