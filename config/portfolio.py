"""Local, isolated portfolio only. Never deploy this configuration publicly."""
from .settings import *  # noqa: F403

PORTFOLIO_DEMO = True
ROOT_URLCONF = "config.portfolio_urls"
SESSION_COOKIE_NAME = "portfolio_session"
CSRF_COOKIE_NAME = "portfolio_csrf"
ALLOWED_HOSTS = ["localhost", "127.0.0.1"]
