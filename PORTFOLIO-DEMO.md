# دموی محلی دیجی‌شاپ

برای ارائه روی دستگاه استودیو از http://127.0.0.1:5174 استفاده کنید. این پیکربندی با DEBUG و درگاه ساختگی اجرا می‌شود. آن را روی اینترنت منتشر نکنید و اطلاعات واقعی وارد نکنید.

## اجرا

در ریشهٔ پروژه با Docker Compose و فایل .env پروژه شامل POSTGRES_PASSWORD اجرا کنید. اگر کانتینرهای دمو از قبل ساخته شده‌اند و فایل‌های بیلد تغییری نکرده‌اند، همین دستور کافی است.

```sh
docker compose -f compose.demo.yaml start
```

برای اولین اجرا، وابستگی‌های فرانت را با سرویس معمول پروژه نصب و بیلد کنید. اگر همان سرویس در حال اجرای Vite است و وابستگی‌ها نصب شده‌اند، بخش npm ci را حذف کنید.

```sh
docker compose run --rm --no-deps frontend sh -c "npm ci && npm run build"
docker compose -f compose.demo.yaml up -d --build
```

برای استفاده از ایمیج موجود digishop-web به جای ساخت مجدد، در PowerShell قبل از up این متغیر را تنظیم و از گزینهٔ --no-build استفاده کنید.

```powershell
$env:PORTFOLIO_IMAGE = "digishop-web"
docker compose -f compose.demo.yaml up -d --no-build
```

پروژهٔ digishop-portfolio دیتابیس و رسانه‌های مستقل دارد. با شروع سرویس، مهاجرت‌ها، کاتالوگ، تصاویر، محتوای فروشگاه و مشتری نمونه آماده می‌شوند. کلیدهای نشست با هر شروع عوض می‌شوند و برای نمایش مجدد ممکن است ورود دوباره لازم باشد.

## سناریوی ارائه

۱. از فهرست محصولات یک تنوع موجود انتخاب و به سبد مهمان اضافه کنید.
۲. از سبد با شمارهٔ نمونهٔ 09120000001 وارد شوید. پیامک ارسال نمی‌شود. کد دو دقیقه اعتبار دارد و فقط ارائه‌دهنده باید لاگ محلی را ببیند.

```powershell
docker compose -f compose.demo.yaml logs --since 2m web | Select-String 'Development OTP .*phone=09120000001' | Select-Object -Last 1
```

۳. آدرس نمونه و ارسال سریع را انتخاب کنید. کد DEMO10 ده درصد از مبلغ کالاها کم می‌کند. هزینهٔ ارسال جدا محاسبه می‌شود.
۴. سفارش را ثبت کنید، پرداخت موفق را شبیه‌سازی کنید و از رسید به پیگیری سفارش بروید.
۵. بعد از ارائه سرویس‌ها را متوقف کنید. سفارش‌ها روی دیسک باقی می‌مانند. دمو سرویس زمان‌بندی ندارد. برای آزادسازی رزروهای منقضی هنگام اجرای دمو، دستور expire_orders را اجرا کنید.

```sh
docker compose -f compose.demo.yaml exec web env DJANGO_SECRET_KEY=demo-maintenance JWT_SIGNING_KEY=demo-maintenance python manage.py expire_orders
docker compose -f compose.demo.yaml stop
```

## آزمون خرید

در زمان اجرای دیتابیس دمو، دستور زیر آزمون API را در دیتابیس تست اجرا می‌کند. برای اجرای کل مجموعه مسیر فایل تست را حذف کنید. این تست دریافت کد، انتقال سبد، ارسال سریع، تخفیف، تکرار درخواست، لغو پرداخت، پرداخت دوباره، موجودی و جزئیات سفارش را بررسی می‌کند.

```sh
docker compose -f compose.demo.yaml exec -T web env DJANGO_SETTINGS_MODULE=config.settings DJANGO_SECRET_KEY=isolated-tests-only JWT_SIGNING_KEY=isolated-tests-only-use-this-long-key-for-qa SITE_PUBLIC_URL=http://localhost:5173 pytest -p no:cacheprovider -q payments/tests/test_storefront_journey.py
```
