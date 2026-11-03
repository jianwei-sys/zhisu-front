# 前后端交接说明

日期：2026-11-03
视角：前端。说明两边怎么对齐、边界在哪、还有哪些没对齐。

---

## 一、契约的唯一真相

| 文件 | 用途 | 能不能手改 |
|---|---|---|
| `docs/openapi.json` | 机器契约，字段名、必填、类型、长度以它为准 | 不能，由脚本生成 |
| `docs/API.md` | 同一份契约的可读版，含权限码 | 不能，由脚本生成 |

生成方式：

```powershell
$env:BACKEND_DIR = "C:\Users\Administrator\Desktop\zhisu-client-core"
& "$env:BACKEND_DIR\venv\Scripts\python.exe" scripts/gen-api.py
```

后端改完接口，前端第一件事是重跑这个脚本，然后同步 `src/api/types.ts`。现在的约定是「改接口就同步 types」，没有自动机制，这是一处已知风险。

---

## 二、必须对齐的四个公共约定

### 2.1 响应信封

除 `/health` 外，所有 `/api/v1/*` 返回：

```json
{ "code": 0, "message": "ok", "data": {}, "trace_id": "...", "timestamp": "..." }
```

前端在 `src/api/http.ts` 统一解包，业务代码拿到的直接是 `data`。`/health` 是裸 JSON，单独处理。

错误时 `code` 非 0，`message` 直接展示给用户。后端如果把技术细节写进 message，用户会看到看不懂的东西，这点请后端注意。

### 2.2 认证

- 登录返回 `access_token` 放 `Authorization: Bearer`，前端存 localStorage
- refresh token 在 HttpOnly Cookie 里，前端带 `withCredentials`
- access token 过期时前端静默调 `/auth/refresh` 并重放原请求，用户无感
- 刷新也失败才跳登录页

### 2.3 权限

判权只用登录返回的 `permissions` 数组，管理员是 `["*"]`。前端不比对用户名、角色名、`user_type`。

`user_type` 在这套库里不可信：`it_admin` 和 `it_tester` 都是 1，而字段注释里 1 是学生。所以角色分流改成看权限码集合（见 `src/utils/roleHome.ts`）。

### 2.4 数据范围

后端 `data_scope` 语义：1 本人、2 本班、3 本院、4 管辖楼栋、5 全校。

各域的实际行为（前端实测，不是文档写的）：

| 域 | 范围 1 的行为 | 备注 |
|---|---|---|
| 工单 | 只返回 `applicant_id = 我` 的 | 正常，学生端靠这个 |
| 通知 | 只返回 `user_id = 我` 的 | 正常 |
| 留言 | 本人发起的 + `is_public = true` 的 | 正常 |
| 公告 | 已发布的 + 本人创建的 | 正常 |
| 房间 | **返回空数组** | 本人范围拿不到房间（见 4.2） |
| 床位 | 只返回自己那张床 | 可用于显示床位号 |
| 楼栋 | **不筛选，返回全部** | 没有范围过滤，所以学生能看到楼栋名 |
| 账单 | **返回空数组**（`where(false())`） | 本人/本班/本院都不支持，只有 4 和 5 有实现 |

这四行粗体的行为不是设计意图，是没实现。前端已经按「拿不到就说清楚」处理，没有伪造数据。

---

## 三、前端的实现边界

接手时请守住这几条，它们是这套代码能被看懂的原因：

1. **页面不直接发请求**。所有请求在 `src/api/<域>.ts`，页面只调函数。
2. **不造假数据**。接口拿不到就显示空态或「—」，不做本地 mock 冒充完成。
3. **不猜 ID**。比如权限分配要 `perm_ids` 数字，必须先从 `/rbac/permissions` 拿映射，不按种子顺序猜。
4. **覆盖式写入前必须先 GET 回填**。两个权限分配接口都是先删后插，不回填等于清空。
5. **前端字段约定要标注**。有些字段后端只约束正整数，没有枚举，前端标签是自定的，比如 `pay_channel`（现金/微信/支付宝/银行卡/校园卡）、`util_meter.status`（启用/停用）、`msg_thread.category`。这些在 `docs/DEV-PLAN.md` 第六节有记录，后端定枚举后要回来对齐。

---

## 四、还没对齐的清单

### 4.1 只能后端补，前端已做好占位

| 编号 | 缺口 | 前端现状 | 后端要做 |
|---|---|---|---|
| 1 | 账单没有本人范围 | 页面完整，空态写明原因 | 给 scope=1 补「按本人在住房间过滤」 |
| 2 | 房间名拿不到 | 显示 `#1` | 让 `assignments/me` 带 `room_no`，或放开本人房间查询 |
| 3 | 学生角色权限会被种子覆盖 | 已在库里补了 7 个权限码 | 把 7 条写进 `seed_rbac.py` 的 `STUDENT_PERMISSIONS` |
| 4 | 没有用户管理接口 | 无法做页面 | 开建账号、改密、禁用、重置密码 |
| 5 | 没有文件上传 | 附件字段全空 | 开 `POST /files` 或直传签名 URL |
| 6 | 工单列表不认 status | 客户端筛选，超 1000 条提示可能不全 | 加 `status` 查询参数 |
| 7 | 列表没有 total | 客户端分页 | 返回 `total` 或 `has_next` |
| 8 | 出账不校验抄表 | 前端已拦（告警 + 默认跳过） | 无抄表时返回 400，或加 `allow_empty` 开关 |
| 9 | 退宿不校验欠费 | 前端弹窗已列出未结清账单 | 加 `force` 参数，默认 409 |

第 1 到第 3 条的详细契约与 curl 验收命令在 `docs/BACKEND-GAP-student-end.md`。第 4、5 条没有单独文档，直接按上表提。

### 4.2 已经解决的（留档，避免重复讨论）

- 权限目录、角色已绑权限、用户已绑角色、用户搜索这四个只读接口已补，`MyPermissionOut` 增加了 `is_superuser`。经过见 `docs/BACKEND-GAP-rbac-permissions.md`。

---

## 五、联调怎么走

### 5.1 前端起法

```powershell
cd C:\Users\Administrator\Desktop\zhisu-front
npm install
npm run dev     # 5173，/api 代理到 127.0.0.1:8000，WebSocket 同一条代理
```

不需要 `.env`。代理地址写死在 `vite.config.ts`，换后端机器改这里。

### 5.2 后端起法（交接时必须告诉前端）

启动前先清代理变量，否则 Qdrant 和 Ollama 会假挂：

```powershell
cd C:\Users\Administrator\Desktop\zhisu-client-core
Remove-Item Env:HTTP_PROXY,Env:HTTPS_PROXY,Env:ALL_PROXY -ErrorAction SilentlyContinue
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

验证：`curl.exe "http://127.0.0.1:8000/health?deep=1"` 四项都应为 true。

### 5.3 前端验收的最小集

后端说「改好了」，前端按这五条验，不需要全点一遍：

| 场景 | 期望 |
|---|---|
| 学生登录 `it_tester` | 落在学生端，六个菜单，消息中心有未读角标 |
| 学生看账单 | 能看到自己房间的账单，不是空表 |
| 学生看宿舍 | 楼栋名、房间号、床位号都是中文名，不是 `#1` |
| 重跑 `seed_rbac` 后学生登录 | 权限仍包含 ticket、msg、utility、dorm 的读权限，不掉线 |
| 报修带图 | 前端能选图并上传，详情里能看到 |

---

## 六、沟通上的两个建议

1. **后端改字段前先说一声**。前端 types 是手抄的，改字段名不会编译报错，会运行时出现 `undefined`。改完请给一句「字段 X 改名 Y」，前端同步 types 和页面。
2. **不要用 200 表达失败**。现在重建索引失败仍返回 200，只把失败写进 `index_status`，前端得读返回体才能判断。这类接口越多，前端越容易漏判。新接口建议直接用 4xx/5xx。
