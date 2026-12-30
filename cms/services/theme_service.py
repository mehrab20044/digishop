import copy
import re

from django.db import transaction
from rest_framework.exceptions import ValidationError

from cms.models import SiteTheme
from cms.services.page_service import check_revision
from cms.services.validation import image_id, safe_link, text

DESIGN_DEFAULTS = {
    "accent": "#cefa79", "corners": "soft", "card_style": "outline",
    "motion": "expressive", "logo_id": None,
}
DEFAULT_THEME = {
    **DESIGN_DEFAULTS,
    "primary": "#006657", "background": "#ffffff", "surface": "#e1f3eb", "text": "#102d2b",
    "page_width": "standard", "font": "system",
    "banner": {"enabled": True, "title": "یک انتخاب هوشمند، برای هر روز تو.", "text": "محصولات را ببین و انتخاب مناسب خودت را پیدا کن.", "image_id": None, "button_label": "دیدن محصولات", "button_href": "/products"},
}


def luminance(color):
    values = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    linear = [value / 12.92 if value <= .04045 else ((value + .055) / 1.055) ** 2.4 for value in values]
    return sum(
        value * weight
        for value, weight in zip(
            linear,
            [.2126, .7152, .0722],
            strict=True,
        )
    )


def theme_config(data):
    """Expand pre-design-system snapshots without writing to the database."""
    if not isinstance(data, dict):
        raise ValidationError("ساختار تنظیمات ظاهر معتبر نیست.")
    result = {**DESIGN_DEFAULTS, **copy.deepcopy(data)}
    if "accent" not in data and result == {
        **DEFAULT_THEME, "primary": "#176b61", "surface": "#f0f7f5",
        "text": "#17212d", "font": "tahoma",
    }:
        return copy.deepcopy(DEFAULT_THEME)
    return result


def validate_theme(data):
    data = theme_config(data)
    if set(data) != set(DEFAULT_THEME):
        raise ValidationError("ساختار تنظیمات ظاهر معتبر نیست.")
    result = data
    for key in ("primary", "accent", "background", "surface", "text"):
        if not isinstance(result[key], str) or not re.fullmatch(r"#[a-fA-F0-9]{6}", result[key]):
            raise ValidationError({key: "رنگ معتبر شش‌رقمی انتخاب کنید."})
        result[key] = result[key].lower()
    for background in ("background", "surface"):
        values = sorted([luminance(result["text"]), luminance(result[background])])
        if (values[1] + .05) / (values[0] + .05) < 4.5:
            raise ValidationError({"text": "رنگ متن نسبت به پس‌زمینه خوانا نیست؛ رنگ تیره‌تر یا روشن‌تر انتخاب کنید."})
    choices = {
        "page_width": ("compact", "standard", "wide"),
        "font": ("tahoma", "system"),
        "corners": ("soft", "compact", "square"),
        "card_style": ("outline", "raised", "flat"),
        "motion": ("expressive", "subtle", "off"),
    }
    for key, options in choices.items():
        if result[key] not in options:
            raise ValidationError({key: "گزینهٔ انتخاب‌شده معتبر نیست."})
    result["logo_id"] = image_id(result["logo_id"])
    banner = result["banner"]
    allowed = {"enabled", "title", "text", "image_id", "button_label", "button_href"}
    if not isinstance(banner, dict) or set(banner) != allowed or type(banner["enabled"]) is not bool:
        raise ValidationError("ساختار بنر معتبر نیست.")
    banner["title"] = text(banner["title"], 160, banner["enabled"])
    banner["text"] = text(banner["text"], 2000)
    banner["image_id"] = image_id(banner["image_id"])
    banner["button_label"] = text(banner["button_label"], 80)
    banner["button_href"] = safe_link(banner["button_href"]) if banner["button_label"] else "/products"
    return result


def get_theme():
    row, _ = SiteTheme.objects.get_or_create(pk=1, defaults={"draft": copy.deepcopy(DEFAULT_THEME), "published": copy.deepcopy(DEFAULT_THEME)})
    return row


@transaction.atomic
def update_theme(actor, revision, data=None, publish=False):
    get_theme()
    row = SiteTheme.objects.select_for_update().get(pk=1)
    check_revision(row, revision)
    if data is not None:
        row.draft = validate_theme(data)
    if publish:
        row.published = validate_theme(row.draft)
    row.revision += 1
    row.updated_by = actor
    row.save()
    return row


def theme_document(config):
    from cms.models import PageImage
    result = theme_config(config or DEFAULT_THEME)
    logo = PageImage.objects.filter(pk=result["logo_id"]).first() if result["logo_id"] else None
    result["logo_url"] = logo.file.url if logo else None
    image = PageImage.objects.filter(pk=result["banner"].get("image_id")).first() if result["banner"].get("image_id") else None
    result["banner"]["image_url"] = image.file.url if image else None
    result["button_text"] = "#ffffff" if luminance(result["primary"]) < .179 else "#000000"
    return result
