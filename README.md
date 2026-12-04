# DevToolBox

一个基于 FastAPI、Jinja2 和 Tailwind CSS 的在线开发者工具箱。所有工具逻辑都在浏览器本地执行，不上传用户数据。

生产地址：<https://tool.shawn99.top>

## 使用启动脚本

```bash
cd devtoolbox
chmod +x start.sh stop.sh
./start.sh
```

默认监听 `127.0.0.1:8000`。启动脚本会通过 `uv sync` 自动准备 Python 3.13 虚拟环境和依赖。启动成功后访问 <http://127.0.0.1:8000>。

指定端口：

```bash
./start.sh 9000
# 或者
./start.sh --port 9000
```

也可以使用环境变量：

```bash
PORT=9000 ./start.sh
```

查看帮助和关闭服务：

```bash
./start.sh --help
./stop.sh
```

服务在后台运行，PID 和端口分别记录在 `.devtoolbox.pid`、`.devtoolbox.port`，运行日志位于 `.devtoolbox.log`。

## 手动运行

```bash
uv sync
uv run uvicorn main:app --reload
```

也可以直接运行：

```bash
uv run python main.py
```

## Cloudflare Python Workers

项目通过 `pyproject.toml` 管理 Worker 运行依赖，通过 `workers-py` 完成 Python 依赖的 Pyodide 打包。

```bash
# 同步静态资源到 Workers Static Assets 目录
sh scripts/sync_public_assets.sh

# 在本地 Workers 沙盒中运行
uv run pywrangler dev

# 部署
uv run pywrangler deploy
```

`wrangler.jsonc` 已通过 `custom_domain` 将 `tool.shawn99.top` 绑定到 `devtoolbox` Worker。若在 Cloudflare 控制台手动绑定，可进入：

`Workers & Pages -> devtoolbox -> Settings -> Domains & Routes -> Add -> Custom Domain`

然后输入 `tool.shawn99.top`。由于该域名已托管在同一 Cloudflare 账户，DNS 记录和 HTTPS 证书会自动创建。

## 添加新工具

1. 在 `templates/` 中创建继承 `base.html` 的页面模板。
2. 在 `routers/` 中创建独立工具路由，并在 `main.py` 中通过 `app.include_router(...)` 注册。
3. 将工具元数据加入 `routers/home.py` 的 `TOOLS` 列表，首页会自动渲染新卡片。

