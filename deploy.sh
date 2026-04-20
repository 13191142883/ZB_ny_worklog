#!/bin/bash
# 部署脚本 — 在服务器上执行
set -e

echo "=== 安装依赖 ==="
cd server && npm install --production && cd ..

echo "=== 编译后端 ==="
cd server && npm run build && cd ..

echo "=== 初始化数据库 ==="
cd server && npx tsx scripts/seed-admin.ts && cd ..

echo "=== 创建日志目录 ==="
mkdir -p logs

echo "=== 启动/重启服务 ==="
if command -v pm2 &> /dev/null; then
  pm2 startOrRestart ecosystem.config.cjs
  pm2 save
  echo "=== PM2 启动完成 ==="
  pm2 status
else
  echo "PM2 未安装，使用 node 直接启动"
  echo "建议安装: npm install -g pm2"
  cd server && NODE_ENV=production node dist/index.js
fi
