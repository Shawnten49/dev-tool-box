from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from core.config import render_template


router = APIRouter()


@router.get("/text-batch", response_class=HTMLResponse, name="text_batch")
async def text_batch_page(request: Request) -> HTMLResponse:
    return render_template(
        request,
        "text_batch_tool.html",
        page_title="文本批量处理与列表拼接器",
        active_page="text-batch",
    )

