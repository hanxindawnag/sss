# StudySys (Vue + Express + MySQL)

本项目已在当前目录实现前后端分离管理系统，前端采用 Vue3 + Ant Design Vue + ECharts，后端采用 Node.js + Express + MySQL。

## 需求拆解与完成状态

1. 系统前后端基础架构搭建: 已完成
- 前端: `web/` (Vue3 + Vite + ant-design-vue)
- 后端: `server/` (Express REST API)
- 数据库: MySQL，建表脚本 `sql/schema.sql`

2. 学习过程数据采集与存储: 已完成
- 任务管理: 新增任务、状态变更、删除
- 番茄钟计时器: 计时结束自动写入学习记录
- 手动学习日志: 录入开始时间、结束时间、科目、任务内容、备注
- 每次学习行为入库表: `study_sessions`

3. ECharts 数据可视化: 已完成
- 每日学习趋势折线图: `/api/analytics/daily`
- 科目时间占比饼图: `/api/analytics/by-subject`
- 每周学习热力图: `/api/analytics/weekly-heatmap`

4. 简易学习报告与反馈: 已完成
- 周报文本摘要: `/api/reports/weekly`
- 月报文本摘要: `/api/reports/monthly`
- 规则提醒: 连续三天未学习提醒 `/api/reminders`

## 目录结构

- `web/`: 前端
- `server/`: 后端
- `sql/schema.sql`: 数据库初始化脚本
- `package.json`: workspace 根脚本

## 启动步骤

1. 安装依赖
```bash
pnpm install
```

2. 初始化数据库
```bash
E:\aproject\mysql\bin\mysql.exe --default-character-set=utf8mb4 -uroot -p666666 < sql\schema.sql
```

3. 配置后端环境变量
```bash
copy server\.env.example server\.env
```

4. 启动前后端
```bash
pnpm dev
```

- 前端: http://localhost:5173
- 后端: http://localhost:3000
- 健康检查: http://localhost:3000/api/health
- 数据库检查: http://localhost:3000/api/health/db

## 关键 API

- Subjects: `GET/POST /api/subjects`
- Tasks: `GET/POST /api/tasks`, `PATCH /api/tasks/:id/status`, `DELETE /api/tasks/:id`
- Sessions: `GET/POST /api/study-sessions`, `DELETE /api/study-sessions/:id`
- Analytics: `GET /api/analytics/daily`, `GET /api/analytics/by-subject`, `GET /api/analytics/weekly-heatmap`
- Reports: `GET /api/reports/weekly`, `GET /api/reports/monthly`, `GET /api/reminders`
