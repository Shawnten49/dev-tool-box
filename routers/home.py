from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from core.config import render_template


router = APIRouter()

TOOLS = [
    {
        "slug": "timestamp",
        "name": "时间戳转换器",
        "description": "在时间戳、日期文本与多种格式之间快速转换，支持多时区。",
        "href": "/timestamp",
        "icon": "clock",
        "accent": "amber",
        "category": "运维与调试",
        "tags": ["时间戳", "日期", "时区"],
    },
    {
        "slug": "image-tool",
        "name": "全能图片处理",
        "description": "裁剪、旋转、翻转、缩放与压缩，所有处理均在浏览器本地完成。",
        "href": "/image-tool",
        "icon": "image",
        "accent": "violet",
        "category": "图像与辅助",
        "tags": ["图片", "裁剪", "压缩"],
    },
    {
        "slug": "json-tool",
        "name": "JSON 格式化",
        "description": "实时校验、格式化、压缩 JSON，并以可折叠树形结构查看复杂数据。",
        "href": "/json-tool",
        "icon": "braces",
        "accent": "sky",
        "category": "格式化与转换",
        "tags": ["JSON", "格式化", "校验"],
    },
    {
        "slug": "encode-tool",
        "name": "编码与解码工具",
        "description": "支持文本与图片 Base64、URL 编解码及 Query 参数解析，全程本地处理。",
        "href": "/encode-tool",
        "icon": "shield",
        "accent": "emerald",
        "category": "编码与安全",
        "tags": ["Base64", "URL", "编解码"],
    },
    {
        "slug": "hash-tool",
        "name": "哈希计算与随机生成器",
        "description": "文本与文件哈希、HMAC 校验、批量 UUID 和安全随机密码生成。",
        "href": "/hash-tool",
        "icon": "hash",
        "accent": "slate",
        "category": "编码与安全",
        "tags": ["Hash", "HMAC", "UUID", "密码"],
    },
    {
        "slug": "jwt-tool",
        "name": "JWT Token 解析器",
        "description": "在浏览器本地解析 JWT Header、Payload，并检查时间声明与有效期状态。",
        "href": "/jwt-tool",
        "icon": "key",
        "accent": "indigo",
        "category": "编码与安全",
        "tags": ["JWT", "Token", "Payload"],
    },
    {
        "slug": "diff-tool",
        "name": "文本差异对比",
        "description": "实时比较文本与代码，提供左右并排、单栏合并及字符级差异高亮。",
        "href": "/diff-tool",
        "icon": "diff",
        "accent": "rose",
        "category": "文本与对比",
        "tags": ["Diff", "代码对比", "文本"],
    },
    {
        "slug": "regex-tool",
        "name": "正则表达式测试器",
        "description": "实时高亮正则匹配，查看捕获组和索引，并从常用规则快速开始。",
        "href": "/regex-tool",
        "icon": "regex",
        "accent": "cyan",
        "category": "文本与对比",
        "tags": ["Regex", "匹配", "捕获组"],
    },
    {
        "slug": "sql-tool",
        "name": "SQL 格式化与压缩",
        "description": "支持多种数据库方言、关键字大小写和缩进配置，一键美化或压缩 SQL。",
        "href": "/sql-tool",
        "icon": "database",
        "accent": "blue",
        "category": "格式化与转换",
        "tags": ["SQL", "格式化", "压缩"],
    },
    {
        "slug": "cron-tool",
        "name": "Cron 表达式生成",
        "description": "可视化生成 5/6 位 Cron 表达式，中文解析并预测未来执行时间。",
        "href": "/cron-tool",
        "icon": "cron",
        "accent": "teal",
        "category": "运维与调试",
        "tags": ["Cron", "定时任务", "调度"],
    },
    {
        "slug": "http-status",
        "name": "HTTP 状态码与端口速查",
        "description": "快速查询 HTTP 状态码含义、排错思路与开发常用网络端口。",
        "href": "/http-status",
        "icon": "network",
        "accent": "orange",
        "category": "运维与调试",
        "tags": ["HTTP", "状态码", "端口"],
    },
    {
        "slug": "color-tool",
        "name": "颜色转换与渐变生成",
        "description": "HEX、RGB、HSL 与 Tailwind 色阶实时互转，并生成可复制的 CSS 渐变。",
        "href": "/color-tool",
        "icon": "palette",
        "accent": "fuchsia",
        "category": "图像与辅助",
        "tags": ["颜色", "Gradient", "CSS"],
    },
    {
        "slug": "qrcode-tool",
        "name": "二维码生成与解码",
        "description": "本地生成可定制二维码，支持上传、拖拽和粘贴截图快速识别内容。",
        "href": "/qrcode-tool",
        "icon": "qrcode",
        "accent": "lime",
        "category": "图像与辅助",
        "tags": ["二维码", "QR Code", "解码"],
    },
    {
        "slug": "yaml-tool",
        "name": "YAML ↔ JSON 互转",
        "description": "在 YAML 与 JSON 之间双向转换，提供高亮编辑、语法校验和文件下载。",
        "href": "/yaml-tool",
        "icon": "yaml",
        "accent": "yellow",
        "category": "格式化与转换",
        "tags": ["YAML", "JSON", "配置"],
    },
    {
        "slug": "text-batch",
        "name": "文本批量处理与拼接",
        "description": "批量去重、清洗、排序和转换文本，并生成 SQL IN 或数组代码片段。",
        "href": "/text-batch",
        "icon": "lines",
        "accent": "purple",
        "category": "文本与对比",
        "tags": ["批量处理", "列表拼接", "SQL"],
    },
]

CATEGORY_NAMES = (
    "格式化与转换",
    "编码与安全",
    "文本与对比",
    "运维与调试",
    "图像与辅助",
)


@router.get("/", response_class=HTMLResponse, name="home")
async def home(request: Request) -> HTMLResponse:
    category_counts = {name: 0 for name in CATEGORY_NAMES}
    for tool in TOOLS:
        category_counts[tool["category"]] += 1

    categories = [
        {"name": "全部", "count": len(TOOLS)},
        *(
            {"name": name, "count": category_counts[name]}
            for name in CATEGORY_NAMES
        ),
    ]

    return render_template(
        request,
        "index.html",
        page_title="高效、私密的开发者工具箱",
        active_page="home",
        tools=TOOLS,
        categories=categories,
        tool_count=len(TOOLS),
    )


@router.get("/health", include_in_schema=False, name="health")
async def health() -> dict[str, str]:
    return {"status": "ok"}

