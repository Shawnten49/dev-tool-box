from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from core.config import render_template


router = APIRouter()


@router.get("/hash-tool", response_class=HTMLResponse, name="hash_tool")
async def hash_tool_page(request: Request) -> HTMLResponse:
    return render_template(
        request,
        "hash_tool.html",
        page_title="哈希计算与随机生成器",
        active_page="hash-tool",
    )

