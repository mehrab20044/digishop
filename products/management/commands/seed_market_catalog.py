"""Load a pinned local QA catalog. No seller accounts or real buyers are imported."""
import hashlib
import json
import re
import time
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit
from urllib.request import urlopen
from zipfile import ZipFile

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from products.management.commands.seed_demo_catalog import named_record
from products.management.market_banners import seed_market_banners
from products.management.market_categories import build_market_tree
from products.models import (
    Attribute, Brand, Category, CategoryAttribute, Product, ProductAttributeValue,
    ProductImage, ProductReview, ProductVariant,
)
from products.services.attribute_service import normalize_value
from products.services.image_previews import generate_previews
from products.validators import MAX_PRODUCT_IMAGE_SIZE, validate_product_image_content

ROOT = settings.BASE_DIR / "local_catalog"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def verify(name, data):
    if len(data) > MAX_PRODUCT_IMAGE_SIZE or name.split(".")[0] != digest(data):
        raise CommandError(f"Image changed or incomplete: {name}. Restore the offline gallery.zip.")
    validate_product_image_content(SimpleUploadedFile(name, data))
    return data


def download(item):
    name, url = item
    parsed = urlsplit(url)
    if parsed.scheme != "https" or parsed.netloc not in {
        "www.technolife.com", "dkstatics-public.digikala.com",
    }:
        raise CommandError("Unexpected image origin.")
    for attempt in range(3):
        try:
            time.sleep(0.35 + attempt)
            with urlopen(url, timeout=25) as response:
                return name, verify(name, response.read(MAX_PRODUCT_IMAGE_SIZE + 1))
        except OSError as exc:
            if attempt == 2:
                raise CommandError(f"Cannot fetch {url}. Copy the original gallery.zip instead.") from exc


def ensure_gallery(files, offline):
    archive = ROOT / "gallery.zip"
    if not archive.exists():
        if offline:
            raise CommandError("Missing local_catalog/gallery.zip")
        partial = archive.with_suffix(".partial")
        with ZipFile(partial, "a") as output, ThreadPoolExecutor(max_workers=4) as pool:
            missing = [(k, v) for k, v in files.items() if k not in output.NameToInfo]
            for name, data in pool.map(download, missing):
                output.writestr(name, data)
        partial.replace(archive)
    with ZipFile(archive) as source:
        for name in files:
            if name not in source.NameToInfo or source.getinfo(name).file_size > MAX_PRODUCT_IMAGE_SIZE:
                raise CommandError(f"Missing or oversized image: {name}")
            verify(name, source.read(name))
    return archive


def named(model, name):
    return named_record(model, name, "qa-" + digest(name.encode())[:18])


def reviewer(index):
    user, created = get_user_model().objects.get_or_create(
        phone=f"090000097{index:02d}",
        defaults={"is_active": False, "password": "!", "first_name": "دیدگاه", "last_name": "آزمایشی"},
    )
    if not created and (user.is_active or user.has_usable_password() or user.last_name != "آزمایشی"):
        raise CommandError("Review fixture account conflicts with an existing user.")
    return user


def create_product(row, slug, index, authors, attributes):
    specs = row["specs"]
    summary = " · ".join(f"{key} {val}" for key, val in list(specs.items())[:3])[:240]
    variants = [
        ProductVariant(
            sku=f"QA-{row['code']}-{i}", color=color, price=price,
            stock=0 if index % 17 == 0 else (1, 4, 9, 0, 15)[(index + i) % 5],
        )
        for i, (color, price) in enumerate(row["variants"].items())
    ]
    if index % 17 and not any(v.stock for v in variants):
        variants[0].stock = 3
    available = [v for v in variants if v.stock]
    category = named(Category, row["category"])
    origin = "دیجی‌کالا" if row["code"].startswith("DKP") else "تکنولایف"
    description = f"{row['name']}\n{summary}\nنمونهٔ محلی از {origin} ({row['code']}). قیمت و موجودی برای آزمون است."
    product = Product(
        slug=slug, name=row["name"], category=category, brand=named(Brand, row["brand"]),
        price=min(v.price for v in available or variants), stock=sum(v.stock for v in variants),
        short_description=summary, description=description, long_description=description,
        is_active=True, status=Product.Status.PUBLISHED,
    )
    product.full_clean()
    product.save()
    for variant in variants:
        variant.product = product
        variant.full_clean()
    ProductVariant.objects.bulk_create(variants)
    values = []
    for key, val in specs.items():
        if key not in attributes:
            attributes[key] = named(Attribute, key)
        attr = attributes[key]
        values.append(ProductAttributeValue(
            product=product, attribute=attr, value=normalize_value(attr, val),
        ))
    CategoryAttribute.objects.bulk_create([
        CategoryAttribute(category=category, attribute=v.attribute) for v in values
    ], ignore_conflicts=True)
    ProductAttributeValue.objects.bulk_create(values)
    for i, (rating, text) in enumerate(row["reviews"]):
        ProductReview.objects.create(
            product=product, author=authors[i], rating=rating, body=text, approved=True,
        )
    return product


class Command(BaseCommand):
    help = "Import the fixed local market catalog, preserving existing products."

    def add_arguments(self, parser):
        parser.add_argument("--offline", action="store_true")
        parser.add_argument("--dry-run", action="store_true")

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("Local development only.")
        rows = json.loads((ROOT / "products.json").read_text(encoding="utf-8"))
        banner_path = ROOT / "banners.json"
        campaigns = json.loads(banner_path.read_text(encoding="utf-8")) if banner_path.exists() else []
        files = {i["file"]: i["url"] for r in rows for i in r["images"]}
        if len(set(r["code"] for r in rows)) != len(rows) or not all(
            re.fullmatch(r"(TLP|DKP)-[0-9]+", r["code"]) and r["images"] and r["variants"]
            for r in rows
        ):
            raise CommandError("Invalid catalog.")
        if not all(re.fullmatch(r"[a-f0-9]{64}\.(?:jpg|png|webp)", name) for name in files):
            raise CommandError("Invalid image filename.")
        archive = ensure_gallery(files, options["offline"])
        if options["dry_run"]:
            self.stdout.write(f"Verified {len(rows)} products and {len(files)} image files.")
            return
        storage = ProductImage._meta.get_field("image").storage
        count = restored = 0
        attributes = {}
        with ZipFile(archive) as source, transaction.atomic():
            authors = [reviewer(i) for i in range(max(len(r["reviews"]) for r in rows))]
            for index, row in enumerate(rows, 1):
                slug = "qa-" + row["code"].lower()
                product = Product.objects.filter(slug=slug).first()
                if not product:
                    product = create_product(row, slug, index, authors, attributes)
                    count += 1
                elif product.name != row["name"] or not product.variants.filter(sku__startswith=f"QA-{row['code']}-").exists():
                    raise CommandError(f"Conflicting local item: {slug}")
                existing = set(product.images.values_list("image", flat=True))
                for i, image in enumerate(row["images"]):
                    filename = image["file"]
                    path = f"products/gallery/{slug}/{filename}"
                    if path not in existing and existing:
                        continue
                    if not storage.exists(path):
                        saved = storage.save(path, SimpleUploadedFile(filename, source.read(filename)))
                        if saved != path:
                            raise CommandError(f"Storage conflict: {path}")
                        restored += 1
                    if path not in existing:
                        ProductImage.objects.create(
                            product=product, image=path, is_primary=i == 0, sort_order=i,
                            title=product.name, alt_text=f"{product.name}، تصویر {i + 1}",
                        )
                if index % 20 == 0:
                    self.stdout.write(f"Processed {index} products")
            installed = seed_market_banners(campaigns, rows, source)
            self.stdout.write(f"New home banners: {installed}")
            categories = build_market_tree(rows)
            if categories:
                self.stdout.write(f"Market categories: {categories}")
        self.stdout.write(f"Created {count}, skipped {len(rows) - count}, copied {restored} files.")
        photos = ProductImage.objects.filter(product__slug__in=["qa-" + r["code"].lower() for r in rows])
        created = 0
        for photo in photos.iterator():
            created += generate_previews(photo.image)
        self.stdout.write(f"Previews created: {created}")
