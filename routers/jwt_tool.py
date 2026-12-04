from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from core.config import render_template


router = APIRouter()


@router.get("/jwt-tool", response_class=HTMLResponse, name="jwt_tool")
async def jwt_tool_page(request: Request) -> HTMLResponse:
    return render_template(
        request,
        "jwt_tool.html",
        page_title="JWT Token 解析器",
        active_page="jwt-tool",
    )

