from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from core.config import render_template


router = APIRouter()


@router.get("/timestamp", response_class=HTMLResponse, name="timestamp")
async def timestamp_page(request: Request) -> HTMLResponse:
    return render_template(
        request,
        "timestamp.html",
        page_title="时间戳转换器",
        active_page="timestamp",
    )

