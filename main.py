import os

from fastapi import FastAPI, Request
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles

from core.config import APP_DESCRIPTION, APP_TITLE, APP_VERSION, STATIC_DIR
from routers import (
    color_tool,
    cron_tool,
    diff_tool,
    encode_tool,
    hash_tool,
    home,
    http_status,
    image_tool,
    json_tool,
    jwt_tool,
    qrcode_tool,
    regex_tool,
    sql_tool,
    text_batch_tool,
    timestamp,
    yaml_tool,
)


def create_app() -> FastAPI:
    application = FastAPI(
        title=APP_TITLE,
        description=APP_DESCRIPTION,
        version=APP_VERSION,
    )

    if STATIC_DIR.is_dir():
        application.mount(
            "/static",
            StaticFiles(directory=str(STATIC_DIR)),
            name="static",
        )
    else:
        @application.get(
            "/static/{path:path}",
            include_in_schema=False,
            name="static",
        )
        async def worker_static(path: str, request: Request) -> Response:
            """Generate static URLs and fall back to the Workers assets binding."""
            assets = getattr(request.scope.get("env"), "ASSETS", None)
            if assets is None:
                return Response(status_code=404)

            asset_response = await assets.fetch(
                f"https://assets.local/static/{path}"
            )
            return Response(
                content=await asset_response.bytes(),
                status_code=asset_response.status,
                headers=asset_response.headers,
            )

    application.include_router(home.router)
    application.include_router(timestamp.router)
    application.include_router(image_tool.router)
    application.include_router(json_tool.router)
    application.include_router(encode_tool.router)
    application.include_router(hash_tool.router)
    application.include_router(jwt_tool.router)
    application.include_router(diff_tool.router)
    application.include_router(regex_tool.router)
    application.include_router(sql_tool.router)
    application.include_router(cron_tool.router)
    application.include_router(http_status.router)
    application.include_router(color_tool.router)
    application.include_router(qrcode_tool.router)
    application.include_router(yaml_tool.router)
    application.include_router(text_batch_tool.router)

    return application


app = create_app()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host=os.getenv("HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "8000")),
    )


try:
    from workers import asgi

    Default = asgi.entrypoint(app)
except ImportError:
    # `workers` is only importable inside the Cloudflare runtime. Local Uvicorn
    # development intentionally continues without defining a Workers entrypoint.
    pass

