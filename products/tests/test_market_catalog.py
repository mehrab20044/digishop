import json
from io import BytesIO, StringIO
from unittest.mock import patch
from zipfile import ZipFile

import pytest
from PIL import Image
from django.core.management import call_command
from django.core.management.base import CommandError

from cms.models import BannerSet, PageImage
from cms.services.banner_service import public_banners
from products.management.commands import seed_market_catalog as seed
from products.models import Product


@pytest.mark.django_db
def test_market_catalog_offline_replay(tmp_path, settings, monkeypatch):
    settings.DEBUG = True
    settings.MEDIA_ROOT = tmp_path / "media"
    monkeypatch.setattr(seed, "ROOT", tmp_path)
    stream = BytesIO()
    Image.new("RGB", (10, 10)).save(stream, "PNG")
    content = stream.getvalue()
    name = seed.digest(content) + ".png"
    sample = {
        "code": "TLP-100", "name": "Sample", "brand": "Test", "category": "Audio",
        "specs": {"Weight": "40g"}, "variants": {"Green": 12000},
        "images": [{"file": name, "url": "https://www.technolife.com/image/example.png"}],
        "reviews": [[4, "دیدگاه تستی"]],
    }
    (tmp_path / "products.json").write_text(json.dumps([sample]))
    (tmp_path / "banners.json").write_text(json.dumps([
        {"code": sample["code"], "title": "عنوان نمونه", "model": "Test 100"},
    ]))
    with ZipFile(tmp_path / "gallery.zip", "w") as archive:
        archive.writestr(name, content)
    with patch.object(seed, "urlopen", side_effect=AssertionError):
        call_command("seed_market_catalog", offline=True, stdout=StringIO())
        product = Product.objects.get()
        hero, = public_banners()["hero"]
        assert hero["title"] == "عنوان نمونه"
        assert hero["href"] == f"/products/{product.pk}"
        assert hero["image_url"] == PageImage.objects.get().file.url
        revision = BannerSet.objects.get().revision
        banner_file = PageImage.objects.get().file
        banner_file.storage.delete(banner_file.name)
        photo = product.images.get()
        photo.image.storage.delete(photo.image.name)
        product.variants.update(stock=7)
        call_command("seed_market_catalog", offline=True, stdout=StringIO())
    assert BannerSet.objects.get().revision == revision
    assert PageImage.objects.count() == 1
    restored, = public_banners()["hero"]
    assert restored["image_id"] == hero["image_id"]
    assert banner_file.storage.exists(PageImage.objects.get().file.name)
    assert Product.objects.count() == 1
    assert product.variants.get().stock == 7
    assert product.images.count() == 1
    assert photo.image.storage.exists(photo.image.name)
    assert not product.reviews.get().author.is_active
    assert product.attribute_values.get().value == "40g"
    settings.DEBUG = False
    with pytest.raises(CommandError):
        call_command("seed_market_catalog")


@pytest.mark.django_db
def test_broken_market_archive_is_rejected_before_writing(tmp_path, settings, monkeypatch):
    settings.DEBUG = True
    monkeypatch.setattr(seed, "ROOT", tmp_path)
    name = "a" * 64 + ".png"
    (tmp_path / "products.json").write_text(json.dumps([{
        "code": "DKP-7", "variants": {"green": 1}, "images": [{"file": name, "url": ""}],
    }]))
    with ZipFile(tmp_path / "gallery.zip", "w") as archive:
        archive.writestr(name, b"wrong bytes")
    with pytest.raises(CommandError, match="Image changed"):
        call_command("seed_market_catalog", offline=True)
    assert not Product.objects.exists()
