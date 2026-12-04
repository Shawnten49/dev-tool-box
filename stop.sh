#!/usr/bin/env bash

set -Eeuo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$PROJECT_DIR/.devtoolbox.pid"
PORT_FILE="$PROJECT_DIR/.devtoolbox.port"

if [[ ! -f "$PID_FILE" ]]; then
  echo "DevToolBox 当前未运行。"
  exit 0
fi

APP_PID="$(tr -d '[:space:]' < "$PID_FILE")"

if [[ ! "$APP_PID" =~ ^[0-9]+$ ]]; then
  echo "错误：PID 文件内容无效：$PID_FILE" >&2
  exit 1
fi

if ! kill -0 "$APP_PID" 2>/dev/null; then
  rm -f "$PID_FILE" "$PORT_FILE"
  echo "DevToolBox 进程已不存在，已清理过期记录。"
  exit 0
fi

APP_COMMAND="$(ps -p "$APP_PID" -o command= 2>/dev/null || true)"
if [[ "$APP_COMMAND" != *"uvicorn"* || "$APP_COMMAND" != *"main:app"* ]]; then
  echo "错误：PID $APP_PID 不是 DevToolBox 进程，未执行关闭操作。" >&2
  echo "请手动检查 PID 文件：$PID_FILE" >&2
  exit 1
fi

APP_PORT="$(cat "$PORT_FILE" 2>/dev/null || echo "未知")"
echo "正在关闭 DevToolBox（PID: ${APP_PID}，端口: ${APP_PORT}）..."
kill -TERM "$APP_PID"

for _ in $(seq 1 20); do
  if ! kill -0 "$APP_PID" 2>/dev/null; then
    rm -f "$PID_FILE" "$PORT_FILE"
    echo "DevToolBox 已关闭。"
    exit 0
  fi
  sleep 0.5
done

echo "进程未在预期时间内退出，正在强制结束 ..."
kill -KILL "$APP_PID" 2>/dev/null || true
rm -f "$PID_FILE" "$PORT_FILE"
echo "DevToolBox 已关闭。"

