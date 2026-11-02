# 后端缺口说明：权限管理（RBAC）写操作无法实现

> **✅ 已解决（2026-11-02）**：后端已补齐本文提到的 4 个接口，并在 `MyPermissionOut` 增加了 `is_superuser`。
> 前端已在同一天完成「配权限」抽屉与「给用户配角色」弹窗，本文件仅作历史记录保留。
> 实测：`GET /rbac/permissions` 返回 27 条；`POST /rbac/roles/2/permissions` 原样写回 200；非法 `perm_id` 返回 400 且不影响已有绑定。

> 提出方：前端（zhisu-front）｜日期：2026-10-28｜后端仓库：`zhisu-client-core`
> 目标：前端 `/rbac/roles` 页要支持「给角色配权限」和「给用户配角色」。当前**只能只读**，原因如下。
> 相关规格书记录：`docs/FRONTEND-SPEC.md` 第 7.15 节、第 12.18–12.20 条。

---

## 一、一句话结论

两个写接口都是**全量覆盖**语义，但缺少「权限目录」和「既有绑定查询」两类只读接口，前端既拿不到 `perm_ids` 也无法回填现状——盲提交会**清空未勾选的权限/角色**。请补 3 个只读接口，前端即可完成写操作。

---

## 二、现有接口（4 个）

| 方法 | 路径 | 权限码 | 说明 |
|---|---|---|---|
| GET | `/rbac/me/permissions` | 登录即可 | 当前用户角色、数据范围、权限码 |
| GET | `/rbac/roles` | `sys:role:view` | 角色列表（**不含权限**） |
| POST | `/rbac/roles/{role_id}/permissions` | `sys:role:manage` | 覆盖角色权限，body `{perm_ids: number[]}` |
| POST | `/rbac/users/{user_id}/roles` | `sys:user:manage` | 覆盖用户角色，body `{role_ids: number[]}` |

`RoleOut` 字段：`id / role_code / role_name / data_scope / description / status`。

---

## 三、三个阻塞点

### 1. 没有权限目录接口，拿不到 `perm_ids`

`AssignPermReq` 要的是**数字主键**：

```python
# app/schemas/rbac.py
class AssignPermReq(BaseModel):
    perm_ids: list[int]
```

但全仓没有任何接口返回 `sys_permission` 列表，前端无法把权限码（如 `dorm:room:write`）映射成 ID，也渲染不出权限勾选树。

**不能靠猜**：seed 的插入顺序在不同库上不一定一致，ID 一旦错位就是「把 A 权限配给了 B」。

### 2. 查不到角色当前已绑的权限，而写入是覆盖式

```python
# app/api/v1/rbac.py :: assign_perm_to_role
await db.execute(delete(SysRolePermission).where(SysRolePermission.role_id == role_id))
db.add_all([SysRolePermission(role_id=role_id, perm_id=pid) for pid in perm_ids])
```

先全删再插。前端如果拿不到角色现有权限集合，提交时未勾选项就等于被删除——一次误操作可以把角色权限清空。

### 3. 查不到用户已有角色，且没有用户列表

`POST /rbac/users/{user_id}/roles` 同样是覆盖式；`GET /rbac/users`、`GET /rbac/users/{uid}/roles` 都不存在，只能手填 user_id 且看不到该用户当前角色。

---

## 四、请求补充的接口

三个只读接口即可解锁全部写操作。返回字段建议直接对应模型列，避免前端再猜。

### 4.1 权限目录

```
GET /api/v1/rbac/permissions
权限码：sys:perm:view
查询参数：module?: string（按域过滤，可选）、perm_type?: 1|2（可选）
```

```json
[
  { "id": 12, "perm_code": "dorm:room:write", "perm_name": "维护房间",
    "module": "dorm", "perm_type": 2, "parent_id": 0, "sort": 20 }
]
```

字段来源：`app/models/system.py :: SysPermission`（`perm_code / perm_name / module / perm_type / parent_id / sort` 都已存在）。

### 4.2 角色已绑权限

```
GET /api/v1/rbac/roles/{role_id}/permissions
权限码：sys:role:view
```

```json
{ "role_id": 2, "perm_ids": [12, 15, 31] }
```

只要 `perm_ids` 即可，前端用它回填勾选状态。

### 4.3 用户已绑角色

```
GET /api/v1/rbac/users/{user_id}/roles
权限码：sys:user:manage
```

```json
{ "user_id": 7, "role_ids": [2, 3] }
```

### 4.4 可选但很需要：用户列表

```
GET /api/v1/rbac/users?keyword=&page=1&size=20
权限码：sys:user:manage
```

返回 `id / username / real_name / status`。没有它，配置角色只能手填 user_id（和现在住宿分配、派单一样的窘境）。

---

## 五、顺带要修的数据/语义问题

### 5.1 `sys_permission` 几乎是空的（重要）

实测这台库：

```
GET /rbac/me/permissions  ->  permissions: ["ticket:manage"]   （只有 1 条）
```

而 `app/scripts/seed_rbac.py` 的 `DEFAULT_PERMISSIONS` 里定义了 **27 条权限**（sys 4 / dorm 5 / ticket 3 / utility 2 / msg 2 / kb 2 / ai 1 / org 8）与 **4 个角色**（admin / teacher / student / dorm_manager）。当前库里只有 `admin`、`tester` 两个角色和 1 条权限，说明 **seed_rbac 没有完整跑过**。

影响：即使补了 4.1 的目录接口，它也只能返回那 1 条。建议先：

```powershell
cd C:\Users\Administrator\Desktop\zhisu-client-core
.\venv\Scripts\python.exe -m app.scripts.seed_rbac
```

### 5.2 `/rbac/me/permissions` 与登录返回不一致

- 登录 `POST /auth/login` 对管理员返回 `permissions: ["*"]`
- `GET /rbac/me/permissions` 对同一用户返回 `["ticket:manage"]`

原因在 `my_permissions` 里：拿到 `{"*"}` 后去 `sys_permission` 查「已有的全部权限码」再返回。权限表不全时，这个展开结果会**比实际权限少得多**，容易被误读成「管理员没有权限」。

建议二选一：要么直接返回 `["*"]`，要么在响应里加个标识（如 `is_superuser: true`）说明这是通配符展开结果。前端判权目前只用登录返回的那份，暂时不受影响，但这接口的语义要明确。

---

## 六、补完后的验收清单（前端会用这些验）

1. `GET /rbac/permissions` 返回全量权限（跑完 seed_rbac 后应是 27 条，覆盖 `sys:` / `dorm:` / `ticket:` / `utility:` / `msg:` / `kb:` / `ai:` / `org` 域）。
2. 对同一角色连续两次 `GET /rbac/roles/{id}/permissions`，第一次返回 `[]`，用 `POST` 配 `[12,15]` 后第二次返回 `[12,15]`。
3. `POST` 传不存在的 perm_id → 400「权限不存在或已删除」（已有逻辑，回归确认）。
4. `GET /rbac/users/{uid}/roles` 配完后能读到刚配的 role_ids。
5. 改完权限后目标用户旧 token 失效（`perms_hash` 机制），前端提示「该用户需要重新登录」。

---

## 七、前端当前状态

- `/rbac/roles` 页面已上线，**只读**：角色清单（编码/名称/数据范围/状态）+ 当前登录人的权限码按域分组。
- 页面顶部有黄色警示，直接写明缺哪三个接口，避免后来人误以为「前端忘了做」。
- 写操作代码一行没写——按规格书第 0 节，不允许用猜测的 `perm_ids` 或假勾选冒充完成。
- 三个接口补齐后，前端的改动量约：`src/api/rbac.ts` 加 3 个方法 + 角色行内「配权限」抽屉（勾选树）+ 「给用户配角色」弹窗（user_id + 角色多选，提交前展示当前角色）。

---

## 八、后端回复（2026-10-28 15:40）

报告里的三条阻塞**全部成立**，已按建议补齐。另外查出一处隐藏 bug 一并修了。

### 8.1 已新增的 4 个接口

| 方法 | 路径 | 权限码 | 响应 |
|---|---|---|---|
| GET | `/api/v1/rbac/permissions` | `sys:perm:view` | `PermissionOut[]`，支持 `module`、`perm_type` 过滤，按 module + sort + id 排序 |
| GET | `/api/v1/rbac/roles/{role_id}/permissions` | `sys:role:view` | `{role_id, perm_ids}` |
| GET | `/api/v1/rbac/users/{user_id}/roles` | `sys:user:manage` | `{user_id, role_ids}` |
| GET | `/api/v1/rbac/users` | `sys:user:manage` | `SysUserBrief[]`，支持 `keyword`（账号或姓名模糊）、`page`、`size` |

`PermissionOut` 在原有字段基础上补了 `sort`（前端排序需要，之前漏了）。字段与报告里的期望一致：`id / perm_code / perm_name / module / perm_type / parent_id / sort`。

角色或用户不存在时返回 404，与写接口的报错口径一致。

### 8.2 `/rbac/me/permissions` 语义已明确

管理员现在返回「权限表展开码 + `*`」，并新增 `is_superuser: true`。这样既保留展开结果（权限矩阵 UI 可用），又不会让权限表没铺全时看起来像「管理员没权限」。判权仍以登录返回的 `permissions` 为准，前端逻辑不用改。

### 8.3 顺带修的真实 bug

`assign_perm_to_role` 里查该角色下的用户时写了 `SysUserRole.is_deleted.is_(False)`，但 `sys_user_role` 是纯关联表，**没有 `is_deleted` 列**。也就是说只要某个角色下真的绑了用户，调这个接口就会 `AttributeError` 500。已去掉该条件（新写的两个查询也避开了同样的坑）。

### 8.4 需要你执行一次 seed（数据侧，代码改不了）

`sys_permission` 目前真的只有 1 条。种子脚本是幂等的（按 `perm_code` upsert，只增不删），跑一次即可：

```powershell
cd C:\Users\Administrator\Desktop\zhisu-client-core
.\venv\Scripts\python.exe -m app.scripts.seed_rbac
```

预期输出：`新增角色 3 个，新增权限 26 个，管理员权限 27 个，admin 角色绑定跳过`。
（本库没有 `username=admin` 的用户，脚本会打印警告并跳过绑定，属正常；`it_admin` 已经通过 `admin` 角色拿到 `*`。）

跑完后 `GET /rbac/permissions` 应返回 27 条，按域分布：sys 4、dorm 5、ticket 3、utility 2、msg 2、kb 2、ai 1、college 2、class 2、student 2、teacher 2。

### 8.5 测试与文档

- 新增 4 条集成用例：`TC-RBAC-02`（目录可读 + module 过滤生效）、`TC-RBAC-03`（角色权限回填 + 原样写回后读回一致）、`TC-RBAC-04`（用户检索按 keyword 命中）、`TC-RBAC-05`（用户角色回填，改完恢复原状）。全量 `51 passed`。
- `docs/API.md` 与 `docs/openapi.json` 已重新生成，现在 rbac 有 8 个接口。

### 8.6 前端可以怎么接

- `/rbac/roles` 页：进页面先 `GET /rbac/permissions` 建勾选树，点某角色时 `GET /rbac/roles/{id}/permissions` 回填，提交 `POST` 全量。
- 「给用户配角色」：用 `GET /rbac/users?keyword=` 选人（不用再手填 user_id），`GET /rbac/users/{uid}/roles` 回填，提交前展示「当前角色 → 变更后角色」的差异。
- 改完权限或角色后，目标用户的旧 token 会立即失效（`perms_hash` 机制），界面提示「该用户需重新登录」即可。

### 8.7 顺手能解决的老问题

`GET /rbac/users` 是按账号/姓名检索用户的第一处实现。住宿分配选人、工单派单指定处理人这两处的手填 `user_id`，现在都能改成下拉搜索——如果你希望把它们一并改掉，说一声我加一条 `GET /users` 的通用版（现在这条挂在 `/rbac` 下，语义上更适合作为公共用户检索）。

