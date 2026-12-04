from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from core.config import render_template


router = APIRouter()


@router.get("/color-tool", response_class=HTMLResponse, name="color_tool")
async def color_tool_page(request: Request) -> HTMLResponse:
    return render_template(
        request,
        "color_tool.html",
        page_title="颜色转换与渐变生成",
        active_page="color-tool",
    )

