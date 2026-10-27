# 智宿前端 / zhisu-front

高校宿舍综合管理系统的前端，对接后端 [zhisu](https://github.com/jianwei-sys/zhisu)（FastAPI）。

当前阶段：**管理员端**。

## 技术栈

React 18 + TypeScript + Vite 5 + Ant Design 5 + TanStack Query 5 + React Router 6。

## 快速开始

```bash
npm install
npm run dev        # http://localhost:5173
```

开发服务器已把 `/api` 代理到 `http://127.0.0.1:8000`，后端启动后直接可用：

```bash
# 后端目录
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

构建：`npm run build`（先 `tsc -b` 做类型检查，再 vite 打包）。

## 已实现页面

- 登录（Bearer + HttpOnly Cookie refresh，401 自动续期重放）
- 概览（依赖服务状态、楼栋/房间/工单统计）
- 楼栋管理、房间管理、住宿分配（入住 / 退宿）
- 报修工单（通过 / 驳回 / 派单 / 完工 / 取消）

## 规划与进度

**所有进度以 [`docs/DEV-PLAN.md`](docs/DEV-PLAN.md) 为准**，新增业务时同步更新其中的模块进度表与变更日志。
