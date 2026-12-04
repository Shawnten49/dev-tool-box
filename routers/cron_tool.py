from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from core.config import render_template


router = APIRouter()


@router.get("/cron-tool", response_class=HTMLResponse, name="cron_tool")
async def cron_tool_page(request: Request) -> HTMLResponse:
    return render_template(
        request,
        "cron_tool.html",
        page_title="Cron 表达式生成器与解析",
        active_page="cron-tool",
    )

