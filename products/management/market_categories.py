"""Storefront fixture hierarchy. Use the same write paths as the category dashboard."""
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management.base import CommandError
from products.services.category_url_service import normalize_slug

from products.models import Attribute, Category, CategoryAttribute, Product, ProductAttributeValue, ProductImage
from products.services.attribute_service import validate_product_specs
from products.services.category_service import category_tree_write_lock, save_category
from products.services.category_showcase_service import (
    home_category_ids, replace_category_image, set_home_categories,
)

TREE = {
    "موبایل و تبلت": {
        "دستگاه‌های همراه": ["گوشی موبایل", "تبلت"],
        "شارژر و پاوربانک": ["پاوربانک", "شارژر دیواری"],
        "پوشیدنی‌ها": ["ساعت هوشمند"],
    },
    "کامپیوتر و تجهیزات": {
        "رایانه و نمایشگر": ["لپ‌تاپ", "مانیتور"],
        "لوازم جانبی کامپیوتر": {
            "ورودی‌ها": ["کیبورد", "ماوس"],
            "ذخیره‌سازی": ["فلش مموری", "هارد اکسترنال"],
        },
    },
    "صوت و تصویر": {
        "هدفون و هندزفری": ["هدفون دورگوشی", "هندزفری بی‌سیم"],
        "سیستم صوتی": {"اسپیکر": ["اسپیکر قابل حمل"]},
        "تصویر": ["تلویزیون", "دوربین دیجیتال"],
    },
    "بازی و سرگرمی": ["کنسول بازی", "دسته بازی"],
    "خرید بر اساس کاربرد": ["میز کار", "بازی خانگی", "سفر و رفت‌وآمد"],
}

ALSO = {
    "میز کار": ["لپ‌تاپ", "کیبورد", "ماوس", "مانیتور"],
    "بازی خانگی": ["تلویزیون", "دسته بازی", "کنسول بازی", "مانیتور"],
    "سفر و رفت‌وآمد": ["پاوربانک", "هندزفری بی‌سیم", "ساعت هوشمند", "اسپیکر قابل حمل"],
}
PAIRS = [
    ("گوشی موبایل", "پاوربانک"), ("گوشی موبایل", "هندزفری بی‌سیم"),
    ("گوشی موبایل", "ساعت هوشمند"), ("تبلت", "شارژر دیواری"),
    ("لپ‌تاپ", "ماوس"), ("لپ‌تاپ", "هارد اکسترنال"), ("کیبورد", "ماوس"),
    ("کنسول بازی", "دسته بازی"), ("کنسول بازی", "تلویزیون"),
    ("دوربین دیجیتال", "ذخیره‌سازی"), ("مانیتور", "بازی خانگی"),
]
FEATURED = ["گوشی موبایل", "لپ‌تاپ", "هدفون و هندزفری", "بازی و سرگرمی", "ساعت هوشمند"]


def primary_names(tree=TREE):
    for name in tree:
        if isinstance(tree, dict):
            if name == "اسپیکر":
                yield name
            else:
                yield from primary_names(tree[name])
        elif name not in ALSO:
            yield name


def build_market_tree(rows):
    by_name = {}
    for row in rows:
        by_name.setdefault(row["category"], []).append("qa-" + row["code"].lower())
    # Small, custom fixture files can use categories outside the bundled taxonomy.
    if not set(primary_names()).issubset(by_name):
        return None

    with category_tree_write_lock():
        nodes = {}
        products = Product.objects.filter(slug__in=[s for slugs in by_name.values() for s in slugs])
        records = {p.slug: p for p in products.select_related("category", "brand")}
        photos = {p.product_id: p.image for p in ProductImage.objects.filter(
            product__in=products, is_primary=True,
        )}
        leaves = {key: records[slugs[0]].category for key, slugs in by_name.items()}
        for name, slugs in by_name.items():
            if any(records[s].category_id != leaves[name].pk for s in slugs) or leaves[name].name != name:
                raise CommandError(f"Unexpected primary category for {name}. Review local edits.")

        by_name["اسپیکر قابل حمل"] = [
            s for s in by_name["اسپیکر"] if "قابل حمل" in records[s].name
        ]
        for group, sources in ALSO.items():
            by_name[group] = [s for key in sources for s in by_name[key]]

        def branch(children, parent=None):
            members = []
            for position, name in enumerate(children, 1):
                subtree = children[name] if isinstance(children, dict) else []
                slug = normalize_slug(name)
                node = leaves.get(name) or Category.objects.filter(slug=slug).first()
                if not node and name in ("هدفون و هندزفری", "شارژر و پاوربانک", "اسپیکر قابل حمل"):
                    node = Category.objects.filter(name=name, parent=None, products=None).first()
                if node and (node.name != name or node.products.exclude(pk__in=products).exists()):
                    raise CommandError(f"Category conflict: {name}")
                data = dict(name=name, slug=slug, parent_id=parent.pk if parent else None,
                            sort_order=position * 10, description=f"بررسی مشخصات و مقایسهٔ قیمت {name}")
                if not node or node.slug != slug or node.parent_id != data["parent_id"]:
                    node = save_category(data=data, category_id=node.pk if node else None)
                nodes[name] = node
                own = [records[s] for s in by_name.get(name, [])]
                if name in ALSO or name == "اسپیکر قابل حمل":
                    node.listed_products.add(*own)
                items = own + branch(subtree, node)
                members.extend(items)
                if items and (not node.image or not node.image.storage.exists(node.image.name)):
                    photo = next((photos[p.pk] for p in items if p.pk in photos), None)
                    if photo:
                        with photo.open("rb") as file:
                            replace_category_image(category_id=node.pk, upload=SimpleUploadedFile(
                                photo.name.split("/")[-1], file.read(),
                            ))
            return members

        branch(TREE)
        for left, right in PAIRS:
            node = nodes[left]
            related = set(node.related_categories.values_list("pk", flat=True))
            if nodes[right].pk not in related:
                save_category(category_id=node.pk, data={"related_category_ids": sorted(related | {nodes[right].pk})})

        # An inherited required rule, populated before validation on published products.
        attr, _ = Attribute.objects.get_or_create(
            slug="market-maker", defaults={"name": "برند سازنده"},
        )
        for name in TREE.keys() - {"خرید بر اساس کاربرد"}:
            CategoryAttribute.objects.get_or_create(
                category=nodes[name], attribute=attr, defaults={"required": True},
            )
        ProductAttributeValue.objects.bulk_create([
            ProductAttributeValue(product=p, attribute=attr, value=p.brand.name)
            for p in records.values()
        ], ignore_conflicts=True)
        for product in records.values():
            validate_product_specs(product, require_all=True)
        current = home_category_ids()
        if not current:
            set_home_categories([nodes[name].pk for name in FEATURED], current)
        return len(nodes)
