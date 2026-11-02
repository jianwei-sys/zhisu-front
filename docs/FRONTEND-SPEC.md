# 智宿管理端 · 开发交接规格书

> 给接手开发的人或 AI：**先读本文，再读 `docs/API.md`（接口清单）与 `docs/openapi.json`（机器可读契约）。**
> 遇到本文与代码冲突，以 `openapi.json` 为准；遇到本文与业务解释冲突，以本文的「业务规则」为准。
> 后端仓库：https://github.com/jianwei-sys/zhisu ｜ 前端仓库：https://github.com/jianwei-sys/zhisu-front

---

## 0. 硬约束（违反即返工）

1. **只改前端，不改后端**。发现后端缺接口或缺字段，写进本文第 12 节「后端缺口」，不要自己造 mock 冒充完成。
2. **不得用假数据覆盖真实接口**。列表为空就展示空态，不允许前端写死样例数据。
3. **权限不得硬编码角色名**，一律用登录返回的 `permissions` 数组判断，管理员是 `["*"]`。
4. **每次新增业务，必须同步更新 `docs/DEV-PLAN.md`** 的「模块进度表」与「变更日志」，这是交付的一部分。
5. **接口类型以 `docs/openapi.json` 为准**，新增接口先用 `openapi-typescript` 生成类型，不要凭记忆手写字段。

---

## 1. 项目目标

高校宿舍综合管理系统，管理员端 Web 后台。用户是宿管中心管理员，日常做四类事：管楼栋房间床位、办住宿与退宿、处理报修工单、收水电费。另有知识库维护与 AI 问答两个附加能力。

设计取向：信息密度优先、表格为主、少跳页、操作就地完成。不要做成门户首页那种卡片堆砌。

---

## 2. 技术栈与工程约定

| 项 | 选型 |
|---|---|
| 框架 | React 18 + TypeScript（`strict: true`） |
| 构建 | Vite 5，开发端口 5173 |
| UI | Ant Design 5（中文 locale，主色 `#1677ff`） |
| 服务端状态 | TanStack Query 5 |
| 路由 | React Router 6 |
| HTTP | axios，统一实例 `src/api/http.ts` |
| 时间 | dayjs |

目录职责见 `docs/DEV-PLAN.md` 第二节。**页面里不写 axios**，一切请求走 `src/api/*.ts`。

已实现的部分可以作为风格基准：`src/api/http.ts`（信封解包 + 401 续期）、`src/store/auth.tsx`（登录态与判权）、`src/pages/RoomsPage.tsx`（标准列表页写法）。

---

## 3. 环境与运行

```powershell
cd C:\Users\Administrator\Desktop\zhisu-front
npm install
npm run dev        # http://localhost:5173
```

后端需另行启动：`uvicorn app.main:app --reload --port 8000`。Vite 已把 `/api` 代理到 `127.0.0.1:8000`，不要改前端去直连别的域名。

演示账号：`it_admin`（密码见后端 `.env` 的 `SEED_ADMIN_PASSWORD`）。库里目前只有 `it_admin`、`it_tester` 两个账号，早期文档里的 student01 / manager01 已不存在。

---

## 4. 鉴权与会话

- 登录 `POST /api/v1/auth/login`，body `{username, password}`，返回 `{access_token, user, permissions, expires_in}`。
- 之后每个请求带 `Authorization: Bearer <access_token>`。有效期 15 分钟。
- refresh token 放在 **HttpOnly Cookie**，路径限定 `/api/v1/auth/refresh`，前端拿不到也不该拿。刷新用 `POST /api/v1/auth/refresh`，必须 `withCredentials: true`。
- **401 处理**：`http.ts` 已实现「静默刷新一次 + 重放原请求」，刷新失败才跳登录。新写的请求层不要绕过它。
- 刷新会轮换 refresh token，**同一 token 二次使用会被判为凭证复用，整族会话作废**。所以并发请求必须共享同一次刷新（`http.ts` 用单例 Promise 实现），不要在别处再写一套刷新逻辑。
- 退出登录 `POST /api/v1/auth/logout`；`/auth/logout-all` 作废该用户全部会话（用于「退出所有设备」）。

---

## 5. 通用契约

### 5.1 响应信封

除 `/health` 外，所有接口成功时返回：

```json
{ "code": 0, "message": "ok", "data": ..., "trace_id": "abc123", "timestamp": "..." }
```

`http.ts` 的 `request()` 已把 `data` 剥出来直接返回，页面不用再解包。

### 5.2 错误

HTTP 状态码 + 信封 `code` 双重表达。常见：`40100` 未授权（需重新登录）、`40300` 无权限、`40400` 不存在、`40900` 冲突（如账单重复）、`422` 参数校验失败（FastAPI 返回 `detail` 数组，形态与信封不同，需单独兜）。

错误提示已由 `http.ts` 统一弹 `message.error`，页面只需处理「失败后不关闭弹窗、不刷新列表」。

### 5.3 分页

所有列表接口用 `page`（从 1 起）+ `size`（默认 20，上限 100），**返回纯数组，没有 total**。

由此带来两个必须处理的后果：

- 不能做「共 N 条」和精确页码。当前实现用 `pagination={{ pageSize, showSizeChanger: false }}` 只翻页。
- 想判断「还有没有下一页」，看本页条数是否等于 `size`。

### 5.4 时间与金额

- 时间为 ISO 字符串，展示统一 `YYYY-MM-DD HH:mm`，日期 `YYYY-MM-DD`。
- 金额后端是 `Numeric(12,2)` 转 float，**前端展示保留两位小数，不要做本地重新计算**（计费口径在后端，前端复算会不一致）。

### 5.5 权限码

形如 `<域>:<资源>:<动作>`，例如 `dorm:room:write`、`utility:manage`、`kb:read`、`sys:role:manage`。完整映射见 `docs/API.md` 每个接口的「权限码」列。

菜单显示、按钮显示、路由守卫都用它。管理员返回 `["*"]`，`can()` 已处理通配。

---

## 6. 路由表（目标形态）

| 路由 | 页面 | 权限码 | 阶段 |
|---|---|---|---|
| `/login` | 登录 | 公开 | 已完成 |
| `/dashboard` | 概览 | 登录 | 已完成 |
| `/dorm/buildings` | 楼栋管理 | `dorm:building:read` | 已完成 |
| `/dorm/rooms` | 房间管理 | `dorm:room:read` | 已完成 |
| `/dorm/assignments` | 住宿分配 | `dorm:assignment:manage` | 已完成 |
| `/tickets` | 报修工单 | `ticket:read` | 已完成 |
| `/tickets/:id` | 工单详情（含流转时间线） | `ticket:read` | 已完成 |
| `/utility/meters` | 水电表计与抄表 | `utility:read` | 已完成 |
| `/utility/bills` | 账单与缴费 | `utility:read` | 已完成 |
| `/utility/prices` | 单价与阶梯配置 | `utility:read` | 已完成 |
| `/messages/notices` | 公告管理 | `msg:read` | 已完成 |
| `/messages/notifications` | 我的通知 | `msg:read` | 已完成 |
| `/messages/threads` | 留言板 | `msg:read` | 已完成 |
| `/org/colleges` | 学院 | `college:read` | 已完成 |
| `/org/classes` | 班级 | `class:read` | 已完成 |
| `/org/students` | 学生档案 | `student:read` | 已完成 |
| `/org/teachers` | 教师档案 | `teacher:read` | 已完成 |
| `/knowledge/documents` | 知识库文档 | `kb:read` | 已完成 |
| `/knowledge/categories` | 知识库分类 | `kb:read` | 已完成 |
| `/ai/chat` | AI 问答 | `kb:read` | 已完成 |
| `/rbac/roles` | 角色与权限 | `sys:role:view` | 已完成 |
| `/student/profile` | 学生 · 我的档案 | `student:read` | 已完成 |
| `/student/dorm` | 学生 · 我的宿舍 | 仅需登录 | 已完成 |
| `/student/repair` | 学生 · 我要报修 | `ticket:read` | 已完成 |
| `/student/bills` | 学生 · 我的账单 | `utility:read` | 页面已完成，数据受后端范围限制（12.22） |
| `/student/messages` | 学生 · 消息中心 | `msg:read` | 已完成 |
| `/student/ai` | 学生 · AI 问答 | `kb:read` | 已完成 |

---

## 7. 模块需求

每个模块给出：接口、页面结构、操作、异常分支、验收点。字段细节查 `docs/API.md` 与 `openapi.json`。

### 7.1 概览 `/dashboard`（已完成，2026-11-02 重做为业务概览）

- 接口：`GET /health?deep=1`（裸 JSON，不走信封，含 mysql/redis/qdrant/ollama）、`GET /api/v1/ai/health`；业务数字来自楼栋 / 房间 / 住宿 / 工单 / 账单列表。
- 结构：4 张指标卡（宿舍规模、床位使用率、在住学生、待处理工单）+ 账单概览（应收 / 已收 / 待收）+ 常用入口（按权限过滤）+ 依赖服务状态。
- 统计口径与实现：
  - 后端没有统计接口，统一用 `src/api/paging.ts` 的 `fetchAllPages` 逐页拉到「不足 100 条」为止，最多 10 页（1000 条）；到上限时页面顶部明说「数字只保证是下限」。
  - 床位使用率取房间的 `bed_total` / `bed_used`（后端维护的冗余字段，已核对与床位 `status=2` 的数量一致），不为床位单独翻页。
  - 待处理工单 = 待审(1) + 处理中(2)；待收 = 未缴(0) / 部分缴(1) 的 `payable_fee - paid_fee` 之和，已结清(2) 与减免(3) 不计。
  - 每个板块独立判权（`dorm:building:read`、`dorm:room:read`、`dorm:assignment:manage`、`ticket:read`、`utility:read`），缺权限不请求、显示「—」并在顶部提示，单块失败不会打挂整页。
  - 统计请求带 `silent: true`（`http.ts` 新增开关），失败不弹全局 toast，改由页面汇总说明。

### 7.2 楼栋 `/dorm/buildings`（已完成）

- 接口：`GET/POST /dorm/buildings`、`GET/PUT /dorm/buildings/{id}`。
- 列表列：编号、名称、校区、性别限制、层数、房间数、状态、负责人。
- 操作：新增、编辑。**没有删除接口**，不要放删除按钮。
- 校验：编号 ≤32 字符、名称 ≤128 字符；性别限制 0 不限 / 1 男 / 2 女；`floor_count ≥ 1`。
- 验收点：保存后列表自动刷新；重复编号返回 409 时弹错误且不关弹窗。

### 7.3 房间 `/dorm/rooms`（已完成）

- 接口：`GET/POST /dorm/rooms`、`GET/PUT/DELETE /dorm/rooms/{id}`，列表支持 `building_id` 筛选。
- 列表列：房间号、所属楼栋、楼层、房型、床位占用（已用/总数）、性别限制、状态、设施标签、操作。
- 关键业务：**保存床位数后，后端自动按数量补齐或回收 `dorm_bed` 记录**。所以「床位」不是单独维护的，改 `bed_total` 就是在改床位。缩减床位数时若仍有人占用会返回 400。
- 删除：有在住学生或启用中的水电表会被拒绝，需把后端错误原样展示。
- 验收点：新增房间填 4 → 到住宿分配页能看到 4 张空床；把 4 改成 2 且有人在住 → 报错且床位不变。

### 7.4 住宿分配 `/dorm/assignments`（已完成：入住 / 退宿 / 调宿）

- 接口：`GET /dorm/beds`、`GET/POST /dorm/assignments`、`POST /dorm/assignments/{id}/transfer`、`POST /dorm/assignments/{id}/checkout`、`GET /dorm/assignments/me`。
- 入住流程：选楼栋 → 选房间 → 选床位（只列空闲床，已占用/维修置灰）→ 填学生 → 提交。
- 调宿（已实现）：对在住记录选择新床位，后端会把原记录置为退宿、另建一条 `assign_type=2` 的新记录，**保留完整历史**。前端要提示「原床位将被释放，历史记录保留」。
- 退宿：二次确认后提交，可填退宿日期与备注。
- **退宿前欠费提示（2026-11-02 新增）**：后端 `checkout_assignment` 只改状态、释放床位，**不检查欠费**。所以前端在「退宿」时弹窗先查该房间账单，列出未结清（`pay_status` 0/1）的账期、应付、已缴与合计待收，提示「退宿不会自动结清账单」；同时可填退宿日期与备注。

- **退宿前欠费提示（2026-11-02 新增）**：后端 `checkout_assignment` 只改状态、释放床位，**不检查欠费**。所以前端在「退宿」时弹窗先查该房间账单，列出未结清（`pay_status` 0/1）的账期、应付、已缴与合计待收，提示「退宿不会自动结清账单」；同时可填退宿日期与备注。

- 已知限制：入住时学生靠手填 `user_id`，因为系统没有「按姓名搜用户」的接口。做完组织域后可改成从学生档案选人（`GET /org/students?student_no=` 只支持按学号精确/模糊匹配）。
- 验收点：入住后房间已用数 +1、楼栋空闲数 -1；退宿后回退；重复入住同一学生返回 409。

### 7.5 报修工单 `/tickets`（已完成，含详情与流转时间线）

- 接口：`GET /tickets`、`GET /tickets/{id}`、`GET /tickets/{id}/flows`、`POST /tickets/{id}/approve|reject|dispatch|complete|cancel`、`PUT/DELETE /tickets/{id}`。
- **状态机（必须严格按此显隐按钮）**：
  - 1 待审 → 可「通过」（`ticket:approve`）→ 2；可「驳回」（`ticket:approve`，**必须填意见**）→ 3
  - 2 通过 → 可「派单」（`ticket:manage`，**必须指定处理人 user_id**）→ 仍是 2，写入 `current_handler_id`
  - 2 通过 → 可「完工」（`ticket:manage`）→ 4，落 `finish_time`
  - 任意非终态 → 可「取消」→ 5
  - 终态 4、5 不再有任何流转按钮
- 详情页要展示「流转时间线」，数据来自 `/tickets/{id}/flows`（含 action、from_status、to_status、operator、opinion、时间）。
- **筛选策略（2026-11-02 调整）**：列表接口只支持 `page/size`，后端会忽略 `status`（12.2），所以筛选只能在客户端做。现在分两档：
  - 无筛选：只取最近 100 条，够快；
  - 一旦选了状态或输入关键字：用 `fetchAllPages` 逐页取到 1000 条为止再筛，并在工具栏写明「已加载 N 条用于筛选」；到达 1000 条上限时提示「结果可能不全」。
  这样避免「只在前 100 条里搜」的假阴性。彻底解决仍需后端加 `status` 参数。
- 验收点：状态与按钮矩阵完全对应；驳回不填意见时前端先拦；派单不填处理人时前端先拦。

### 7.6 水电表计 `/utility/meters`（已完成）

- 接口：`GET/POST /utility/meters`、`GET/PUT/DELETE /utility/meters/{id}`、`GET/POST /utility/readings`、`DELETE /utility/readings/{id}`。
- 页面结构：左侧/上方表计列表（按房间筛选，显示水表电表），选中表后下方展示该表抄表历史。
- 抄表：填账期（`YYYY-MM`）+ 本次读数。**用量由后端算**：`本次读数 - 上次读数`，若小于上次则记 0，并同步更新表计的 `last_reading`。前端不要自己算用量。
- 验收点：抄表后表计「上次读数」更新；同一账期重复抄表的表现（后端允许新增，需前端提示「该账期已有记录」时给二次确认）。

### 7.7 账单与缴费 `/utility/bills`（已完成）

- 接口：`GET /utility/bills`（可按 room_id / building_id / period / pay_status 筛）、`POST /utility/bills/generate`、`GET/PUT/DELETE /utility/bills/{id}`、`GET/POST /utility/payments`。
- 出账：给「房间 + 账期」生成账单，后端按该账期抄表汇总用量，套用价目表算钱。
- **出账前抄表校验（2026-11-02 新增）**：后端出账不校验抄表，没有读数时按 0 用量生成 0 元账单，且该账期之后会因「账单已存在」无法重出。前端在单间出账弹窗里选好房间+账期就查 `GET /utility/readings?room_id=&period=`，为空时红色/黄色告警提示「会得到 0 元账单，建议先补录读数」。
- **出账前抄表校验（2026-11-02 新增）**：后端出账不校验抄表，没有读数时按 0 用量生成 0 元账单，且该账期之后会因「账单已存在」无法重出。前端在单间出账弹窗里选好房间+账期就查 `GET /utility/readings?room_id=&period=`，为空时红色/黄色告警提示「会得到 0 元账单，建议先补录读数」。
- **批量出账**（2026-11-02 新增）：后端只有单房间出账接口，前端按「楼栋 + 账期」串行循环所有房间：
  - 房间用 `fetchAllPages` 取全（列表页最多 100 间）；
  - 已出账的房间后端返回 409「该账期账单已存在」，计入「跳过」而不是失败；
  - 进度条 + 成功/跳过/失败三项统计，失败原因列前 10 条（例如该房间没配表计）；
  - 串行而不是并发：保证 409 查重可靠，进度也真实；
  - 「跳过本账期没有抄表的房间」默认开启：逐间先查抄表，无记录计入「无抄表」跳过，避免批量产出 0 元账单。
- **计费口径（前端只需展示，不要复算）**：阶梯累进分段，免费额度取第一档 `free_quota` 当月度总免只扣一次；基数 = 用量 − 免费额度，按各档 `[tier_start, tier_end)` 分段乘单价；最后一档 `tier_end` 为空表示无上限。
- 账单展示字段：账单号、房间、账期、水用量/水费、电用量/电费、免费额度、合计、滞纳金、应付、已付、缴费状态、到期日。
- 缴费状态：0 未缴 / 1 部分 / 2 已清 / 3 减免。
- 缴费：选账单填金额与渠道，成功后账单 `paid_fee` 累加、状态自动变。
- 验收点：并发对同一房间同账期出账，第二个必须得到 409 且不产生重复账单（后端用行锁保证，前端要正确展示该错误）。

### 7.8 单价配置 `/utility/prices`（已完成）

- 接口：`GET/POST /utility/prices`、`GET/PUT/DELETE /utility/prices/{id}`。
- 字段：类型（1 水 / 2 电）、档位序号、档起、档止（空=无上限）、单价（4 位小数）、免费额度、生效日期、失效日期、状态。
- 交互要求：按类型分组展示，同类型按档位序号排序，**要有阶梯预览**（例如输入三档后展示「0-200 度 0.5 元 / 200-400 度 0.6 元 / 400 度以上 0.8 元」），避免管理员配出有缺口或重叠的档位。前端做重叠/缺口提示，但不要阻止保存（后端以下发为准）。
- 实现补充（实测口径，见 12.14）：
  - 预览只统计 `status=1` 的档位，且同一 `tier_no` 有多条历史版本时只取 `effective_date` 最新的一条来画链条，否则会被历史版本误判成重叠。
  - 免费额度只取第一档的 `free_quota` 且当月只扣一次；后续档位填的额度不参与计费，预览会对额度不一致给出提示。
  - 缺口段不计费；**重叠段会被重复计费**（后端把两档的区间宽度直接相加）。

### 7.9 公告 `/messages/notices`（已完成）

- 接口：`GET/POST /notices`、`GET/PUT/DELETE /notices/{id}`、`POST /notices/{id}/publish`、`POST /notices/{id}/unpublish`。
- 字段：标题、正文、类型（1 通知 / 2 公告 / 3 警示）、目标角色（`target_role` 字符串）、目标楼栋（`target_building` 数组）、置顶、发布状态、过期时间。
- 发布状态：1 草稿 / 2 已发布 / 3 已下架。列表里只有管理员能看到草稿与下架。
- **权限规则（后端强制）**：全校公告（`target_building` 为空）只有管理员能发；宿管必须指定自己管辖的楼栋，跨楼栋返回 403。前端应据 `permissions` 与当前用户管辖范围禁用「全校」选项。
- 验收点：草稿能编辑不能出现在学生侧；发布后可见；下架后回到草稿态可再发。
- 实现补充：
  - 「能不能发全校」按 `GET /rbac/me/permissions` 返回的 `data_scope` 判断（5 = 全校），不看角色名。`data_scope < 5` 时前端把目标楼栋设为必填，并隐藏「按发布状态筛选」（后端只在 scope=5 时应用 `publish_status` 参数）。
  - 新建公告落库即 `publish_status=1` 草稿，发布是独立动作；下架（3）可以再发布。
  - **`GET /notices/{id}` 会让已发布公告的 `read_count` +1**，所以列表页只用列表数据编辑，不额外调详情，避免把阅读数刷高。

### 7.10 我的通知 `/messages/notifications`（已完成）

- 接口：`GET /notifications`（`is_read`、`event_type` 筛选）、`POST /notifications/{id}/read`、`POST /notifications/read-all`、`DELETE /notifications/{id}`、`POST /notifications`（发通知）。
- `event_type` 是**字符串**（如 `ticket`、`notification`），不是数字，筛选项要用字符串。
- 未读数建议在顶栏做角标，数据源是本列表 `is_read=false` 的条数（无未读统计接口）。
- 实现补充：角标挂在侧边菜单「我的通知」上，拉 `GET /notifications?is_read=false&size=100` 取长度，最多显示 100；标记已读后靠 `invalidateQueries(['notifications'])` 前缀失效同步刷新。
- 实时性：已接 `WS /api/v1/ws?topic=user:{uid}`，收到 `{"type":"notification"}` 即失效通知列表，角标与列表同步刷新。

### 7.11 留言板 `/messages/threads`（已完成）

- 接口：`GET/POST /threads`、`GET/DELETE /threads/{id}`、`GET/POST /threads/{id}/replies`、`POST /threads/{id}/process`、`/resolve`、`/close`。
- 结构：列表（分类、状态筛选）+ 详情抽屉（原帖 + 回复流 + 处理按钮），详情走 `GET /threads/{id}`，返回里已带 `replies`，不用再调回复列表。
- 状态机：1 待处理 →（受理）2 处理中 →（办结）3 办结；非终态可（关闭）4 关闭。终态再流转后端返回 400。
- 回复列表已支持分页（`page/size`）。
- 实现补充：
  - 管理员回复带 `is_official`，前端用蓝色左边框 + 「官方回复」标签区分。
  - `category` 是自由整数，后端没有枚举定义，页面按 `#N` 展示、筛选用数字输入框（见 12.13）。
  - 管理员端没做「新建留言」入口：`POST /threads` 是学生侧行为，`category` 又无枚举，先不猜语义。

### 7.12 组织域 `/org/*`（已完成）

- 四个实体：学院 `colleges`、班级 `classes`、学生 `students`、教师 `teachers`，**接口形态完全一致**（`GET/POST /{实体}`、`GET/PUT/DELETE /{实体}/{obj_id}`），可以写一个通用 CRUD 组件复用，不要复制四份。
- 列表查询参数四实体共用 `college_id`、`class_id`、`student_no`、`college_name`、`teacher_no`，但只有相关实体有意义（例如学生支持 `student_no`，教师支持 `teacher_no`）。
- 学生档案建议做「按学号查人」入口，解决住宿分配手填 `user_id` 的问题。
- 实现补充：
  - 四个页面共用一个 `components/org/OrgCrudPage.tsx`：页面只声明字段（控件类型、必填、下拉选项、表格渲染）、筛选器与权限前缀，增删改查/表单/分页全在通用组件里。
  - 学生/教师创建时都只认 `user_id`，页面里给的是数字输入 + 提示；列表把它翻成学号/工号展示。
  - 住宿分配的「学生」字段已改为从学生档案下拉选，提交值仍是 `student_id = student.user_id`（两者同一套 ID）。
  - 学院/班级的 `status` 后端无枚举注释，按 1 启用 / 0 停用展示（见 12.13）；学生 `dorm_status` 有注释，按 0未住 1在住 2退宿 3校外。
  - **后端没有唯一性校验**：学院编号、学号、工号重复都能创建成功（实测 200），页面不会替你造 409。

### 7.13 知识库 `/knowledge/*`（已完成）

- 接口：分类 CRUD、文档 CRUD、`GET/POST /documents/{id}/chunks`、`POST /documents/{id}/reindex`、`DELETE/PUT /chunks/{id}`，以及 `POST /ai/kb/reindex-all`、`POST /ai/kb/{doc_id}/embed`。
- 文档字段含 `audience`（逗号分隔，如 `student,teacher`）、`building_scope`（楼栋数组）、`index_status`（0 未索引 / 1 索引中 / 2 已索引 / 3 失败）、`index_error`。
- 索引状态要用不同颜色标签，失败时把 `index_error` 完整展示（这是排障入口）。
- 重建索引是耗时操作（调 embedding 模型），按钮必须给 loading 与「已完成 N 篇」的反馈，禁止无反馈重复点击。
- 实现补充：
  - 重建索引单篇与全量都放宽了 axios 超时（单篇 180s、全量 600s），`http.ts` 默认 20s 不够。全量走确认弹窗，返回 `{total, results[]}`，逐篇看 `error` 与 `index_status`。
  - **重建索引返回 200 不代表成功**：切分与落库先做，随后才写 Qdrant；embedding/Qdrant 不可达时接口仍 200，但 `index_status=3`，`index_error` 形如「清理旧向量失败：Unexpected Response: 502」。页面据返回的 status 判定成功/失败，失败时自动弹出 `index_error` 全文。
  - 失败时切片其实已经生成（切片在 embedding 之前完成），所以「有切片但全部 `vector_id` 为空」是索引失败的典型表现。
  - 手写切片后端不计算 `char_count`/`token_count`，前端提交时补 `char_count = 内容长度` 便于列表展示。
  - 分类 `parent_id` 与文档 `category_id` 在库里都是 NOT NULL，顶级分类用 `0`，所以表单里「留空」要显式转成 0。

### 7.14 AI 问答 `/ai/chat`（已完成）

- 接口：`POST /ai/chat`（非流式，慢）、`POST /ai/chat/stream`（SSE）、`POST /ai/chat/sessions`、`GET /ai/chat/sessions/{session_id}/history`。
- 请求体：`{ question: string, session_id?: string }`。`session_id` 是**当前用户命名空间内的子键**，后端会拼成 `user:{uid}:{session_id}`，所以传别人的 session_id 也读不到别人对话。
- **SSE 实现要点（务必按此做）**：
  - 后端返回 `text/event-stream`，每帧都是 `data: {json}\n\n`，**没有 `event:` 字段**，事件类型在 JSON 的 `type` 里。
  - 三种帧：`{"type":"delta","content":"增量文本"}`、`{"type":"done","session_id","answer","chunk_ids","intent","confidence","needs_human"}`、`{"type":"error","message"}`。
  - **不能用 `EventSource`**：它无法携带 `Authorization` 头。必须用 `fetch` + `ReadableStream` 手动按行解析 `data:`，并用 `AbortController` 支持「停止生成」。
  - `done` 到达后要用它的 `answer` 覆盖流式拼出来的文本（两者理论上一致，但 `done` 是权威值），`chunk_ids` 展示为「参考资料」列表（形如 `12:3` 是「文档 12 第 3 段」）。
  - `needs_human=true` 时要给出「转人工」提示，不要当成正常答案。
- 历史会话：`GET /ai/chat/sessions/{id}/history` 返回该会话消息，可用于刷新后恢复。
- 已知限制：首次提问包含「改写问题 + 意图分类 + 检索 + 重排 + 生成 + 护栏评分」多次模型调用，非流式接口可能要十几秒，**默认用流式**。
- 实现补充（实测）：
  - 帧分隔是 `

`，每帧一行 `data: {json}`；解析时按 `

` 切块再取 `data:` 行，流末尾可能还有一帧没收尾，要单独兜一次。
  - **`done.answer` 必须覆盖流式文本，实测差别很大**：问「宿舍晚上几点关门？」，delta 拼出来是「暂无相关资料…来源：<入住与退宿>」，而 `done.answer` 是「已为您转接人工客服，请稍候…」，`needs_human=true`、`confidence=0`。如果只用 delta，就等于把护栏拦下来的答案展示给了用户。
  - 单次提问实测 60~85s（本地 qwen2.5:7b，CPU），页面要显示已等待秒数并提供「停止」，否则会被当成卡死。
  - 这条链路走 `fetch`，**不经过 axios 实例**，所以 401 不会触发 `http.ts` 的静默续期，`streamChat` 里单独判断 401 并提示重新登录。
  - `session_id` 存 localStorage，刷新时用 `GET /ai/chat/sessions/{id}/history` 恢复；历史 404（会话过期）时静默清掉本地 id，从空白开始。
  - 历史接口**只返回 AI 侧消息**，没有用户提问（见 12.17），页面用一条可关闭的提示说明，避免让人以为问句丢了。

### 7.15 权限管理 `/rbac/*`（已完成）

- 接口：`GET /rbac/me/permissions`、`GET /rbac/roles`、`POST /rbac/roles/{role_id}/permissions`、`POST /rbac/users/{user_id}/roles`。
- 只有角色列表与「给角色配权限」「给用户配角色」三个写操作，**没有角色 CRUD 接口**，不要设计新建角色页面。
- 改完权限后，目标用户的旧 token 会即时失效（后端维护 `perms_hash`），前端应提示「该用户需要重新登录」。
- 实现（2026-11-02 后端补齐接口后完成）：
  - 「配权限」抽屉：按 `module` 分组渲染权限目录，组内全选/半选；打开时先 `GET /rbac/roles/{id}/permissions` 回填，再允许提交 `perm_ids`。
  - 「给用户配角色」弹窗：`GET /rbac/users?keyword=` 搜索用户 → 选中后 `GET /rbac/users/{uid}/roles` 回填 → 提交 `role_ids`。
  - 两个保存动作都先二次确认，写明「覆盖式写入、未勾选项将被移除、目标用户需要重新登录」。
  - 实测：`GET /rbac/permissions` 27 条；`POST /rbac/roles/{id}/permissions` 返回 `{msg:"ok"}`（不是对象，成功提示别读返回体）；非法 `perm_id` 返回 400 且原有绑定不受影响。

---

### 7.16 学生端 `/student/*`（6 页，2026-11-02 补齐）

学生端不是「管理端的精简版」，入口与菜单独立（`StudentLayout` 顶部横向导航），登录后按权限自动分流。

**分流规则（`src/utils/roleHome.ts`）**

不看 `user_type`：库里 `it_admin`、`it_tester` 都是 1，而模型注释里 1 是「学生」，字段不可信。
现在的规则是「有没有管理端专属权限」——命中 `ADMIN_ONLY_PERMS`（`dorm:assignment:manage`、`utility:manage`、`sys:role:view`、`college:read` 等）任意一条即判为管理端；否则有 `student:read` 就是学生端。
这样学生即使拿到 `ticket:read`、`utility:read` 这类只读权限，也不会被误判成管理员。

**六个页面**

| 页面 | 接口 | 权限码 | 说明 |
|---|---|---|---|
| 我的档案 | `GET /students` | `student:read` | 数据范围 1，后端只返回本人，前端不传 userId |
| 我的宿舍 | `GET /dorm/assignments/me` + `GET /dorm/buildings` + `GET /dorm/beds` | 仅登录 / `dorm:building:read` / `dorm:room:read` | 楼栋名与床位号可解析，**房间号只能显示 #id**（见 12.23） |
| 我要报修 | `GET/POST /tickets`、`GET /tickets/{id}/flows` | `ticket:read` + `ticket:manage` | 列表只含本人（后端按 applicant_id 过滤），状态筛选为客户端过滤 |
| 我的账单 | `GET /utility/bills`、`GET /utility/payments?bill_id=` | `utility:read` | **当前恒为空**，后端账单范围没有「本人」档（见 12.22），页面写明原因 |
| 消息中心 | `/notifications*`、`/notices*`、`/threads*` | `msg:read` + `msg:send` | 三个 Tab：站内信（未读角标、标为已读）、宿舍公告（只看已发布、置顶优先、点开计一次阅读）、留言板（发起、回复、官方回复标记） |
| AI 问答 | `/ai/chat/*` | `kb:read` | 复用管理端 `AiChatPage` |

**实现注意**

1. 菜单按权限过滤，没开权限的入口不渲染，而不是点了再报 403；页脚说明「看不到的入口需要管理员开通」。
2. 报修提交时把「我的宿舍」的 `building_id / room_id / bed_id` 一起带给后端，宿管按楼栋筛选能看到；同时提供「具体位置」文本供师傅上门。
3. 学生不能流转/关闭工单，也不能关闭留言：详情里只展示流程与回复，无流转按钮。唯一的学生侧写操作是「撤销报修」——仅当状态为待审(1)/通过(2) 且是本人提交，调用 `POST /tickets/{id}/cancel`，必须带 `version`；终态后端返回 400「工单当前状态不允许该操作」，已实测。
4. 公告阅读数：`GET /notices/{id}` 会让 `read_count +1`，所以列表页只渲染列表数据，点「查看全文」才请求详情；详情查询设 `staleTime: Infinity`，避免来回开关把阅读数刷高。
4. 留言的「只看我的 / 含公开」是前端二次过滤——后端对 scope<3 已按「本人发起 OR is_public」过滤。
5. 学生角色的权限需在 `seed_rbac.py` 的 `STUDENT_PERMISSIONS` 里补齐：`ticket:read`、`ticket:manage`、`msg:read`、`msg:send`、`utility:read`、`dorm:building:read`、`dorm:room:read`，否则重跑种子会把权限打回原样。

## 8. 关键业务流程（前端必须理解，否则做不对状态）

**入住 → 退宿**：楼栋 → 房间 → 床位（`dorm_bed`）→ 写 `dorm_assignment`（status=1）→ 床位标记占用 → 重算楼栋统计（房间数/床位数/空闲数）。退宿则反向：记录 status=2、写退宿日期、床位释放、重算统计。

**调宿**：不是修改原记录，而是「原记录置退宿 + 新建一条 `assign_type=2` 的记录」。所以同一学生历史上会有多条记录，列表要能看出轨迹。

**抄表 → 出账 → 缴费**：抄表产生 `usage_amount`；出账时按账期汇总该房间用量，套价目表算出水费电费；缴费写 `util_payment` 并累加账单的 `paid_fee`，据此改 `pay_status`。

**工单流转**：提交（1 待审）→ 审批（2 通过 / 3 驳回）→ 派单（指定处理人，仍为 2）→ 完工（4 完成）；任意时刻可取消（5）。每次流转写一条 `ticket_flow`。

**知识库 → AI 问答**：文档 → 切片 → 向量（Qdrant）。问答时按用户数据范围过滤受众与楼栋，检索切片后生成答案并回传 `chunk_ids`。所以「文档的 audience / building_scope 配错」会直接表现为「AI 答不出来」。

---

## 9. 视觉与交互规范

- 一律 Ant Design 5 组件，不要引第二套 UI 库。图标用 `@ant-design/icons`。
- 列表页统一结构：工具栏（筛选 + 主操作 + 刷新）→ 表格 → 分页。工具栏用 `className="page-toolbar"`（已在 `styles.css` 定义）。
- 表格：`size="middle"`、`rowKey="id"`、`pagination={{ pageSize: 20, showSizeChanger: false }}`；长文本列 `ellipsis`；金额右对齐保留两位；状态用彩色 `Tag`。
- 空态、加载态、错误态三件套必须齐：表格 `loading`、空数据用默认空态或自定义插画、请求失败已由请求层弹提示。
- 破坏性操作（删除、退宿、下架）必须二次确认，用 `Popconfirm` 或 `Modal.confirm`，文案写清后果。
- 表单校验在前端先拦一遍（必填、长度、数值范围），不要等后端 422。
- 日期用 `DatePicker`，月份账期用 `DatePicker picker="month"` 后再格式化成 `YYYY-MM`。
- 响应式：≥1280 双列布局，<992 单列；Sider 已设 `breakpoint="lg"`。

---

## 10. 质量要求

- TypeScript 严格模式零报错，`npm run build` 必须通过（先 `tsc -b` 再打包）。
- 请求统一走 TanStack Query：写操作成功后 `invalidateQueries` 对应 key，不要手动改本地缓存。
- 搜索类输入做 300ms 防抖；不要每次按键都打接口。
- 组件拆分：单文件超过 300 行就该拆（尤其 7.14 的聊天页与 7.7 的账单页）。
- 不要引入新的全局状态库；服务端状态交给 Query，登录态用现有的 Context。

---

## 11. 交付阶段

**P0（核心业务闭环，必须先做）— 已完成**
1. ✅ 工单详情页 + 流转时间线（`/tickets/:id`）
2. ✅ 水电：表计与抄表（`/utility/meters`）、账单与缴费（`/utility/bills`）
3. ✅ 工单列表状态筛选：改为一次加载最近 100 条 + 客户端过滤（后端仍不支持 `status` 参数）

**P1（管理完整性）**
4. ✅ 单价配置（含阶梯预览）——`/utility/prices`
5. ✅ 公告、通知、留言板
6. ✅ 组织域四实体（学生档案已接入住宿分配的选人）

**P2（增强）**
7. ✅ 知识库管理 + AI 问答（SSE）
8. ✅ 权限管理（配权限 + 给用户配角色，覆盖式写入前先回填现状）
9. ✅ WebSocket 实时推送（通知角标、工单状态变化）

每阶段完成的标准一致：功能可用 + `npm run build` 通过 + `DEV-PLAN.md` 已更新 + 本文对应条目状态已改。

---

## 12. 后端缺口与已知坑（不用再查，直接照此处理）

1. **列表没有 total**：不能做总数与跳页。需要总数就提需求给后端。
2. **工单列表不支持 status 筛选**：`GET /tickets` 只有 `page/size`，前端传 `status` 会被忽略。现状是「筛选时逐页加载到 1000 条再客户端过滤」，超过上限会提示可能不全；要精确筛选全量仍需后端加参数。
3. **没有「按姓名搜用户」接口**：住宿分配、派单只能填 `user_id`。学生档案列表只能按 `student_no` 查。
4. **没有统计接口**：列表接口都只有 `page/size` 且不返回 total，概览的业务数字只能逐页拉全量再算（`fetchAllPages`，上限 1000 条）。超过上限后数字只是下限，需要后端补统计接口或 `total`。
5. **角色没有 CRUD**：只有「给角色配权限」「给用户配角色」。
6. **`/health` 不走信封**，返回裸 JSON，且 `deep=1` 时才会探 Qdrant/Ollama。
7. **refresh 的 Cookie 路径限定** `/api/v1/auth/refresh`，任何改名或换路径的请求都拿不到 Cookie。
8. **AI 非流式接口很慢**（十几秒），体验上必须用 SSE。
9. **`event_type` 是字符串**，不是数字，别按枚举数字处理。
10. **软删除**：所有删除都是 `is_deleted=true`，列表不返回已删数据，别指望「回收站」。
11. **工单流转必须带 `version`**：`TransitionIn` 把 `version` 设为必填（乐观锁），与工单当前 `version` 不一致返回 409「工单已被他人修改，请刷新后重试」。漏传就是 422，之前所有流转按钮都因此失效。
12. **抄表记录删除不回退读数**：`DELETE /utility/readings/{id}` 只软删记录，表计 `last_reading` 不回退，后续账期用量会偏小。
13. **缴费渠道、表计状态、留言分类都没有枚举**：`pay_channel`、`util_meter.status`、`msg_thread.category` 后端只约束为正整数，前端标签与展示方式是自定约定，后端定枚举后需回来对齐。
14. **阶梯重叠会重复计费**：`_calc_tiered` 的注释写着「档位重叠不会重复计算」，但实现是把每档的 `min(基数, tier_end) - tier_start` 各自累加。实测 `[0,200)@0.5 + [150,∞)@0.8`、用量 230、免费 30 时算出 140 元（正确应为 100 元），多出的正是重叠段 50 单位 × 0.8。缺口段则确实不计费（`[0,200)+[250,∞)`、用量 300 得 140）。前端在阶梯预览里对重叠给出「会重复收费」的警告，但不阻断保存。
15. **组织域没有唯一性校验**：`college_code`、`student_no`、`teacher_no` 重复提交都返回 200 并落库（实测连续建了两条 `CS` 与两条 `T2026001`）。前端不拦，需要唯一性只能后端补索引/校验。
16. **重建索引失败仍返回 200**：`POST /knowledge/documents/{id}/reindex` 与 `/ai/kb/reindex-all` 在 embedding 或 Qdrant 不可用时仍返回 200，失败只体现在 `index_status=3` 与 `index_error`。前端必须读返回体判断成败，不能靠 HTTP 状态码。
17. **AI 会话历史缺用户提问**：`GET /ai/chat/sessions/{id}/history` 返回的 `messages` 只有 `type: "ai"`，没有 `human`，而且会出现两条 ai（流式的中间态 + 最终答案）。刷新后只能看到答案、看不到自己问过什么；前端在页面上给了一条说明，要真正对齐需后端补存用户消息。
18. ✅ 已解决（2026-11-02）。**原本没有权限目录接口**：`POST /rbac/roles/{id}/permissions` 收 `perm_ids`（数字 ID），但没有 `GET /rbac/permissions`，前端无法把权限码映射成 ID，也无法渲染权限勾选树。目前只做只读展示。
19. ✅ 已解决（2026-11-02）。**原本角色/用户的既有绑定查不到**：没有 `GET /rbac/roles/{id}/permissions`、`GET /rbac/users/{uid}/roles`，而两个分配接口都是**全量覆盖**语义，盲提交会把未勾选的绑定清空。另外没有用户列表接口，只能手填 `user_id`。
20. ✅ 已解决（2026-11-02，新增 `is_superuser`）。**原本 `/rbac/me/permissions` 与登录返回不一致**：管理员登录返回 `permissions=["*"]`，该接口却把它展开成「权限表里已有的权限码」——实测这台库的 `sys_permission` 只有 1 条记录（`ticket:manage`）。所以该接口对管理员只能当「权限表里有什么」看，判权仍必须用登录返回的 `permissions`。

21. **本地依赖被代理劫持的表现（环境坑，不是代码问题）**：后端进程若带着 `HTTP_PROXY=http://127.0.0.1:7890` 启动，`/health?deep=1` 里 qdrant / ollama 恒为 `false`，重建索引的 `index_error` 形如「清理旧向量失败：Unexpected Response: 502 (Bad Gateway)」，但 `curl http://127.0.0.1:6333` 直连正常。原因是 mysql / redis 走原生驱动不经过 HTTP，只有 httpx 发出的请求被代理。已用「清空代理变量另起实例」验证过链路本身完好。概览页的依赖状态卡片对这种情况有专门提示。

22. **账单没有「本人」数据范围**：`_util_scope_where` 只处理 scope=4（按楼栋）与 5（全校），其余一律 `where(false())`。所以学生（本人范围）即使有 `utility:read`，`GET /utility/bills` 也只会返回空数组——不报错、看不出原因。前端页面已按真实接口实现，并在空态里说明；需要后端给 scope=1 补「按本人宿舍 room_id 过滤」的分支。
23. **房间名解析不到**：`list_rooms` 对 scope<5 直接 `return []`，`get_room` 又要求 `scope.building_ids` 包含房间所属楼栋，而本人范围的 ScopeContext 只有 `user_id`（没有 building_ids），必然 403。床位反而可用——`/dorm/beds` 对本人范围只返回自己那张床。建议后端让 `GET /dorm/assignments/me` 直接带 `building_name / room_no / bed_no`，前端就不必再拼三个接口。

24. **退宿不校验欠费**：`checkout_assignment` 只把记录置为退宿、释放床位并重算楼栋统计，不管该房间是否有未结清账单。前端只在确认弹窗里提示，没有阻断（阻断属于业务规则，需要产品定）。若要在后端拦截，建议加参数 `force: bool`，默认有欠费时 409「该房间还有 N 张账单未结清」。
25. **出账不校验抄表**：`generate_bill` 直接 `sum(usage_amount)`，没有抄表记录时用量为 0，仍然生成账单；随后该账期因「该账期账单已存在」无法重出，只能先删账单再出。前端在单间/批量出账前做了提示与跳过，但根治要后端在无抄表时返回 400 或提供 `allow_empty=true` 开关。

24. **退宿不校验欠费**：`checkout_assignment` 只把记录置为退宿、释放床位并重算楼栋统计，不管该房间是否有未结清账单。前端只在确认弹窗里提示，没有阻断（阻断属于业务规则，需要产品定）。若要在后端拦截，建议加参数 `force: bool`，默认有欠费时 409「该房间还有 N 张账单未结清」。
25. **出账不校验抄表**：`generate_bill` 直接 `sum(usage_amount)`，没有抄表记录时用量为 0，仍然生成账单；随后该账期因「该账期账单已存在」无法重出，只能先删账单再出。前端在单间/批量出账前做了提示与跳过，但根治要后端在无抄表时返回 400 或提供 `allow_empty=true` 开关。

---

## 13. 配套文档

| 文件 | 用途 |
|---|---|
| `docs/DEV-PLAN.md` | 总体规划、模块进度表、变更日志（每次改业务必须更新） |
| `docs/API.md` | 124 个接口的方法、路径、权限码、请求/响应模型（自动生成，勿手改） |
| `docs/openapi.json` | 机器可读契约，用于 `openapi-typescript` 生成 TS 类型 |
| `README.md` | 快速开始与已实现清单 |
