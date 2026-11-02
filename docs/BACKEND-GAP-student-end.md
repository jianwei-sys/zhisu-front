# 后端需求说明：学生端三处支持（2026-11-02）

学生端已按真实接口写完（报修、消息、账单、宿舍），其中三处需要后端配合。前两处是**功能不可用**，第三处是**权限会被种子脚本覆盖**。

---

## 一、P0：账单缺「本人」数据范围，学生永远查不到自己的账单

### 现象

学生账号有 `utility:read` 权限，调用：

```
GET /api/v1/utility/bills?size=100   ->  200  {"code":0,"data":[]}
```

返回空数组，**不报 403、也没有任何提示**，前端无法判断是「真的没账单」还是「被范围过滤掉了」。同一时刻管理端查同一个库能查到 `U202610000001`（141.50 元）。

### 原因

`app/services/utility.py::_util_scope_where`（约 26–47 行）：

```python
def _util_scope_where(stmt, room_id_col, scope: ScopeContext):
    if scope.scope == 5:
        return stmt
    if scope.scope != 4:
        return stmt.where(false())      # ← 本人(1)/本班(2)/本院(3) 直接恒假
    building_ids = scope.building_ids or [-1]
    ...
```

只有「楼栋范围(4)」和「全校(5)」有实现，其余一律 `where(false())`。

### 期望

给 `scope == 1` 补一个分支：按「本人当前在住宿舍」过滤。

```sql
-- 取本人在住房间
select room_id from dorm_assignment
where student_id = :user_id and status = 1 and is_deleted = false
```

命中后 `UtilBill.room_id in (...)`；`UtilPayment` 已经走 `exists(UtilBill...)` 分支，会跟着生效。

同时请确认 `GET /utility/bills/{id}`、`GET /utility/payments?bill_id=`（`_get_bill` / `list_payments` 都用同一个 scope 函数）在这条分支下也可用。

范围 2/3（本班/本院）如果暂时不做，建议保持现行为，但**在接口文档里写明「该范围返回空」**，避免又被当成 bug 查一遍。

### 验收

```powershell
# 学生 token
curl.exe "http://127.0.0.1:8000/api/v1/utility/bills?size=100" -H "Authorization: Bearer <student_token>"
# 期望：返回该学生所在房间（building_id=1, room_id=1）的账单 U202610000001
```

---

## 二、P0：房间号解析不到，学生宿舍只能显示 `#1 房间`

### 现象

| 接口 | 结果 |
|---|---|
| `GET /dorm/buildings` | 200，能拿到「1号楼」 |
| `GET /dorm/beds?room_id=1` | 200，**只返回自己那张床**（`bed_no: "1"`） |
| `GET /dorm/rooms?size=100` | 200，`[]` |
| `GET /dorm/rooms/1` | **403 无权访问该房间** |

### 原因

`app/services/dorm.py::list_rooms`（约 184–200 行）：

```python
if scope.scope == 4 and scope.building_ids:
    stmt = stmt.where(DormRoom.building_id.in_(scope.building_ids))
elif scope.scope < 5:
    return []          # ← 本人/本班/本院 直接返回空
```

`get_room`（约 203 行）又要求 `room.building_id in scope.building_ids`，而 `resolve_data_scope` 在 `scope == 1` 时返回的 `ScopeContext` 只有 `user_id`，没有 `building_ids`：

```python
return ScopeContext(scope=1, user_id=user.id)   # building_ids 为空
```

所以两个入口都拿不到房间。

### 期望（任选其一，推荐 A）

**A. 让 `GET /dorm/assignments/me` 直接带名称**（前端只需一次请求，最省事）

```json
{
  "id": 1, "student_id": 2, "building_id": 1, "room_id": 1, "bed_id": 1,
  "building_name": "1号楼",
  "room_no": "101",
  "bed_no": "1",
  "check_in_date": "2026-09-01", "status": 1, ...
}
```

**B. 放开 `get_room` / `list_rooms` 对本人范围**：`scope == 1` 时按「本人当前在住房间」放行（`list_rooms` 只返回那一间，`get_room` 允许该 room_id）。注意仍然只放行本人那间，不要返回整栋楼。

### 验收

```powershell
curl.exe "http://127.0.0.1:8000/api/v1/dorm/assignments/me" -H "Authorization: Bearer <student_token>"
# 期望：响应里能看到 room_no（方案 A），或
curl.exe "http://127.0.0.1:8000/api/v1/dorm/rooms/1" -H "Authorization: Bearer <student_token>"
# 期望：200（方案 B），且 GET /dorm/rooms 仍不返回别人的房间
```

---

## 三、P0：`seed_rbac.py` 的学生权限没跟上，重跑种子会全部打回

### 现状

`app/scripts/seed_rbac.py`：

```python
STUDENT_PERMISSIONS = {
    "student:read",
    "student:write",
    "kb:read",
}
```

学生端要用的接口权限码一个都不在里面，直接调用全部 403：

| 功能 | 接口 | 需要权限码 |
|---|---|---|
| 我要报修 | `GET /tickets`、`GET /tickets/{id}/flows` | `ticket:read` |
| 我要报修 | `POST /tickets` | `ticket:manage` |
| 消息中心·站内信 | `GET /notifications`、`/notifications/{id}/read` | `msg:read` |
| 消息中心·留言板 | `GET /threads`、`POST /threads/{id}/replies` | `msg:read` |
| 消息中心·发起留言 | `POST /threads` | `msg:send` |
| 我的账单 | `GET /utility/bills`、`/utility/payments` | `utility:read` |
| 我的宿舍 | `GET /dorm/buildings` | `dorm:building:read` |
| 我的宿舍（床位号） | `GET /dorm/beds` | `dorm:room:read` |

### 已在库里临时补过

为了让前端能联调，2026-11-02 通过接口把这个角色改成了：

```
POST /api/v1/rbac/roles/4/permissions
{"perm_ids": [1, 6, 8, 11, 13, 15, 16, 17, 24, 25]}
```

对应权限码：`ticket:manage(1)`、`dorm:building:read(6)`、`dorm:room:read(8)`、`ticket:read(11)`、`utility:read(13)`、`msg:read(15)`、`msg:send(16)`、`student:read(17)`、`student:write(24)`、`kb:read(25)`。

**这只是库里的数据，脚本没改。重跑一次 `python -m app.scripts.seed_rbac` 就会覆盖回 3 条，学生端立刻全 403。** 请把上面 7 条补进 `STUDENT_PERMISSIONS`。

### 顺带请确认权限语义

`ticket:manage` 在管理端意味着「审批 / 派单 / 完工 / 删除」。学生需要它只是为了**创建**报修（`POST /tickets` 用的是这个码），于是学生理论上也能审批自己或别人的工单。

建议二选一：

- **A（推荐）**：给创建单开一个 `ticket:create`，`POST /tickets` 改用这个码；学生只拿 `ticket:create`。
- **B**：保留现状，在 `create_ticket` 里校验「学生只能创建、不能流转」（按 `user_type` 或 role_code 判断）。

前端目前**没有给学生任何审批按钮**，只在状态为「待审」且本人提交时给「撤销报修」（走 `POST /tickets/{id}/cancel`）。但后端权限层面仍应收紧。

### 验收

```powershell
cd C:\Users\Administrator\Desktop\zhisu-client-core
.\venv\Scripts\python.exe -m app.scripts.seed_rbac
# 然后重新登录学生账号，permissions 里应包含 ticket:read / ticket:manage / msg:read /
# msg:send / utility:read / dorm:building:read / dorm:room:read
```

---

## 四、P1：两个可选的体验优化（不影响功能，缺了也能用）

1. **`GET /tickets` 增加 `status` 参数**
   现在只有 `page/size`，管理端和学生的「按状态筛选」都只能先拉 100 条再前端过滤，满页时不准。

2. **列表返回 `total`（或 `has_next`）**
   所有列表都返回纯数组，分页只能靠「返回条数是否等于 size」猜。工单、账单页的「共 N 条」目前只代表已加载集合。示意：

   ```json
   { "items": [...], "total": 128 }
   ```

   这条会影响所有前端分页代码，改动大，可以放到后面单独排期。

---

## 附：前端已完成的部分（不需要后端配合）

| 页面 | 状态 |
|---|---|
| 学生 · 我的档案 | ✅ `GET /students` 本人范围正常 |
| 学生 · 我的宿舍 | 🟨 楼栋名与床位号可显示，房间号待第二节修复 |
| 学生 · 我要报修 | ✅ 提交、列表、详情与流转时间线 |
| 学生 · 我的账单 | 🟨 页面完成，数据待第一节修复 |
| 学生 · 消息中心 | ✅ 站内信（未读/已读）+ 留言板（发起/回复/官方回复标记） |
| 学生 · AI 问答 | ✅ 复用管理端 |
