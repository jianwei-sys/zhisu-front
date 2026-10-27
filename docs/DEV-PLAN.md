# 智宿前端 · 开发总体规划

> 本文档是前端唯一的进度真相来源。**每新增一个业务模块或改动接口契约，必须同步更新本文件的两处：第三节「模块进度表」和第五节「变更日志」。**
> 最后更新：2026-10-27

## 一、项目定位

智宿（Zhisu）是高校宿舍综合管理系统的前端，对接 `zhisu-client-core`（FastAPI 后端，仓库见文末）。
按角色分三端：管理员端（Web 后台）、学生端、教师/宿管端。**当前只做管理员端**，因为它是唯一能覆盖全部接口的端，先打通等于把后端所有域验证一遍。

## 二、技术栈与约定

| 项 | 选型 | 说明 |
|---|---|---|
| 框架 | React 18 + TypeScript | 函数组件 + Hooks |
| 构建 | Vite 5 | 开发端口 5173，`/api` 代理到 `127.0.0.1:8000` |
| UI | Ant Design 5 | 中文 locale，主色 `#1677ff` |
| 数据请求 | TanStack Query 5 | 服务端状态；本地 UI 状态用 `useState` |
| 路由 | React Router 6 | 统一在 `src/App.tsx` 注册 |
| HTTP | axios | 统一实例 `src/api/http.ts` |
| 时间 | dayjs | 与 antd 同源 |

### 目录约定

```
src/
  api/        接口层：http 实例、各业务域 api 文件、types.ts 类型
  store/      全局状态（目前只有 auth）
  layouts/    页面骨架
  pages/      页面，一个业务域一个文件
  styles.css  全局样式
docs/         规划与说明文档
```

约定：**页面不直接写 axios**，一律通过 `src/api/*.ts`；接口类型集中在 `src/api/types.ts`，与后端 `app/schemas` 对齐。

## 三、模块进度表

状态：⬜ 未开始 / 🟨 进行中 / ✅ 已完成

| 模块 | 页面 | 后端接口 | 状态 | 备注 |
|---|---|---|---|---|
| 登录与鉴权 | `/login` | `POST /auth/login`、`/auth/me`、`/auth/logout` | ✅ | Bearer + HttpOnly Cookie refresh，401 自动续期重放 |
| 应用骨架 | 布局 + 路由守卫 | — | ✅ | 侧边菜单按权限码过滤 |
| 概览 | `/dashboard` | `GET /health?deep=1`、`/ai/health` | ✅ | 依赖服务状态 + 四类统计 |
| 楼栋管理 | `/dorm/buildings` | `GET|POST /dorm/buildings`、`PUT /{id}` | ✅ | 列表 + 新建 + 编辑 |
| 房间管理 | `/dorm/rooms` | `GET|POST /dorm/rooms`、`PUT|DELETE /{id}` | ✅ | 床位数自动生成床位 |
| 住宿分配 | `/dorm/assignments` | `/dorm/beds`、`/dorm/assignments*` | ✅ | 入住 + 退宿；调宿待补 |
| 报修工单 | `/tickets` | `GET /tickets`、`POST /{id}/approve|reject|dispatch|complete|cancel` | ✅ | 状态机按钮按当前状态显隐 |
| 水电与账单 | `/utility/*` | `/utility/meters|readings|bills|payments|prices` | ⬜ | 22 个接口，下阶段 |
| 消息与公告 | `/messages/*` | `/notices`、`/notifications`、`/threads` | ⬜ | 含 WebSocket 实时推送 |
| 组织档案 | `/org/*` | `/colleges`、`/classes`、`/students`、`/teachers` | ⬜ | 20 个接口 |
| 知识库管理 | `/knowledge/*` | `/knowledge/*`、`/ai/kb/reindex-all` | ⬜ | 10.2 阶段 |
| AI 问答 | `/ai/chat` | `/ai/chat`、`/ai/chat/stream` | ⬜ | 需处理 SSE 流式 |
| 权限管理 | `/rbac/*` | `/rbac/*` | ⬜ | 角色授权、用户授角 |
| 学生端 | 独立路由树 | — | ⬜ | 管理员端完成后再开 |

## 四、后端契约速查

- **统一信封**：所有 `/api/v1/*` 成功响应为 `{ code: 0, message: "ok", data: ..., trace_id }`，`http.ts` 已统一解包；`/health` 例外，返回裸 JSON。
- **鉴权**：`Authorization: Bearer <access_token>`；access 15 分钟，refresh 走 HttpOnly Cookie（路径 `/api/v1/auth/refresh`），请求需 `withCredentials`。access 过期时 `http.ts` 自动刷新一次并重放原请求。
- **权限**：登录返回 `permissions` 数组，管理员为 `["*"]`。菜单与按钮用 `useAuth().can('dorm:room:write')` 这类权限码控制。
- **分页**：列表统一 `page`（从 1 起）+ `size`（默认 20，上限 100），返回数组；目前没有 total，前端用「本页是否满页」判断是否还有下一页。
- **错误码**：HTTP 状态 + 信封 `code`（如 40100 未授权、40300 无权限、422 参数校验）。错误提示由 `http.ts` 统一弹出。

## 五、变更日志

> 新增业务或改契约时，在表格最上方加一行。格式：日期 / 内容 / 影响的文件。

| 日期 | 变更 | 文件 |
|---|---|---|
| 2026-10-27 | 初始化工程：Vite + React + TS + AntD 骨架、统一请求层（信封解包 + 401 自动续期）、登录页与路由守卫、权限菜单 | `package.json`、`vite.config.ts`、`src/api/*`、`src/store/auth.tsx`、`src/App.tsx`、`src/layouts/AdminLayout.tsx`、`src/pages/LoginPage.tsx` |
| 2026-10-27 | 概览页：接入 `/health?deep=1` 与 `/ai/health`，展示四类统计 | `src/pages/DashboardPage.tsx`、`src/api/system.ts` |
| 2026-10-27 | 宿舍域三个页面：楼栋、房间（床位数自动生成床位）、住宿分配（入住/退宿） | `src/pages/BuildingsPage.tsx`、`RoomsPage.tsx`、`AssignmentsPage.tsx` |
| 2026-10-27 | 报修工单页：状态筛选 + 通过/驳回/派单/完工/取消，按钮按状态与权限显隐 | `src/pages/TicketsPage.tsx` |

## 六、待办与已知限制

1. **调宿未接**：`POST /dorm/assignments/{id}/transfer` 后端已就绪，页面只做了入住与退宿，调宿需要「选新床位」的二次弹窗。
2. **学生选择器缺失**：入住时让学生手填 `user_id`，因为组织域（学生档案）页面还没做。做完组织域后改成下拉选人。
3. **无分页总数**：后端列表接口不返回 total，翻页只能靠「是否满页」推断，后续要么后端补 total，要么前端改成无限滚动。
4. **WebSocket 未接**：工单与通知的实时推送后端已通，前端还没订阅 `/api/v1/ws?topic=...`。
5. **类型手写**：`src/api/types.ts` 是对着后端 schema 手抄的，后续可用 `openapi-typescript` 从 `/openapi.json` 自动生成，减少漂移。

## 七、相关仓库

- 后端：https://github.com/jianwei-sys/zhisu
- 前端：https://github.com/jianwei-sys/zhisu-front
