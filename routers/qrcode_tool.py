from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from core.config import render_template


router = APIRouter()


@router.get("/qrcode-tool", response_class=HTMLResponse, name="qrcode_tool")
async def qrcode_tool_page(request: Request) -> HTMLResponse:
    return render_template(
        request,
        "qrcode_tool.html",
        page_title="二维码生成器与解码器",
        active_page="qrcode-tool",
    )

