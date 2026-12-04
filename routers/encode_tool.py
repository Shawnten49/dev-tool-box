from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from core.config import render_template


router = APIRouter()


@router.get("/encode-tool", response_class=HTMLResponse, name="encode_tool")
async def encode_tool_page(request: Request) -> HTMLResponse:
    return render_template(
        request,
        "encode_tool.html",
        page_title="编码与解码工具",
        active_page="encode-tool",
    )

