from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from core.config import render_template


router = APIRouter()


@router.get("/diff-tool", response_class=HTMLResponse, name="diff_tool")
async def diff_tool_page(request: Request) -> HTMLResponse:
    return render_template(
        request,
        "diff_tool.html",
        page_title="文本与代码差异对比",
        active_page="diff-tool",
    )

