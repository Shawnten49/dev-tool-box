#!/usr/bin/env bash

set -Eeuo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$PROJECT_DIR/.devtoolbox.pid"
PORT_FILE="$PROJECT_DIR/.devtoolbox.port"
LOG_FILE="$PROJECT_DIR/.devtoolbox.log"

PORT="${PORT:-8000}"
HOST="${HOST:-127.0.0.1}"

usage() {
  cat <<'EOF'
Usage: ./start.sh [PORT]
       ./start.sh -p PORT
       ./start.sh --port PORT
       ./start.sh --port=PORT

Options:
  -p, --port PORT  Port to listen on (default: 8000)
  -h, --help       Show this help message

Environment variables:
  PORT             Default port when no command-line port is provided
  HOST             Listen address (default: 127.0.0.1)
EOF
}

case "${1:-}" in
  -h|--help)
    usage
    exit 0
    ;;
  -p|--port)
    if [[ $# -lt 2 ]]; then
      echo "错误：缺少端口号。" >&2
      usage >&2
      exit 1
    fi
    PORT="$2"
    shift 2
    ;;
  --port=*)
    PORT="${1#*=}"
    shift
    ;;
  "")
    ;;
  -*)
    echo "错误：未知参数：$1" >&2
    usage >&2
    exit 1
    ;;
  *)
    PORT="$1"
    shift
    ;;
esac

if [[ $# -gt 0 ]]; then
  echo "错误：参数过多：$*" >&2
  usage >&2
  exit 1
fi

if [[ ! "$PORT" =~ ^[0-9]+$ ]] || (( PORT < 1 || PORT > 65535 )); then
  echo "错误：端口必须是 1-65535 之间的整数，当前值为：$PORT" >&2
  exit 1
fi

if [[ -f "$PID_FILE" ]]; then
  EXISTING_PID="$(tr -d '[:space:]' < "$PID_FILE")"
  if [[ "$EXISTING_PID" =~ ^[0-9]+$ ]] && kill -0 "$EXISTING_PID" 2>/dev/null; then
    EXISTING_COMMAND="$(ps -p "$EXISTING_PID" -o command= 2>/dev/null || true)"
    if [[ "$EXISTING_COMMAND" == *"uvicorn"* && "$EXISTING_COMMAND" == *"main:app"* ]]; then
      EXISTING_PORT="$(cat "$PORT_FILE" 2>/dev/null || echo "未知")"
      echo "DevToolBox 已在运行（PID: ${EXISTING_PID}，端口: ${EXISTING_PORT}）。"
      echo "如需更换端口，请先执行：./stop.sh"
      exit 0
    fi

    echo "错误：PID 文件记录了一个非 DevToolBox 进程，已停止启动以避免误操作。" >&2
    echo "请检查：$PID_FILE" >&2
    exit 1
  fi

  # 进程已退出，清理遗留的 PID 和端口记录。
  rm -f "$PID_FILE" "$PORT_FILE"
fi

PYTHON_BIN="$PROJECT_DIR/.venv/bin/python"
UV_BIN="$(command -v uv 2>/dev/null || true)"

if [[ -z "$UV_BIN" && -x "$HOME/.local/bin/uv" ]]; then
  UV_BIN="$HOME/.local/bin/uv"
fi

if [[ -n "$UV_BIN" ]]; then
  echo "正在同步 uv 环境 ..."
  "$UV_BIN" sync --quiet
elif ! "$PYTHON_BIN" -c "import fastapi, jinja2, uvicorn" >/dev/null 2>&1; then
  echo "错误：未找到 uv，且 .venv 中缺少运行依赖。" >&2
  echo "请先安装 uv：https://docs.astral.sh/uv/getting-started/installation/" >&2
  exit 1
fi

port_in_use() {
  "$PYTHON_BIN" - "$1" "$2" <<'PY' >/dev/null 2>&1
import socket
import sys

host, port = sys.argv[1], int(sys.argv[2])
with socket.create_connection((host, port), timeout=0.6):
    pass
PY
}

health_check() {
  "$PYTHON_BIN" - "$1" "$2" <<'PY' >/dev/null 2>&1
import json
import sys
from urllib.request import urlopen

host, port = sys.argv[1], int(sys.argv[2])
if host in {"0.0.0.0", "::"}:
    host = "127.0.0.1"

with urlopen(f"http://{host}:{port}/health", timeout=1) as response:
    payload = json.load(response)
    if response.status != 200 or payload.get("status") != "ok":
        raise SystemExit(1)
PY
}

if port_in_use "$HOST" "$PORT"; then
  echo "错误：端口 $PORT 已被占用，请更换端口后重试。" >&2
  echo "例如：./start.sh $((PORT + 1))" >&2
  exit 1
fi

cd "$PROJECT_DIR"
: > "$LOG_FILE"

if [[ "${DEVTOOLBOX_FOREGROUND:-0}" == "1" ]]; then
  echo "正在以前台模式启动 DevToolBox（${HOST}:${PORT}）..."
  printf '%s\n' "$$" >"$PID_FILE"
  printf '%s\n' "$PORT" >"$PORT_FILE"
  exec "$PYTHON_BIN" -m uvicorn main:app \
    --host "$HOST" \
    --port "$PORT"
fi

echo "正在启动 DevToolBox（${HOST}:${PORT}）..."
nohup "$PYTHON_BIN" -m uvicorn main:app --host "$HOST" --port "$PORT" >> "$LOG_FILE" 2>&1 &
APP_PID=$!

printf '%s\n' "$APP_PID" > "$PID_FILE"
printf '%s\n' "$PORT" > "$PORT_FILE"

for _ in $(seq 1 30); do
  if ! kill -0 "$APP_PID" 2>/dev/null; then
    break
  fi
  if health_check "$HOST" "$PORT"; then
    DISPLAY_HOST="$HOST"
    if [[ "$DISPLAY_HOST" == "0.0.0.0" ]]; then
      DISPLAY_HOST="127.0.0.1"
    fi
    echo "启动成功：http://$DISPLAY_HOST:$PORT"
    echo "PID：$APP_PID"
    echo "日志：$LOG_FILE"
    echo "关闭服务：$PROJECT_DIR/stop.sh"
    exit 0
  fi
  sleep 0.5
done

if kill -0 "$APP_PID" 2>/dev/null; then
  kill -TERM "$APP_PID" 2>/dev/null || true
fi
rm -f "$PID_FILE" "$PORT_FILE"

echo "错误：DevToolBox 未能正常启动。最近的日志如下：" >&2
tail -n 20 "$LOG_FILE" >&2 || true
exit 1

