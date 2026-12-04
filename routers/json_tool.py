from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from core.config import render_template


router = APIRouter()


@router.get("/json-tool", response_class=HTMLResponse, name="json_tool")
async def json_tool_page(request: Request) -> HTMLResponse:
    return render_template(
        request,
        "json_tool.html",
        page_title="JSON 格式化与校验",
        active_page="json-tool",
    )

