from django.core.management.base import BaseCommand
from django.db import transaction

from cms.models import Page
from cms.services.page_service import save_page, set_publication


def section(key, heading, body):
    return {"id": key, "type": "text", "data": {"heading": heading, "body": body}}


def actions(*links):
    items = [
        {"label": label, "href": href, "style": "outline" if i else "primary"}
        for i, (label, href) in enumerate(links)
    ]
    return {"id": "links", "type": "buttons", "data": {"items": items}}


PAGES = [
    ("about", "درباره ما", [
        {"id": "intro", "type": "hero", "data": {
            "title": "انتخاب کالای دیجیتال، به زبان ساده",
            "text": "وقتی دو گوشی شبیه هم‌اند، گاهی ظرفیت حافظه یا نوع گارانتی تصمیم را عوض می‌کند. در دیجی‌شاپ می‌خواهیم قبل از خرید این تفاوت‌ها را ببینید.",
            "buttons": [{"label": "دیدن محصولات", "href": "/products", "style": "primary"}],
        }},
        section("discover", "از نیازتان شروع کنید", "دستهٔ کالا را انتخاب کنید و با فیلتر قیمت و برند، گزینه‌های مناسب بودجه‌تان را پیدا کنید."),
        section("choose", "جزئیات را کنار هم ببینید", "در صفحهٔ کالا مشخصات فنی، نظر خریداران و قیمت مدل انتخابی را بررسی کنید."),
        section("save", "برای تصمیم بعدی نگه دارید", "کالاهای دلخواهتان را با نشان قلب ذخیره کنید و از بخش علاقه‌مندی‌های حساب خود به آن‌ها برگردید."),
    ]),
    ("contact", "تماس با ما", [
        section("help", "برای پیگیری خرید", "شمارهٔ سفارش را از حساب کاربری بردارید. اگر دربارهٔ کالایی سؤال دارید، نام مدل و رنگ یا ظرفیت انتخابی را هم بنویسید. رمز عبور یا کد ورودتان را با کسی به اشتراک نگذارید."),
        actions(("سفارش‌های من", "/account?tab=orders"), ("پیگیری مرجوعی", "/account?tab=returns"), ("سؤالات متداول", "/pages/faq")),
    ]),
    ("faq", "سؤالات متداول", [
        section("variant", "چرا قیمت مدل‌های یک کالا متفاوت است؟", "رنگ، ظرفیت یا گارانتی می‌تواند روی قیمت اثر بگذارد. گزینهٔ مورد نظر را در صفحهٔ محصول انتخاب کنید تا قیمت و موجودی همان مدل را ببینید."),
        section("cart", "آیا افزودن کالا به سبد، آن را رزرو می‌کند؟", "خیر. پیش از ثبت سفارش، موجودی و قیمت نهایی را دوباره در سبد خرید بررسی کنید."),
        section("delivery", "هزینهٔ ارسال را کجا ببینم؟", "در مرحلهٔ تکمیل خرید آدرس را انتخاب کنید. روش‌های ارسال موجود و هزینهٔ آن‌ها پیش از پرداخت نمایش داده می‌شوند."),
        section("coupon", "کد تخفیف را چطور استفاده کنم؟", "در مرحلهٔ تکمیل خرید، کد را در قسمت تخفیف وارد و اعمال کنید. مبلغ کسرشده را در خلاصهٔ سفارش ببینید."),
        section("track", "چطور سفارشم را پیگیری کنم؟", "با همان شماره‌ای که خرید کرده‌اید وارد حساب شوید. در بخش سفارش‌ها، جزئیات سفارش مورد نظر را باز کنید."),
        section("return", "چطور درخواست مرجوعی ثبت کنم؟", "در جزئیات سفارش تحویل‌شده، اگر گزینهٔ مرجوعی فعال است، کالا و دلیل درخواست را مشخص کنید. نتیجه را از بخش مرجوعی‌ها پیگیری کنید."),
        actions(("تماس با ما", "/pages/contact"), ("قوانین فروشگاه", "/pages/terms")),
    ]),
    ("terms", "قوانین فروشگاه", [
        section("demo", "فروشگاه آزمایشی", "این نسخه برای نمایش فرایند خرید است. پرداخت شبیه‌سازی می‌شود و سفارش‌ها ارسال نمی‌شوند. از وارد کردن اطلاعات واقعی بانکی خودداری کنید."),
        section("selection", "انتخاب و ثبت کالا", "افزودن به سبد به معنی رزرو کالا نیست. پیش از ثبت سفارش، تعداد، مشخصات مدل، موجودی و قیمت را بررسی کنید."),
        section("shipping", "نشانی و روش ارسال", "روش‌های قابل انتخاب به نشانی تحویل بستگی دارند. کد پستی، نام گیرنده و هزینهٔ ارسال را پیش از تأیید کنترل کنید."),
        section("payment", "تخفیف و پرداخت", "پس از اعمال کد تخفیف، مبلغ نهایی در خلاصهٔ سفارش نمایش داده می‌شود. در صورت قطع فرایند پرداخت، ابتدا وضعیت سفارش را در حساب کاربری بررسی کنید."),
        section("returns", "درخواست مرجوعی", "امکان ثبت درخواست در جزئیات سفارش مشخص می‌شود. برای پیگیری، دلیل مرجوعی و مشخصات کالای مورد نظر را در فرم درخواست ثبت کنید."),
        actions(("سؤالات متداول", "/pages/faq")),
    ]),
]


class Command(BaseCommand):
    help = "Publish missing demo storefront pages without modifying existing pages or drafts."

    @transaction.atomic
    def handle(self, **options):
        for index, (slug, title, blocks) in enumerate(PAGES):
            if Page.objects.filter(slug=slug).exists():
                continue
            page = save_page(None, {
                "slug": slug, "title": title, "layout": slug, "blocks": blocks,
                "footer_order": index, "footer_visible": True,
            })
            set_publication(None, page.pk, page.revision, True)
            self.stdout.write(f"Created /pages/{slug}")
