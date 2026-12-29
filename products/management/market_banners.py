"""Install the optional home campaigns from the verified market gallery."""
from io import BytesIO
from uuid import NAMESPACE_URL, uuid5

from PIL import Image
from django.core.files.base import ContentFile
from django.core.management.base import CommandError
from django.db import transaction

from cms.models import BannerSet, PageImage
from cms.services.banner_service import get_banners, update_banners
from products.models import Product


@transaction.atomic
def seed_market_banners(campaigns, rows, archive):
    if not campaigns:
        return 0
    by_code = {row["code"]: row for row in rows}
    get_banners()
    record = BannerSet.objects.select_for_update().get(pk=1)
    if record.draft != record.published:
        return 0
    # Fresh installations may contain a text-only theme placeholder.
    kept = [row for row in record.draft if not (
        record.revision == 1 and row["id"] == "legacy-home"
        and not any(row.get(key) for key in ("image_id", "mobile_image_id", "video_id", "mobile_video_id"))
    )]
    heroes = {row["id"]: row for row in kept if row["placement"] == "hero"}
    if heroes and set(heroes) != {"market-" + entry["code"] for entry in campaigns}:
        return 0

    banners = []
    for entry in campaigns:
        code = entry["code"]
        if code not in by_code:
            raise CommandError(f"Unknown banner product: {code}")
        product = Product.objects.get(slug="qa-" + code.lower())
        filename = by_code[code]["images"][0]["file"]
        image_id = uuid5(NAMESPACE_URL, "digishop:market-banner:" + filename)
        if heroes and heroes["market-" + code]["image_id"] != str(image_id):
            continue
        image = PageImage.objects.filter(pk=image_id).first()
        if not image or not image.file.storage.exists(image.file.name):
            content = archive.read(filename)
            with Image.open(BytesIO(content)) as source:
                width, height = source.size
            if image is None:
                image = PageImage(id=image_id, width=width, height=height)
            image.file.save(filename, ContentFile(content))
        banners.append({
            "id": "market-" + code, "placement": "hero", "enabled": True,
            "title": entry["title"], "body": entry["model"], "alt": product.name[:250],
            "image_id": str(image_id), "mobile_image_id": None, "fit": "contain",
            "show_text": True, "button_label": "دیدن محصول", "href": f"/products/{product.pk}",
            "start_at": None, "end_at": None, "interval": 6,
        })

    if heroes:
        return 0
    update_banners(None, record.revision, [*kept, *banners], publish=True)
    return len(banners)
