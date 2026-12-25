from django.core.management.base import BaseCommand

from products.models import Product, ProductImage
from products.services.image_previews import generate_previews


class Command(BaseCommand):
    help = "Build missing WebP previews for published product galleries on local storage."

    def handle(self, **options):
        photos = ProductImage.objects.filter(
            product__is_active=True, product__status=Product.Status.PUBLISHED
        ).only("image")
        created = 0
        for photo in photos.iterator():
            try:
                created += generate_previews(photo.image)
            except (OSError, ValueError) as exc:
                self.stderr.write(f"Skipped image {photo.pk}: {exc}")
        self.stdout.write(f"Created {created} product previews")
