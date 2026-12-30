from io import StringIO

from django.core.management import call_command
from django.test import RequestFactory, TestCase, override_settings

from cms.models import Page
from cms.services.page_service import save_page
from cms.tests.helpers import content
from cms.views import forbidden, server_error


class StorePagesTests(TestCase):
    def seed(self):
        call_command("seed_store_pages", stdout=StringIO())

    def test_seed_skips_drafts_and_existing_pages(self):
        draft = save_page(None, content(slug="about"))
        self.seed()
        self.seed()
        self.assertEqual(Page.objects.count(), 4)
        self.assertEqual(Page.objects.filter(is_published=True).count(), 3)
        self.assertEqual(Page.objects.get(pk=draft.pk).revision, draft.revision)
        self.assertContains(self.client.get("/pages/about"), "صفحه پیدا نشد", status_code=404)

    def test_server_html_and_bootstrap(self):
        self.seed()
        self.assertContains(self.client.get("/pages/faq"), "<summary>")
        self.assertContains(self.client.get("/pages/terms"), '#section-demo')
        self.assertContains(self.client.get("/pages/contact"), "راه‌های ارتباطی")
        response = self.client.get("/api/v1/content/page/contact/")
        self.assertEqual(set(response.json()["contact"]), {"phone", "email", "address", "hours"})

    @override_settings(DEBUG=False)
    def test_error_responses(self):
        request = RequestFactory().get("/pages/faq")
        for status, response in [
            (403, forbidden(request, Exception())),
            (404, self.client.get("/unknown-page")),
            (500, server_error(request)),
        ]:
            self.assertContains(response, "بازگشت به فروشگاه", status_code=status)
            self.assertIn("noindex", response["X-Robots-Tag"])
