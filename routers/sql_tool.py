from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from core.config import render_template


router = APIRouter()


@router.get("/sql-tool", response_class=HTMLResponse, name="sql_tool")
async def sql_tool_page(request: Request) -> HTMLResponse:
    return render_template(
        request,
        "sql_tool.html",
        page_title="SQL 格式化与压缩",
        active_page="sql-tool",
    )

