# 智宿宿舍管理系统 · 前端交接文档

最后更新：2026-11-03
适用对象：接手这套前端的人，以及离职后自己继续开发。

---

## 1. 这是什么

宿舍管理系统的前端，配套一个 FastAPI 后端（独立仓库）。分两套界面：

- 管理端：宿管和校方使用，左侧菜单，覆盖宿舍、报修、水电、消息、组织、知识库、权限
- 学生端：顶部导航，只看自己的档案、宿舍、报修、账单、消息和 AI 问答

登录后按权限码自动分流到对应界面，不做角色名判断。

---

## 2. 现状

| 项目 | 现状 |
|---|---|
| 代码规模 | 28 个页面、33 条路由、85 个 ts/tsx 文件、约 11.6k 行 |
| 技术栈 | React 19、TypeScript、Vite、antd 5、TanStack Query 5、axios、dayjs |
| 构建 | `npm run build` 通过，无类型错误 |
| 打包 | 路由级懒加载，首屏 index 约 90KB（gzip 34KB），页面各 6~14KB，antd vendor 1.31MB（gzip 410KB） |
| 接口 | 后端 77 条接口，前端用了 75 条 |
| 业务闭环 | 入住到退宿、报修全流程、公告、留言、权限、知识库与问答均打通 |
| 页面语言 | 全中文，文案按宿管实际用语写 |

后端仓库在 `C:\Users\Administrator\Desktop\zhisu-client-core`（FastAPI + SQLAlchemy + MySQL + Redis + Qdrant + Ollama）。

---

## 3. 怎么跑起来

### 3.1 前端

```powershell
cd C:\Users\Administrator\Desktop\zhisu-front
npm install
npm run dev        # http://localhost:5173
npm run build      # 类型检查 + 打包到 dist/
npm run preview    # 预览打包结果
```

开发服务器把 `/api` 代理到 `http://127.0.0.1:8000`，WebSocket 也走同一条代理（`ws: true`）。配置在 `vite.config.ts`，没有 `.env` 依赖。

### 3.2 后端

需要 MySQL 3306、Redis 6379；知识库和 AI 问答另需 Qdrant 6333、Ollama 11434。

**启动后端前先清掉代理变量**，这是本项目踩得最久的一个坑：

```powershell
cd C:\Users\Administrator\Desktop\zhisu-client-core
Remove-Item Env:HTTP_PROXY,Env:HTTPS_PROXY,Env:ALL_PROXY -ErrorAction SilentlyContinue
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

验证：`curl.exe "http://127.0.0.1:8000/health?deep=1"`，四项都应返回 true。

### 3.3 账号

| 账号 | 密码 | 说明 |
|---|---|---|
| it_admin | Passw0rd!9 | 管理员，权限 `["*"]`，落到管理端 |
| it_tester | Passw0rd!9 | 当前挂在学生角色上，落到学生端 |

`it_tester` 原本是 tester 角色，为了让前端能验学生端，手工改成了 student 角色。要改回去：权限管理页面给用户配角色，或用 `POST /rbac/users/2/roles {"role_ids":[2]}`。

---

## 4. 代码结构与约定

```
src/
├── api/            请求封装，页面不直接发请求
│   ├── http.ts     信封解包、401 静默续期、silent 静默失败
│   ├── paging.ts   后端无 total 时的逐页取全工具
│   ├── ws.ts       WebSocket 客户端（引用计数 + 指数重连）
│   ├── types.ts    接口类型与枚举（手抄 openapi，改接口要同步）
│   └── auth/dorm/tickets/utility/messages/org/knowledge/ai/rbac/system.ts
├── components/     按域分组，跨页复用的弹窗、抽屉、表格卡片
├── layouts/        AdminLayout（侧边菜单）、StudentLayout（顶部导航）
├── pages/          一个路由一个文件
├── store/auth.tsx  登录态、权限数组、can()
└── utils/          格式化、防抖、角色分流、WebSocket hook、概览统计
```

约定（改代码前先看这几条）：

1. 页面不写 axios 和 fetch，请求一律走 `src/api/*`。唯一例外是 AI 的 SSE，在 `api/ai.ts` 里用原生 fetch，因为 EventSource 带不了 Authorization 头。
2. 服务端状态全交给 TanStack Query，写成功后用 `invalidateQueries` 按前缀失效，不引入其它状态库。
3. 列表页固定结构：工具栏 `className="page-toolbar"` → `Table(size="middle", rowKey="id")` → 分页 `pageSize 20, showSizeChanger false`。
4. 单文件不超过 300 行，超了就拆组件。目前只有 `api/types.ts`（532 行）超出，它是纯类型声明。
5. 判权只看登录返回的 `permissions`，管理员是 `["*"]`，禁止比对用户名或角色名。
6. `docs/API.md` 和 `docs/openapi.json` 由 `scripts/gen-api.py` 生成，不要手改。

---

## 5. 已完成的功能

### 管理端

| 模块 | 做了什么 | 验收要点 |
|---|---|---|
| 概览 | 房间数、床位使用率、在住人数、待处理工单、账单应收已收待收、常用入口、依赖服务状态 | 每块独立判权，缺权限显示「—」不是 0 |
| 楼栋 | 增删改查，楼栋统计 | |
| 房间 | 增删改查，床位随房间自动同步 | 房间号同楼栋内唯一，重复返回 409 |
| 住宿分配 | 入住、调宿、退宿 | 退宿弹窗列出未结清账单；调宿后原记录置退宿并新建一条 |
| 报修工单 | 列表、详情、流转时间线、审批派单完工取消 | 流转必须带 version，按钮按状态机与权限显隐 |
| 表计与抄表 | 表计增删改、抄表录入与历史、用量自动算 | 用量等于本次减上次，由后端算 |
| 账单与缴费 | 筛选、单间出账、按楼栋批量出账、缴费、滞纳金与减免、缴费记录 | 重复出账 409 不关弹窗；批量出账默认跳过无抄表房间 |
| 单价与阶梯 | 水/电分 Tab，档位增删改，阶梯预览 | 重叠区间会给「会重复收费」警告但不阻断 |
| 公告 | 草稿、发布、下架、编辑、删除 | 全校公告只有管理员能发，宿管必须选楼栋 |
| 我的通知 | 未读筛选、标为已读、全部已读、发站内信 | 菜单带未读角标，WebSocket 实时刷新 |
| 留言板 | 列表、详情抽屉、回复、受理、办结、关闭 | 官方回复蓝框标记，状态机 1→2→3，非终态可关闭 |
| 组织档案 | 学院、班级、学生、教师四个实体 | 共用一个通用 CRUD 组件，页面只声明字段 |
| 知识库 | 文档与分类、切片增改删、单篇与全量重建索引 | 索引失败要展示 index_error 全文 |
| AI 问答 | SSE 流式、停止生成、参考资料、转人工提示、历史恢复 | done 帧必须覆盖流式文本，见 6.9 |
| 权限管理 | 角色清单、我的权限、配权限抽屉、给用户配角色 | 两个写操作都是覆盖式，提交前必须先 GET 回填现状 |

### 学生端

| 页面 | 做了什么 |
|---|---|
| 我的档案 | 学号、学院、班级、专业、住宿状态等，后端按本人范围返回 |
| 我的宿舍 | 楼栋名、床位号可显示，房间号只能显示编号（见 6.10） |
| 我要报修 | 提交报修、列表只看本人、详情看处理流程、待审或通过可撤销 |
| 我的账单 | 账单列表、展开看缴费记录；当前数据恒空（见 6.10） |
| 消息中心 | 站内信（未读角标、标为已读）、宿舍公告（只看已发布、点开计一次阅读）、留言板（发起、回复） |
| AI 问答 | 复用管理端页面 |

---

## 6. 必须知道的坑

这一节是这份文档最重要的部分。都是实际踩过、有实测证据的。

### 6.1 后端进程带代理会导致 Qdrant/Ollama 假挂

`/health?deep=1` 里 mysql、redis 是 true，qdrant、ollama 却是 false，但 `curl http://127.0.0.1:6333` 直连正常。

原因：MySQL/Redis 走原生驱动不经过 HTTP，Qdrant/Ollama 走 httpx，被 `HTTP_PROXY=http://127.0.0.1:7890` 劫持后一律 502。重建索引会报「清理旧向量失败：Unexpected Response: 502」。

处理：启动后端的那个终端先清代理变量（见 3.2）。仅设置 `NO_PROXY` 不够可靠。

### 6.2 所有列表都不返回 total

后端列表接口只返回纯数组，参数只有 `page`/`size`（上限 100）。所以：

- 表格里的「共 N 条」只代表当前已加载的集合
- 需要全量时用 `src/api/paging.ts` 的 `fetchAllPages`，它逐页拉到「不足 100 条」为止，最多 10 页，返回 `{ rows, truncated }`，到上限要如实告诉用户「只是下限」

### 6.3 工单流转必须带 version

`POST /tickets/{id}/{action}` 的 body 必须有 `version`，与工单当前值不一致返回 409「工单已被他人修改」。漏传直接 422。工单终态是 3 驳回、4 完成、5 取消，终态不出任何流转按钮。

### 6.4 出账不校验抄表

`generate_bill` 直接汇总用量，没有抄表记录时用量为 0，仍然生成账单。更麻烦的是之后该账期会因「账单已存在」无法重出，只能先删账单。

前端已拦：单间出账选好房间和账期就查抄表，为空给黄色告警；批量出账默认「跳过本账期没有抄表的房间」。根治要后端在无抄表时返回 400。

### 6.5 退宿不校验欠费

`checkout_assignment` 只改状态、释放床位、重算楼栋统计，不看钱。前端在退宿弹窗里列出了未结清账单和合计待收，但没有阻断（阻断属于业务规则，要产品定）。

### 6.6 公告详情会让阅读数加一

`GET /notices/{id}` 对已发布公告执行 `read_count + 1`。所以列表页不能预拉详情，只有点「查看全文」才请求，详情查询设了 `staleTime: Infinity`，避免来回开关把数字刷高。

### 6.7 重建索引返回 200 不代表成功

切分和落库先做，写 Qdrant 在后。embedding 或 Qdrant 不可达时接口照样 200，失败只体现在 `index_status = 3` 和 `index_error`。前端必须读返回体判断成败，不能看 HTTP 状态码。典型形态是「有切片但全部 vector_id 为空」。

### 6.8 权限分配是覆盖式写入

`POST /rbac/roles/{id}/permissions` 和 `POST /rbac/users/{uid}/roles` 都是先删后插。拿不到现状就提交等于清空。所以两个弹窗都是先 GET 回填、再允许提交。

另外这两个接口成功时只返回 `{msg:"ok"}`，不是对象，别按对象回读。

### 6.9 AI 问答的 SSE

帧分隔是 `\n\n`，每帧一行 `data: {json}`，没有 event 字段。不能用 EventSource，只能 fetch + ReadableStream 手动解帧。

关键：`done.answer` 必须覆盖流式拼接的文本。实测问「宿舍晚上几点关门」，delta 拼出来是「暂无相关资料」，而 done 里是「已为您转接人工客服」，`needs_human=true`。只用 delta 等于把护栏拦下来的答案展示给用户。

单次提问本地 7b 模型要 60~85 秒，页面必须显示已等待秒数并提供停止。

### 6.10 学生端的两个数据范围限制

- 账单：`_util_scope_where` 只处理数据范围 4（楼栋）和 5（全校），其余一律 `where(false())`。学生是本人范围，所以 `GET /utility/bills` 恒返回空数组，不报错。页面已按真实接口实现，空态里写明原因。
- 房间号：`list_rooms` 对本人范围直接返回空数组，`get_room` 又要求房间在 `building_ids` 里，本人范围没有这个字段，必然 403。床位反而可用（`/dorm/beds` 对本人只返回自己那张床），楼栋名也可用（`/dorm/buildings` 没有范围过滤）。所以学生宿舍能显示「1 号楼 / 1 号床」，房间号只能显示编号。

### 6.11 学生角色权限会被种子脚本覆盖

为了让功能可用，通过接口给 student 角色补了 7 个权限码：`ticket:read`、`ticket:manage`、`msg:read`、`msg:send`、`utility:read`、`dorm:building:read`、`dorm:room:read`。

但 `seed_rbac.py` 里的 `STUDENT_PERMISSIONS` 还是老的 3 条，**重跑一次种子就会打回原样，学生端立刻全部 403**。要么让后端把这 7 条写进脚本，要么别重跑种子。

---

## 7. 还没做的

### 只能后端做

| 项 | 为什么卡住 | 影响 |
|---|---|---|
| 用户管理 | 全仓没有创建用户的代码，也没有改密、禁用、重置密码接口 | 无法在界面建账号，新宿管和新生只能跑 SQL。这是最硬的一条 |
| 文件上传 | 有 `SysFile` 表和 `attachments` 字段，但没有上传接口 | 报修不能发图，师傅容易白跑 |
| 账单本人范围 | 见 6.10 | 学生账单页恒空 |
| 房间名 | 见 6.10 | 学生宿舍显示 `#1` |
| 学生权限写进种子 | 见 6.11 | 重跑种子即失效 |
| 工单 status 参数 | 列表接口只认 page/size | 筛选只能客户端做，满 1000 条会提示可能不全 |
| 列表 total | 所有列表都返回纯数组 | 无法真分页，只能猜 |

详细契约与验收命令见 `docs/BACKEND-GAP-student-end.md` 和 `docs/BACKEND-GAP-rbac-permissions.md`。

### 需要产品拍板

1. 学生要不要自助缴费。现在 `POST /utility/payments` 只有宿管能调，学生只能看账单。
2. 退宿欠费要不要强制拦截。现在的处理是提示不阻断。
3. 出账是否允许无抄表。现在前端跳过，但后端本身允许。

### 前端还能做

1. 导出。账单、工单、学生名单导 CSV 或 Excel，月底对账现在只能一页页翻。
2. 列表加载失败态统一。后端挂掉时表格是空白加一条 toast，容易被当成「没数据」。
3. 学生档案补住宿历史。同一个学生的入住、调宿、退宿轨迹连起来看。
4. `api/types.ts` 改成 `openapi-typescript` 从 `docs/openapi.json` 生成，消除手抄漂移。需要联网装一个 devDependency。

---

## 8. 离职交接注意

### 8.1 代码在哪

前端在个人仓库 `github.com/jianwei-sys/zhisu-front`，`main` 分支已同步，最后两个提交是：

```
fdf61af feat: 管理端与学生端全部业务页面
16e3466 chore: 补前端规格文档、接口契约与生成脚本
```

后端 `zhisu-client-core` 在本地 Desktop 上，不在这个仓库里。如果公司要求代码留在公司，回家继续做需要一份副本，或者按 `docs/API.md` 的契约自己重写后端。

### 8.2 数据库要带走

**本项目没有提交任何建库脚本或种子数据。** `scripts/` 下只有一个生成接口文档的 Python 脚本。

现在库里的演示数据（1 号楼 101 房 4 床位、1 条在住记录、电表水表与 4 条抄表、1 张 141.50 元账单、公告、留言、知识库文档）是我用临时脚本调接口造出来的，脚本在系统临时目录，没有入库。

离职前务必导出一份 SQL：

```powershell
mysqldump -u root -p 你的库名 > zhisu-backup.sql
```

否则回家要从空库开始，所有演示数据都得重造。

### 8.3 本地笔记要一起拷

`.workbuddy/` 目录里是开发过程的项目记忆，包含后端地址、各接口的实测结论、权限改动记录、踩坑过程。已经加进 `.gitignore` 不入库，但对自己继续开发很有用，建议连同代码一起拷走。

### 8.4 代码归属

这是个人项目但在公司环境里开发。离职前建议和公司确认一件事：这套前端和后端的归属怎么算。前端在个人 GitHub 上，后端在公司目录里，两边状态不一致，容易在离职后产生纠纷。

### 8.5 交接给对方的话术

如果有人要接手：先读这份文档 → 读 `docs/FRONTEND-SPEC.md` 的 0 到 6 节了解约定与状态机 → 按第 3 节把前后端跑起来 → 用第 5 节的验收要点过一遍 → 按第 7 节的优先级排期。

---

## 9. 未来开发优先级

按「不补就没法真运营」到「体验优化」排序。

| 优先级 | 事项 | 理由 |
|---|---|---|
| P0 | 用户管理（建账号、改密、禁用、重置） | 现在新宿管入职只能跑 SQL，这不是能运营的系统 |
| P0 | 文件上传，接通报修附件 | 报修无图，师傅要二次上门，业务上最痛 |
| P1 | 账单数据范围补本人档 | 学生端账单页现在是个摆设 |
| P1 | 学生角色权限写进 seed 脚本 | 否则一次种子重置就全线 403 |
| P1 | 导出对账（账单、工单、名单） | 月底结账的人工成本 |
| P2 | 账单生成与缴费成功的通知 | 学生现在只能自己想起来去看 |
| P2 | 批量导入学生 | 新生入学量大的时候省事 |
| P2 | 操作日志（表已有，无写入与查询接口） | 查「谁改了账单」时用得上 |
| P3 | 移动端适配 | 学生侧现在能用，但手机上表格偏窄 |

---

## 10. 文档地图

| 文件 | 讲什么 |
|---|---|
| `docs/HANDOVER.md` | 本文，交接总览与坑位清单 |
| `docs/SUMMARY-FRONTEND.md` | 前端总结：现状、问题、未来规划（三段式，给人看） |
| `docs/HANDOVER-FE-BE.md` | 前后端交接：公共约定、数据范围实测行为、未对齐清单、联调与验收 |
| `docs/MIGRATION-TO-HOME.md` | 回家继续开发：要带走什么、数据库导出与恢复、环境清单、给 AI 的开场白 |
| `docs/FRONTEND-SPEC.md` | 前端规格书：路由表、每页交互、状态机、已知坑、后端缺口编号 |
| `docs/DEV-PLAN.md` | 进度真相：模块进度表、变更日志、待办与质量体检 |
| `docs/API.md` | 接口清单（生成物，勿手改） |
| `docs/openapi.json` | 机器契约，字段以它为准 |
| `docs/BACKEND-GAP-student-end.md` | 学生端三处 P0 与两条 P1，含 curl 验收命令 |
| `docs/BACKEND-GAP-rbac-permissions.md` | 权限模块历史缺口，已解决，留档 |
| `README.md` | 功能清单与启动方式 |

---

## 11. 常用验证命令

```powershell
# 后端依赖是否都通
curl.exe "http://127.0.0.1:8000/health?deep=1"

# 登录拿 token
curl.exe -X POST "http://127.0.0.1:8000/api/v1/auth/login" -H "Content-Type: application/json" -d "{\"username\":\"it_admin\",\"password\":\"Passw0rd!9\"}"

# 看某房间某账期的抄表（出账前确认）
curl.exe "http://127.0.0.1:8000/api/v1/utility/readings?room_id=1&period=2026-10" -H "Authorization: Bearer <token>"

# 看某角色当前权限（覆盖式写入前必须回填）
curl.exe "http://127.0.0.1:8000/api/v1/rbac/roles/4/permissions" -H "Authorization: Bearer <token>"
```
