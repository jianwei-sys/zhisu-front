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
- 概览（宿舍规模、床位使用率、在住人数、待处理工单、账单应收/已收/待收、常用入口、依赖服务状态）
- 楼栋管理、房间管理、住宿分配（入住 / 退宿 / 调宿）
- 报修工单：列表（客户端状态筛选与关键字搜索）、详情、流转时间线、通过 / 驳回 / 派单 / 完工 / 取消
- 水电表计与抄表：表计增删改、按房间筛选、选中表查看抄表历史、抄表（重复账期二次确认）
- 水电账单与缴费：按楼栋/房间/账期/缴费状态筛选、单间出账、按楼栋批量出账（逐间串行、409 计跳过、进度与失败原因）、缴费、账单编辑（滞纳金/到期日/减免）、缴费记录
- 水电单价与阶梯：水/电分 Tab，档位增删改，阶梯预览与缺口/重叠/非法区间提示
- 消息中心：公告管理与发布/下架、我的通知（未读角标、全部已读、发站内信）、留言板（受理 / 办结 / 关闭、官方回复）
- 组织档案：学院 / 班级 / 学生 / 教师四个实体，共用一个通用 CRUD 组件；住宿分配的学生改为从学生档案下拉选
- 知识库：文档 / 分类管理、切片查看与编辑、单篇与全量重建索引（失败时展示 index_error 全文）
- AI 问答：SSE 流式输出、停止生成、参考资料、转人工提示、会话历史恢复
- 权限管理：角色清单、我的权限码；「配权限」抽屉与「给用户配角色」弹窗（覆盖式写入前先回填现状）
- 实时推送：WebSocket 通知角标刷新、工单详情状态变化自动刷新
- 学生端：我的档案、我的宿舍、我要报修（提交 / 撤销 / 处理流程）、我的账单（含缴费记录）、消息中心（站内信 + 宿舍公告 + 留言板）、AI 问答；独立顶部导航，登录后按权限码自动分流，菜单按权限过滤

菜单与路由都按登录返回的 `permissions` 控制，管理员 `["*"]` 全通。

## 文档

| 文件 | 用途 |
|---|---|
| [`docs/HANDOVER.md`](docs/HANDOVER.md) | 交接总览：现状、启动步骤、代码约定、已完成清单、必须知道的坑、未做项与优先级 |
| [`docs/SUMMARY-FRONTEND.md`](docs/SUMMARY-FRONTEND.md) | 前端总结：现状、问题与未来规划 |
| [`docs/HANDOVER-FE-BE.md`](docs/HANDOVER-FE-BE.md) | 前后端交接：公共约定、数据范围行为、未对齐清单、联调与验收 |
| [`docs/MIGRATION-TO-HOME.md`](docs/MIGRATION-TO-HOME.md) | 搬迁方案：要带走什么、数据库导出与恢复、环境清单、AI 开场白 |
| [`docs/FRONTEND-SPEC.md`](docs/FRONTEND-SPEC.md) | 开发交接规格书：模块需求、业务流程、状态机、交互规范、后端已知坑与缺口 |
| [`docs/DEV-PLAN.md`](docs/DEV-PLAN.md) | 总体规划与进度：模块进度表、变更日志。新增业务时同步更新 |
| [`docs/API.md`](docs/API.md) | 接口清单（含权限码与请求响应模型），由脚本生成，勿手改 |
| [`docs/openapi.json`](docs/openapi.json) | 机器可读契约，可用 openapi-typescript 生成 TS 类型 |

后端接口变更后重跑生成脚本即可刷新接口清单：

```powershell
$env:BACKEND_DIR = "C:\Users\Administrator\Desktop\zhisu-client-core"
& "$env:BACKEND_DIR\venv\Scripts\python.exe" scripts/gen-api.py
```
