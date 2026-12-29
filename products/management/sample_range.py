"""Extra fictional product families for local storefront QA."""
from copy import deepcopy

BRANDS = (("ویرا", "vira"), ("نواکس", "novax"), ("رایانیک", "rayanik"), ("آتریس", "atris"))
# Image template, family, optional department, and four price/spec tiers.
RANGE = (
    (0, "گوشی", "Lite", None, "حافظهٔ RAM", ("۴", "۶", "۸", "۱۲"), "گیگابایت", (8990, 12490, 15800, 21700)),
    (1, "گوشی", "Max", None, "دوربین اصلی", ("۴۸", "۵۰", "۱۰۸", "۲۰۰"), "مگاپیکسل", (28600, 39990, 58350, 87900)),
    (2, "لپ‌تاپ", "Book", None, "حافظهٔ RAM", ("۸", "۱۶", "۲۴", "۳۲"), "گیگابایت", (32500, 44900, 63700, 105000)),
    (3, "هدفون", "Wave", ("هدفون دورگوشی", "over-ear"), "شارژدهی اسمی", ("۲۸", "۳۵", "۴۸", "۶۰"), "ساعت", (1990, 3890, 6250, 12600)),
    (4, "هندزفری", "Buds", ("هندزفری بی‌سیم", "wireless-buds"), "قطر درایور", ("۸", "۹", "۱۰", "۱۲"), "میلی‌متر", (790, 1590, 2990, 5450)),
    (5, "ساعت هوشمند", "Fit", None, "ظرفیت باتری", ("۲۴۰", "۲۸۰", "۳۲۰", "۴۱۰"), "میلی‌آمپرساعت", (1390, 2390, 4800, 9200)),
    (6, "اسپیکر", "Beat", ("اسپیکر قابل حمل", "portable-audio"), "توان خروجی اسمی", ("۵", "۱۰", "۱۶", "۲۴"), "وات", (980, 1780, 2980, 4590)),
    (7, "پاوربانک", "Volt", ("پاوربانک", "power-banks"), "توان تک‌درگاه USB-C", ("۱۸", "۲۲٫۵", "۳۰", "۴۵"), "وات", (1190, 1760, 2430, 3290)),
)


def expand(products):
    for tier, (brand, key) in enumerate(BRANDS):
        for offset in range(len(RANGE)):
            index, kind, series, category, field, values, unit, prices = RANGE[(offset + tier) % len(RANGE)]
            row = deepcopy(products[index])
            model = f"{series} {tier + 1}0"
            spec = f"{values[tier]} {unit}"
            row["brand"] = {"name": brand, "slug": f"digishop-demo-{key}"}
            if category:
                row["category"] = {"name": category[0], "slug": f"digishop-demo-{category[1]}"}
            row["slug"] = f"digishop-demo-{key}-{series.lower()}-{tier + 1}0"
            row["name"] = f"{kind} {brand} مدل {model}"
            row["image_alt"] = f"تصویر نمونهٔ {row['name']}"
            row["attributes"][field] = spec
            row["short_description"] = f"{field} {spec} · ضمانت {12 + 6 * tier} ماهه (آزمایشی)"
            row["long_description"] = (
                f"{row['name']} با {field} {spec} عرضه می‌شود. "
                "برای بررسی سازگاری و اقلام داخل جعبه جدول مشخصات را ببینید. "
                "این محصول و قیمت آن برای آزمون محلی ساخته شده‌اند و تصویر صرفاً نمونه است."
            )
            for n, variant in enumerate(row["variants"]):
                variant["sku"] = f"DS-{key.upper()}-{index}-{tier}-{n}"
                variant["price"] = (prices[tier] + n * max(50, prices[tier] // 15)) * 1000
                variant["stock"] = 0 if (tier, index) in {(0, 2), (2, 6)} else (1, 0, 6, 12, 24)[(index + n + tier) % 5]
            yield row
