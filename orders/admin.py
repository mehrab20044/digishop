from django.contrib import admin

from orders.models import Coupon, StoreSettings


@admin.register(StoreSettings)
class StoreSettingsAdmin(admin.ModelAdmin):
    list_display = ("shipping_cost", "express_cost", "updated_at")
    readonly_fields = ("updated_at",)

    def has_add_permission(self, request):
        return (
            super().has_add_permission(request)
            and not StoreSettings.objects.exists()
        )

    def has_delete_permission(self, request, obj=None):
        return False

@admin.register(Coupon)
class CouponAdmin(admin.ModelAdmin):
    list_display = ("code", "percent", "minimum", "active", "expires_at")
    list_filter = ("active",)
    search_fields = ("code",)

    def get_readonly_fields(self, request, obj=None):
        return ("code",) if obj else ()
