from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from core.config import render_template


router = APIRouter()


@router.get("/regex-tool", response_class=HTMLResponse, name="regex_tool")
async def regex_tool_page(request: Request) -> HTMLResponse:
    return render_template(
        request,
        "regex_tool.html",
        page_title="正则表达式测试器",
        active_page="regex-tool",
    )

