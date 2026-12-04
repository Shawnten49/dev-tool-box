from pathlib import Path
from typing import Any

from fastapi import Request
from fastapi.responses import HTMLResponse
from fastapi.templating import Jinja2Templates


BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"
TEMPLATES_DIR = BASE_DIR / "templates"

APP_TITLE = "DevToolBox"
APP_DESCRIPTION = "A fast, privacy-first collection of developer tools."
APP_VERSION = "1.0.0"

# Cloudflare packages the `templates/` directory as Text modules with
# `base_dir` set to that directory. It therefore also needs the project root
# as a fallback search path, while local development finds `templates/` first.
templates = Jinja2Templates(
    directory=[str(TEMPLATES_DIR), str(BASE_DIR)]
)


def render_template(
    request: Request,
    template_name: str,
    *,
    page_title: str,
    active_page: str,
    **context: Any,
) -> HTMLResponse:
    """Render a shared page with common template context."""
    return templates.TemplateResponse(
        request=request,
        name=template_name,
        context={
            "page_title": page_title,
            "active_page": active_page,
            **context,
        },
    )

