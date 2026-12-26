from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError

from django.contrib.auth import get_user_model
from django.utils import timezone

from accounts.models import Address
from orders.models import Coupon, StoreSettings


class Command(BaseCommand):
    help = "Prepare the isolated portfolio catalog, sample pages and checkout."

    def handle(self, **options):
        if not (getattr(settings, "PORTFOLIO_DEMO", False)
                and settings.DATABASES["default"]["NAME"] == "portfolio"
                and settings.PAYMENTS_FAKE_ENABLED and settings.SMS_BACKEND == "console"
                and settings.OTP_CONSOLE_ENABLED):
            raise CommandError("Use the dedicated portfolio compose project.")
        customer, _ = get_user_model().objects.get_or_create(
            phone="09120000001",
            defaults={
                "first_name": "مشتری", "last_name": "نمایشی",
                "phone_verified_at": timezone.now(), "password": "!",
            },
        )
        Address.objects.get_or_create(
            user=customer, postal_code="1234567890",
            defaults={
                "recipient_name": "مشتری نمایشی", "recipient_phone": customer.phone,
                "province": "تهران", "city": "تهران", "street_address": "خیابان آزمایشی",
                "building_number": "۱", "is_default": not customer.addresses.exists(),
            },
        )
        call_command("seed_demo_catalog")
        call_command("seed_store_pages")
        call_command("build_product_previews")
        StoreSettings.objects.get_or_create(
            pk=1, defaults={"shipping_cost": 50000, "express_cost": 90000, "returns_enabled": True}
        )
        Coupon.objects.get_or_create(code="DEMO10", defaults={"percent": 10, "active": True})
