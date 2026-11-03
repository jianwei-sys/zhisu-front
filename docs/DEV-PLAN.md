# 智宿前端 · 开发总体规划

> 本文档是前端唯一的进度真相来源。**每新增一个业务模块或改动接口契约，必须同步更新本文件的两处：第三节「模块进度表」和第五节「变更日志」。**
> 最后更新：2026-10-28

**开工前先读这三份**：`docs/FRONTEND-SPEC.md`（开发交接规格书，含模块需求、业务流程、状态机、已知坑）、`docs/API.md`（124 个接口与权限码）、`docs/openapi.json`（机器可读契约）。
本文管进度与排期，规格书管怎么做，两者冲突时以规格书与 openapi 为准。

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
  api/        接口层：http 实例、各业务域 api 文件（auth/dorm/tickets/utility/system）、types.ts 类型
  components/ 业务组件：跨页面复用的弹窗与表格零件（tickets/、utility/）
  store/      全局状态（目前只有 auth）
  layouts/    页面骨架
  pages/      页面，一个业务域一个文件
  utils/      格式化（时间/金额）与通用 hook（防抖）
  styles.css  全局样式
docs/         规划与说明文档
```

约定：**页面不直接写 axios**，一律通过 `src/api/*.ts`；接口类型集中在 `src/api/types.ts`，与后端 `app/schemas` 对齐。

## 三、模块进度表

状态：⬜ 未开始 / 🟨 进行中 / ✅ 已完成

| 模块 | 页面 | 后端接口 | 状态 | 备注 |
|---|---|---|---|---|
| 登录与鉴权 | `/login` | `POST /auth/login`、`/auth/me`、`/auth/logout` | ✅ | Bearer + HttpOnly Cookie refresh，401 自动续期重放 |
| 应用骨架 | 布局 + 路由守卫 | — | ✅ | 侧边菜单与路由守卫都按权限码过滤；超管标识改用 `sys:role:manage` 判断，不再比对用户名 |
| 概览 | `/dashboard` | `GET /health?deep=1`、`/ai/health` + 楼栋/房间/住宿/工单/账单列表 | ✅ | 业务指标（规模、床位使用率、在住、待处理工单、应收/已收/待收）+ 常用入口 + 依赖服务状态；统计走 `fetchAllPages` 逐页拉全量 |
| 楼栋管理 | `/dorm/buildings` | `GET|POST /dorm/buildings`、`PUT /{id}` | ✅ | 列表 + 新建 + 编辑 |
| 房间管理 | `/dorm/rooms` | `GET|POST /dorm/rooms`、`PUT|DELETE /{id}` | ✅ | 床位数自动生成床位 |
| 住宿分配 | `/dorm/assignments` | `/dorm/beds`、`/dorm/assignments*`、`/utility/bills?room_id=` | ✅ | 入住 + 退宿（确认弹窗列出未结清账单）+ 调宿（原记录置退宿、另建 assign_type=2）；学生从学生档案下拉选 |
| 报修工单 | `/tickets`、`/tickets/:id` | `GET /tickets`、`GET /tickets/{id}`、`GET /tickets/{id}/flows`、`POST /{id}/approve\|reject\|dispatch\|complete\|cancel` | ✅ | 列表 + 详情 + 流转时间线；按钮按状态机与权限码显隐；流转带 `version` 乐观锁；状态筛选改客户端过滤（有筛选时逐页加载到 1000 条再过滤） |
| 水电 · 表计与抄表 | `/utility/meters` | `/utility/meters*`、`/utility/readings*` | ✅ | 表计 CRUD + 选中表看抄表历史 + 抄表（同账期重复二次确认），用量由后端算 |
| 水电 · 账单与缴费 | `/utility/bills` | `/utility/bills*`、`/utility/payments*`、`/utility/readings?room_id=&period=` | ✅ | 四条件筛选 + 单间出账（409 不关弹窗、**无抄表告警**）+ **按楼栋批量出账**（逐间串行、409 计跳过、**无抄表默认跳过**、进度与失败原因）+ 缴费 + 账单编辑 + 缴费记录抽屉 |
| 水电 · 单价配置 | `/utility/prices` | `/utility/prices*` | ✅ | 水/电分 Tab，档位 CRUD，阶梯预览 + 缺口/重叠/非法区间提示（只提示不阻断）；同档位标「计费中 / 历史版本」 |
| 消息与公告 | `/messages/*` | `/notices`、`/notifications`、`/threads`、`WS /ws?topic=user:{uid}` | ✅ | 公告、我的通知（未读角标 + WS 实时刷新）、留言板 |
| 组织档案 | `/org/*` | `/colleges`、`/classes`、`/students`、`/teachers` | ✅ | 20 个接口；四页共用一个 `OrgCrudPage`，页面只声明字段；学生档案已接入住宿分配选人 |
| 知识库管理 | `/knowledge/documents`、`/knowledge/categories` | `/knowledge/*`、`/ai/kb/reindex-all` | ✅ | 文档/分类 CRUD、切片抽屉（增改删）、单篇与全量重建索引；失败弹 index_error 全文 |
| AI 问答 | `/ai/chat` | `/ai/chat`、`/ai/chat/stream` | ✅ | fetch + ReadableStream 解 SSE、停止生成、done 覆盖 delta、参考资料与转人工提示、历史恢复 |
| 权限管理 | `/rbac/roles` | `/rbac/*`（8 个） | ✅ | 角色清单 + 我的权限；「配权限」抽屉（按模块分组勾选）与「给用户配角色」弹窗，均先 GET 回填再覆盖提交 |
| 学生端 | `/student/profile`、`/dorm`、`/repair`、`/bills`、`/messages`、`/notices`、`/ai` | `/students`、`/dorm/assignments/me`、`/tickets*`、`/notifications*`、`/notices*`、`/threads*`、`/utility/bills`、`/ai/chat/*` | ✅ | 报修可提交/撤销/看流程；消息中心含站内信、宿舍公告、留言板；账单页已实现但数据恒空（后端无「本人」范围，见 12.22）；房间号仍显示 id（12.23） |

## 四、后端契约速查

- **统一信封**：所有 `/api/v1/*` 成功响应为 `{ code: 0, message: "ok", data: ..., trace_id }`，`http.ts` 已统一解包；`/health` 例外，返回裸 JSON。
- **鉴权**：`Authorization: Bearer <access_token>`；access 15 分钟，refresh 走 HttpOnly Cookie（路径 `/api/v1/auth/refresh`），请求需 `withCredentials`。access 过期时 `http.ts` 自动刷新一次并重放原请求。
- **权限**：登录返回 `permissions` 数组，管理员为 `["*"]`。菜单与按钮用 `useAuth().can('dorm:room:write')` 这类权限码控制。
- **分页**：列表统一 `page`（从 1 起）+ `size`（默认 20，上限 100），返回数组；目前没有 total，前端用「本页是否满页」判断是否还有下一页。
- **错误码**：HTTP 状态 + 信封 `code`（如 40100 未授权、40300 无权限、422 参数校验）。错误提示由 `http.ts` 统一弹出。
- **工单乐观锁**：所有 `/tickets/{id}/{action}` 与 `PUT /tickets/{id}` 都要带当前 `version`，漏传是 422，版本过期是 409。

## 五、变更日志

> 新增业务或改契约时，在表格最上方加一行。格式：日期 / 内容 / 影响的文件。

| 日期 | 变更 | 文件 |
|---|---|---|
| 2026-11-02 | 补业务闭环两处防护：退宿确认弹窗查房间未结清账单（后端不校验欠费）；单间/批量出账前校验本账期抄表记录（后端无抄表会出 0 元账单，且之后无法重出） | `src/components/dorm/CheckoutModal.tsx`、`src/pages/AssignmentsPage.tsx`、`src/components/utility/BillModals.tsx`、`src/components/utility/BatchGenerateModal.tsx` |
| 2026-11-02 | 补业务闭环两处防护：退宿确认弹窗查房间未结清账单（后端不校验欠费）；单间/批量出账前校验本账期抄表记录（后端无抄表会出 0 元账单，且之后无法重出） | `src/components/dorm/CheckoutModal.tsx`、`src/pages/AssignmentsPage.tsx`、`src/components/utility/BillModals.tsx`、`src/components/utility/BatchGenerateModal.tsx` |
| 2026-11-02 | 账单页新增「按楼栋批量出账」：逐间串行调用出账接口，409 计为跳过，进度条 + 成功/跳过/失败统计 + 失败原因列表 | `src/components/utility/BatchGenerateModal.tsx`、`src/pages/UtilityBillsPage.tsx` |
| 2026-11-02 | 工单列表筛选改为「有筛选就逐页加载到 1000 条再客户端过滤」，无筛选时仍只取 100 条；工具栏如实显示已加载条数与上限 | `src/pages/TicketsPage.tsx` |
| 2026-11-02 | 学生端补「撤销报修」（待审/通过可撤销，带 version）与「宿舍公告」（列表只看已发布、置顶优先、点开计阅读，避免列表预拉详情刷高 read_count） | `src/pages/StudentRepairPage.tsx`、`src/pages/StudentNoticesPage.tsx`、`src/components/student/StudentNoticeDrawer.tsx`、`src/pages/StudentMessagesPage.tsx` |
| 2026-11-02 | 学生端补齐四块：我要报修（提交 / 列表 / 详情流程）、我的账单（含缴费记录展开）、消息中心（站内信 + 留言板）、我的宿舍改为可显示楼栋名与床位号；`roleHome` 改为「有无管理端专属权限」判定，避免学生拿到只读权限后被误判 | `src/pages/StudentRepairPage.tsx`、`src/pages/StudentBillsPage.tsx`、`src/pages/StudentMessagesPage.tsx`、`src/pages/StudentDormPage.tsx`、`src/components/student/*`、`src/layouts/StudentLayout.tsx`、`src/utils/roleHome.ts`、`src/App.tsx` |
| 2026-11-02 | 概览页重做为业务概览：4 张指标卡 + 账单概览 + 按权限过滤的常用入口 + 依赖状态（含代理 502 提示）；新增 `fetchAllPages` 逐页统计工具，`http.ts` 增加 `silent` 静默失败开关 | `src/pages/DashboardPage.tsx`、`src/components/dashboard/*`、`src/utils/useDashboardStats.ts`、`src/api/paging.ts`、`src/api/http.ts` |
| 2026-11-02 | 路由健壮性：`path="*"` 不再静默跳 `/dashboard`，改为布局内的 404 页（按权限回自己首页）；新增全局 `ErrorBoundary` 兜住渲染异常；403 页补「返回首页」 | `src/pages/NotFoundPage.tsx`、`src/components/common/ErrorBoundary.tsx`、`src/App.tsx` |
| 2026-11-02 | 技术债清理：全部页面改路由级 `React.lazy`（首屏 chunk 84KB，页面各 6~13KB）+ antd/react/query vendor 拆分；拆出 `MeterReadingsCard`、`KnowledgeToolbar`、`OrgEditModal` 三个组件，三个超 300 行文件回到 277~294 行 | `src/App.tsx`、`src/layouts/AdminLayout.tsx`、`vite.config.ts`、`src/components/utility/MeterReadingsCard.tsx`、`src/components/knowledge/KnowledgeToolbar.tsx`、`src/components/org/OrgEditModal.tsx` |
| 2026-11-02 | 学生端落地：独立 `StudentLayout` + 我的档案 / 我的宿舍 / AI 问答三页；登录后按权限码分流（`homePath`），不依赖 user_type | `src/layouts/StudentLayout.tsx`、`src/pages/StudentProfilePage.tsx`、`src/pages/StudentDormPage.tsx`、`src/utils/roleHome.ts`、`src/App.tsx`、`src/pages/LoginPage.tsx`、`src/store/auth.tsx` |
| 2026-11-02 | 清理尾巴：表计/账单页房间下拉改为「先选楼栋 + 服务端按楼栋查」；住宿分配学生下拉改为按学号远程搜索；出账弹窗增加空房间提示；待办章节按「前端可做 / 只能等后端 / 已解决」重排 | `src/pages/UtilityMetersPage.tsx`、`src/pages/UtilityBillsPage.tsx`、`src/pages/AssignmentsPage.tsx`、`src/components/utility/BillModals.tsx` |
| 2026-11-02 | 住宿分配补「调宿」：在住记录选新楼栋/房间/床位（只列空闲），提交走 transfer，提示原床位释放与历史保留 | `src/components/dorm/TransferModal.tsx`、`src/pages/AssignmentsPage.tsx`、`src/api/dorm.ts` |
| 2026-11-02 | 权限管理补齐写操作：角色「配权限」抽屉、「给用户配角色」弹窗，均先 GET 回填再覆盖提交，二次确认并提示需重新登录 | `src/components/rbac/*`、`src/pages/PermissionsPage.tsx`、`src/api/rbac.ts`、`src/api/types.ts` |
| 2026-11-02 | WebSocket 实时推送：引用计数 + 指数重连的 WS 客户端与 `useWsTopic`；通知角标实时刷新、工单详情自动刷新 | `src/api/ws.ts`、`src/utils/useWsTopic.ts`、`src/layouts/AdminLayout.tsx`、`src/pages/TicketDetailPage.tsx` |
| 2026-10-28 | 权限管理只读页：角色清单（编码/名称/数据范围/状态）+ 我的权限码按域分组；页面内直接标注写操作被哪些缺失接口阻塞 | `src/pages/PermissionsPage.tsx`、`src/api/rbac.ts`、`src/api/types.ts` |
| 2026-10-28 | AI 问答页：SSE 流式（fetch + ReadableStream 手动解帧）、停止生成、`done` 覆盖流式文本、参考资料 chunk_ids、needs_human 转人工提示、会话新建与历史恢复、已等待计时 | `src/pages/AiChatPage.tsx`、`src/components/chat/ChatMessageItem.tsx`、`src/api/ai.ts` |
| 2026-10-28 | 知识库管理：文档列表（分类/索引状态/标题筛选）、文档表单（受众+楼栋范围）、切片抽屉（增改删、向量 ID 展示）、单篇与全量重建索引（超时放宽、失败弹 index_error）、分类 CRUD | `src/pages/KnowledgeDocumentsPage.tsx`、`src/pages/KnowledgeCategoriesPage.tsx`、`src/components/knowledge/*`、`src/api/knowledge.ts`、`src/api/types.ts` |
| 2026-10-28 | 组织域四个页面（学院/班级/学生/教师）复用一个通用 CRUD 组件；学生档案接入住宿分配的学生选择 | `src/components/org/OrgCrudPage.tsx`、`src/components/org/useOrgOptions.ts`、`src/pages/CollegesPage.tsx`、`src/pages/ClassesPage.tsx`、`src/pages/StudentsPage.tsx`、`src/pages/TeachersPage.tsx`、`src/api/org.ts`、`src/pages/AssignmentsPage.tsx` |
| 2026-10-28 | 消息域三个页面：公告（发布/下架/编辑、按数据范围决定能否发全校）、我的通知（已读/事件类型筛选、全部已读、发站内信、菜单未读角标）、留言板（列表 + 详情抽屉 + 回复 + 受理/办结/关闭） | `src/pages/NoticesPage.tsx`、`src/pages/NotificationsPage.tsx`、`src/pages/ThreadsPage.tsx`、`src/components/messages/*`、`src/api/messages.ts`、`src/api/rbac.ts` |
| 2026-10-28 | 水电单价与阶梯配置页：水/电分 Tab、档位 CRUD、阶梯预览与缺口/重叠/非法区间提示、同档位「计费中 / 历史版本」标记 | `src/pages/UtilityPricesPage.tsx`、`src/components/utility/PriceModal.tsx`、`src/components/utility/PriceTierPreview.tsx`、`src/api/utility.ts`、`src/api/types.ts` |
| 2026-10-28 | 工单详情页与流转时间线；修复流转缺 `version` 导致所有流转被 422 的 bug；列表状态筛选改为客户端过滤并接入详情/快捷流转 | `src/pages/TicketDetailPage.tsx`、`src/pages/TicketsPage.tsx`、`src/components/tickets/*` |
| 2026-10-28 | 水电域 P0：表计与抄表页（表计 CRUD、抄表历史、重复账期二次确认）、账单与缴费页（出账、缴费、账单编辑、缴费记录） | `src/pages/UtilityMetersPage.tsx`、`src/pages/UtilityBillsPage.tsx`、`src/components/utility/*`、`src/api/utility.ts` |
| 2026-10-28 | 接口层整理：工单接口从 `api/dorm.ts` 拆出为 `api/tickets.ts`；补齐工单流转/水电域类型与枚举标签；新增时间金额格式化与防抖工具 | `src/api/tickets.ts`、`src/api/types.ts`、`src/api/dorm.ts`、`src/utils/format.ts`、`src/utils/useDebounced.ts` |
| 2026-10-28 | 路由与菜单：新增工单详情、表计抄表、账单缴费三条路由，加路由级权限守卫；水电收进父级菜单 | `src/App.tsx`、`src/layouts/AdminLayout.tsx` |
| 2026-10-28 | 修掉既有构建错误（住宿分配页漏 `Input` 导入、概览页从旧位置引 `ticketApi`），`npm run build` 恢复通过 | `src/pages/AssignmentsPage.tsx`、`src/pages/DashboardPage.tsx` |
| 2026-10-28 | 生成交接材料：接口清单（124 个操作，含权限码）、OpenAPI 规范、开发交接规格书；新增可复跑的生成脚本 | `docs/API.md`、`docs/openapi.json`、`docs/FRONTEND-SPEC.md`、`scripts/gen-api.py` |
| 2026-10-27 | 初始化工程：Vite + React + TS + AntD 骨架、统一请求层（信封解包 + 401 自动续期）、登录页与路由守卫、权限菜单 | `package.json`、`vite.config.ts`、`src/api/*`、`src/store/auth.tsx`、`src/App.tsx`、`src/layouts/AdminLayout.tsx`、`src/pages/LoginPage.tsx` |
| 2026-10-27 | 概览页：接入 `/health?deep=1` 与 `/ai/health`，展示四类统计 | `src/pages/DashboardPage.tsx`、`src/api/system.ts` |
| 2026-10-27 | 宿舍域三个页面：楼栋、房间（床位数自动生成床位）、住宿分配（入住/退宿） | `src/pages/BuildingsPage.tsx`、`RoomsPage.tsx`、`AssignmentsPage.tsx` |
| 2026-10-27 | 报修工单页：状态筛选 + 通过/驳回/派单/完工/取消，按钮按状态与权限显隐 | `src/pages/TicketsPage.tsx` |

## 六、待办与已知限制

分两类：**前端还能做**、**只能等后端**。已解决的保留记录，避免重复讨论。

### 前端还能做
1. **工单状态筛选仍是客户端过滤**：`GET /tickets` 依旧只有 `page/size`（2026-11-02 复查）。页面一次加载最近 100 条后本地过滤，满页时会提示「只作用于这批数据」。后端加 `status` 参数后可改成服务端筛选。
2. **无分页总数**：所有列表返回纯数组、没有 total。工单与账单页因此是「加载 100 条 + 客户端分页」，表格里的「共 N 条」只代表已加载集合。要真分页需后端补 `total` 或 `has_next`。
3. **类型手写**：`src/api/types.ts` 是对着 `docs/openapi.json` 手抄的。想彻底消除漂移可引入 `openapi-typescript` 生成（需要联网装包），目前靠「改接口就同步 types」的约定维持。
4. **学生档案没有姓名**：`StudentOut` 只有 `user_id`，下拉只能显示学号；要显示姓名得后端 join `sys_user.real_name`。

### 只能等后端
5. **学生角色权限已在库里补齐，但 seed 脚本还没改**：2026-11-02 通过 `POST /rbac/roles/4/permissions` 给 student 角色补了 `ticket:read`、`ticket:manage`、`msg:read`、`msg:send`、`utility:read`、`dorm:building:read`、`dorm:room:read`。`seed_rbac.py` 的 `STUDENT_PERMISSIONS` 仍是老的 3 条，**重跑种子会把权限打回原样**，需要后端把这 7 条写进脚本。
6. **账单没有「本人」数据范围**：`_util_scope_where` 对 scope 1/2/3 直接 `where(false())`，学生页 `GET /utility/bills` 恒返回空数组（不报错）。详见规格 12.22。
7. **房间名解析不到**：`list_rooms` 对 scope<5 返回 `[]`、`get_room` 需要 `building_ids`，本人范围没有 → 403。建议 `GET /dorm/assignments/me` 直接带 `room_no`。详见规格 12.23。
8. **组织域没有唯一性校验**：学院编号、学号、工号重复提交都返回 200 落库，前端不造 409。
9. **缴费渠道 / 表计状态 / 留言分类没有枚举**：`pay_channel`、`util_meter.status`、`msg_thread.category` 只约束正整数，前端标签是自定约定（见规格书 12.13），后端定枚举后需回来对齐。
10. **删除抄表记录不回退读数**：`DELETE /utility/readings/{id}` 只软删记录，表计 `last_reading` 不回退，后续账期用量会偏小。页面已在确认文案里写明。
11. **阶梯重叠会重复计费**：见规格书 12.14，前端只在阶梯预览里警告，不阻断保存。
12. **AI 会话历史缺用户提问**：见规格书 12.17。
13. **重建索引失败仍返回 200**：见规格书 12.16，前端读 `index_status` 判成败。

### 已解决（留档）
14. ✅ **调宿**（2026-11-02）：在住记录「调宿」弹窗，只列空闲床位，原记录置退宿 + 新建 `assign_type=2`。
15. ✅ **权限管理写操作**（2026-11-02）：后端补 4 个只读接口后完成，经过见 `docs/BACKEND-GAP-rbac-permissions.md`。
16. ✅ **WebSocket 实时推送**（2026-11-02）：`api/ws.ts` + `useWsTopic`，通知角标与工单详情实时刷新。
17. ✅ **房间下拉 100 条上限**（2026-11-02）：表计、账单页的房间筛选与出账选房改为「先选楼栋 → 服务端按楼栋查」，不再受单次 100 条限制。
18. ✅ **学生下拉 100 条上限**（2026-11-02）：住宿分配改为按学号远程搜索（`GET /students?student_no=`）。

## 七、相关仓库与文档

- 后端：https://github.com/jianwei-sys/zhisu
- 前端：https://github.com/jianwei-sys/zhisu-front
- 接口清单 `docs/API.md` 与 `docs/openapi.json` 由 `scripts/gen-api.py` 生成，后端接口变更后重跑，**不要手改**。
- 交接总览 `docs/HANDOVER.md`：现状、启动步骤、代码约定、功能清单、坑位、未做项与优先级，接手先读这份。
- 后端缺口说明 `docs/BACKEND-GAP-rbac-permissions.md`：权限管理写操作被阻塞的原因、需要补的 3 个只读接口与验收清单，可直接交给后端。
- 后端缺口说明 `docs/BACKEND-GAP-student-end.md`：学生端三处 P0（账单本人范围、房间号解析、seed_rbac 权限）+ 两条 P1（工单 status 参数、列表 total），含证据与 curl 验收命令，可直接交给后端。

## 八、质量体检（2026-11-02）

| 项目 | 现状 | 说明 |
|---|---|---|
| 构建 | ✅ `tsc -b` + `vite build` 全绿 | 无类型错误 |
| 规模 | 24 个页面 / 28 条路由 / 73 个 ts,tsx / 约 9.9k 行 | `src/**/*.ts*` 合计 |
| 接口覆盖 | 管理端基本全覆盖 | 仅 `DELETE /utility/payments/{id}`（缴费记录删除，故意不暴露）与 `GET /dorm/assignments/me`（学生端）未用 |
| 分层 | ✅ 页面无 axios / fetch | 请求全部走 `src/api/*`；唯一例外是 AI 的 SSE（`api/ai.ts` 内用原生 fetch，因为 EventSource 带不了 Authorization） |
| 容错 | ✅ 全局 `ErrorBoundary` + 404 / 403 页 | 渲染异常不再白屏；未知路由留在布局内显示 404 并按权限回各自首页 |
| 卫生 | ✅ 0 个 console.log / 0 个 TODO / 1 处显式 any | any 在通用 CRUD 组件的表格 render 上，属可接受权衡 |
| 单文件行数 | ✅ 全部 ≤ 300 行 | 已拆出 `MeterReadingsCard`(117)、`KnowledgeToolbar`、`OrgEditModal`(79)，原三个文件回到 292 / 294 / 277（`api/types.ts` 是纯声明，不计） |
| 打包体积 | ✅ 已做路由级分割 | 首屏 `index` 84.8KB(gzip 32.8) + `react` 18.7 + `query` 41.6 + `antd-vendor` 1267(gzip 398)；页面各自 6~13KB 按需加载，改业务不影响 vendor 缓存 |

**已处理（2026-11-02）**
1. ✅ 三个超 300 行的文件已拆（见上表）。
2. ✅ 路由级代码分割已做：除登录页外全部 `React.lazy`，`AdminLayout` / `StudentLayout` 的 `<Outlet/>` 外套 `Suspense`，只在内容区显示 loading，布局不跟着闪；vendor 按 react / antd / query 拆包。

**剩余建议**
1. `api/types.ts` 仍手抄（532 行），可改为 `openapi-typescript` 从 `docs/openapi.json` 生成，需要联网装包。
2. antd-vendor 仍有 1267KB：可进一步用 `babel-plugin-import` 按需引入，或在 `manualChunks` 里把 `@ant-design/icons` 单独拆出来。
