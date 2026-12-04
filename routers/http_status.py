from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from core.config import render_template


router = APIRouter()


@router.get("/http-status", response_class=HTMLResponse, name="http_status")
async def http_status_page(request: Request) -> HTMLResponse:
    return render_template(
        request,
        "http_status.html",
        page_title="HTTP 状态码与端口速查",
        active_page="http-status",
    )

