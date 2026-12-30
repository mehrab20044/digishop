from io import BytesIO
from unittest.mock import patch

import pytest
from PIL import Image
from django.core.files.base import ContentFile
from rest_framework.exceptions import ValidationError

from products.management.commands.seed_market_catalog import create_product
from products.management.market_categories import FEATURED, build_market_tree, primary_names
from products.models import Category, CategoryURL, Product, ProductImage
from products.services.attribute_service import effective_rules
from products.services.category_query_service import filter_category_branches
from products.services.category_service import save_category
from products.services.category_showcase_service import home_category_ids
from products.services.category_url_service import breadcrumbs, resolve_path


@pytest.mark.django_db
def test_market_tree_replay_and_moves(tmp_path, settings):
    settings.MEDIA_ROOT = tmp_path
    photo = BytesIO()
    Image.new("RGB", (50, 50)).save(photo, "PNG")
    rows = []
    for i, name in enumerate(primary_names(), 1):
        row = dict(code=f"TLP-{i}", name="اسپیکر قابل حمل" if name == "اسپیکر" else name,
                   brand="Test", category=name, specs={}, variants={"Green": 12000}, reviews=[])
        rows.append(row)
        product = create_product(row, f"qa-tlp-{i}", i, [], {})
        ProductImage.objects.create(product=product, is_primary=True,
                                    image=ContentFile(photo.getvalue(), name="sample.png"))

    old = Category.objects.get(name="کیبورد").slug
    assert build_market_tree(rows) == 37
    urls = CategoryURL.objects.count()
    assert build_market_tree(rows) == Category.objects.count() == 37
    assert CategoryURL.objects.count() == urls
    nodes = {c.name: c for c in Category.objects.all()}
    assert all(c.image for c in nodes.values())
    assert home_category_ids() == [nodes[name].pk for name in FEATURED]
    keyboard = nodes["کیبورد"]
    assert resolve_path(old)[0] == keyboard
    assert len(breadcrumbs(keyboard)) == 4
    assert nodes["ماوس"].related_categories.filter(pk=keyboard.pk).exists()
    assert any(r.required for r in effective_rules(keyboard.pk).values())

    def results(*names, any_match=False):
        qs = filter_category_branches(Product.objects.all(), [nodes[n].pk for n in names], match_any=any_match)
        return sorted(qs.values_list("name", flat=True))

    assert results("اسپیکر") == ["اسپیکر قابل حمل"]
    assert results("کامپیوتر و تجهیزات", "بازی خانگی") == ["مانیتور"]
    assert results("ورودی‌ها", "کیبورد", any_match=True) == sorted(["کیبورد", "ماوس"])
    with patch("products.services.attribute_service.validate_product_specs") as validate:
        save_category(category_id=nodes[FEATURED[-1]].pk, data={"home_featured_order": 5, "sort_order": 15})
        validate.assert_not_called()
    with pytest.raises(ValidationError):
        save_category(category_id=nodes["کامپیوتر و تجهیزات"].pk, data={"parent_id": keyboard.pk})
    with pytest.raises(ValidationError):
        save_category(category_id=nodes["ورودی‌ها"].pk, data={"parent_id": nodes["میز کار"].pk})
    assert len(breadcrumbs(Category.objects.get(pk=keyboard.pk))) == 4

