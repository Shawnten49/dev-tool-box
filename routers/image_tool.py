from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from core.config import render_template


router = APIRouter()


@router.get("/image-tool", response_class=HTMLResponse, name="image_tool")
async def image_tool_page(request: Request) -> HTMLResponse:
    return render_template(
        request,
        "image_tool.html",
        page_title="全能图片处理",
        active_page="image-tool",
    )

