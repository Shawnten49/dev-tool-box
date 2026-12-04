from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from core.config import render_template


router = APIRouter()


@router.get("/yaml-tool", response_class=HTMLResponse, name="yaml_tool")
async def yaml_tool_page(request: Request) -> HTMLResponse:
    return render_template(
        request,
        "yaml_tool.html",
        page_title="YAML ↔ JSON 双向转换器",
        active_page="yaml-tool",
    )

