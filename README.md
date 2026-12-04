# DevToolBox

DevToolBox 是一个面向开发者的隐私优先在线工具箱，集中提供时间戳、格式化、编码、哈希、文本对比、正则、SQL、Cron、图片处理、二维码等常用能力。

官网：[https://tool.shawn99.top/](https://tool.shawn99.top/)

核心工具在浏览器本地完成处理，无需上传待处理内容；项目同时支持本地 FastAPI 运行和 Cloudflare Python Workers 部署。

## 技术栈

- Python 3.13
- FastAPI
- Jinja2
- TailwindCSS（CDN）
- 原生 JavaScript、Canvas 及浏览器 Web Crypto/File API
- uv
- Cloudflare Python Workers、Workers Static Assets
- workers-py / pywrangler、Wrangler

## 核心功能

首页提供 15 个工具，并支持关键词搜索、分类筛选和基于 LocalStorage 的星标置顶。

| 分类 | 工具 |
| --- | --- |
| 格式化与转换 | JSON 格式化、YAML ↔ JSON 互转、SQL 格式化与压缩 |
| 编码与安全 | Base64/URL 编解码、哈希/HMAC/UUID/密码生成、JWT 解析 |
| 文本与对比 | 文本差异对比、正则表达式测试、文本批量处理与拼接 |
| 运维与调试 | 时间戳转换、Cron 表达式生成、HTTP 状态码与端口速查 |
| 图像与辅助 | 图片裁剪/缩放/压缩、颜色与 CSS 渐变、二维码生成与解码 |

主要能力包括：

- 实时时间戳与多时区日期互转。
- JSON/YAML/SQL 格式化、压缩、校验和高亮展示。
- Base64、URL、JWT、哈希、HMAC、UUID 与随机密码工具。
- 文本差异对比、正则匹配、批量清洗和 SQL/数组片段生成。
- Cron 表达式生成、自然语言解释与执行时间预测。
- HTTP 状态码和常用网络端口速查。
- 本地图片裁剪、旋转、翻转、缩放和格式转换。
- 颜色格式转换、CSS 渐变生成以及二维码生成/识别。

## 快速开始

### 环境要求

- [uv](https://docs.astral.sh/uv/)
- Python 3.13（项目已通过 `.python-version` 指定）
- Node.js 与 npm（仅 Cloudflare Workers 本地调试和部署需要）

### 安装

```bash
git clone https://github.com/Shawnten49/dev-tool-box.git
cd dev-tool-box
uv sync
```

### 本地启动

使用启动脚本：

```bash
./start.sh 8000
```

访问：

```text
http://127.0.0.1:8000
```

停止服务：

```bash
./stop.sh
```

也可以直接使用 Uvicorn：

```bash
uv run uvicorn main:app --reload
```

或者直接运行 Python 入口：

```bash
uv run python main.py
```

## Cloudflare Workers

安装 Wrangler 依赖并启动本地 Workers 沙盒：

```bash
npm ci
uv run pywrangler dev --port 8787
```

访问：

```text
http://127.0.0.1:8787
```

部署到 Cloudflare：

```bash
uv run pywrangler deploy
```

部署时，Wrangler 会自动执行 `scripts/prepare_worker_bundle.sh`：

1. 将 `static/` 同步到 `public/static/`。
2. 将 Python 源码、路由和模板同步到 `.worker-bundle/`。
3. 打包 Worker 依赖并上传 Worker 与静态资源。

`wrangler.jsonc` 已将自定义域配置为：

```text
tool.shawn99.top
```

如果部署到自己的 Cloudflare 账户，请同时修改 Worker 名称、自定义域名和 Cloudflare 登录信息。

## API 与健康检查

项目主要为浏览器端工具页面，后端提供页面渲染和健康检查接口。

```bash
curl https://tool.shawn99.top/health
```

响应：

```json
{"status":"ok"}
```

本地启动后可访问 FastAPI 文档：

```text
http://127.0.0.1:8000/docs
```

## 配置说明

项目没有必需的运行时环境变量或 `.env` 配置。

本地服务支持以下可选环境变量：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | 本地监听地址 |
| `PORT` | `8000` | 本地监听端口 |

示例：

```bash
HOST=0.0.0.0 PORT=9000 ./start.sh
```

主要配置文件：

- `pyproject.toml`：Python 与 Worker 依赖。
- `.python-version`：Python 版本。
- `wrangler.jsonc`：Worker、静态资源和自定义域名配置。
- `package.json`：Wrangler 与常用 npm 命令。

## 项目结构

```text
.
├── main.py                  # FastAPI 应用与 Workers ASGI 入口
├── core/
│   └── config.py            # 路径、模板与公共配置
├── routers/                 # 首页及 15 个工具页面路由
├── templates/               # Jinja2 模板
├── static/
│   ├── css/
│   ├── js/
│   └── favicon.svg
├── scripts/
│   ├── prepare_worker_bundle.sh
│   └── sync_public_assets.sh
├── pyproject.toml
├── wrangler.jsonc
├── start.sh
└── stop.sh
```

`public/static/`、`.worker-bundle/`、`.venv/`、`node_modules/` 和 `pylock.toml` 等目录或文件由本地环境和构建流程生成，不纳入 Git。

## 添加新工具

1. 在 `templates/` 中创建继承 `base.html` 的页面模板。
2. 在 `routers/` 中创建独立路由模块。
3. 在 `main.py` 中注册路由。
4. 在 `routers/home.py` 的 `TOOLS` 列表中加入工具元数据。
5. 将前端 CSS/JS 放入 `static/`，再执行本地验证或重新部署。

## 贡献指南

1. Fork 本仓库并从新分支开始修改。
2. 保持现有 FastAPI 模块化结构和模板继承方式。
3. 提交前至少执行基础检查：

```bash
uv run python -m py_compile main.py core/config.py routers/*.py
for file in static/js/*.js; do node --check "$file"; done
```

4. 不要提交虚拟环境、依赖缓存、构建产物、日志或生成目录。
5. 创建 Pull Request，并说明变更目的、验证方式和可能的影响。

## 开源协议

本项目采用 [Apache License 2.0](LICENSE)。
