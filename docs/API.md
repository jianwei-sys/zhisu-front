# 智宿后端接口参考（自动生成）

> 由后端 `app.main:app` 的 OpenAPI 导出，共 77 条路径 / 128 个操作。
> 重新生成：`scripts/gen-api.py`（见文件头注释），**不要手改本文件**。

## ai

| 方法 | 路径 | 说明 | 权限码 | 请求体 | 响应 |
|---|---|---|---|---|---|
| POST | `/api/v1/ai/chat` | - | `kb:read` | ChatReq | - |
| POST | `/api/v1/ai/chat/sessions` | - | `kb:read` | - | - |
| GET | `/api/v1/ai/chat/sessions/{session_id}/history` | 查询指定会话的历史。 | `kb:read` | - | - |
| POST | `/api/v1/ai/chat/stream` | SSE 流式问答。事件类型： | `kb:read` | ChatReq | - |
| GET | `/api/v1/ai/health` | - | `登录即可（无额外权限码）` | - | - |
| POST | `/api/v1/ai/kb/reindex-all` | - | `kb:manage` | - | - |
| POST | `/api/v1/ai/kb/{doc_id}/embed` | - | `kb:manage` | - | - |

## auth

| 方法 | 路径 | 说明 | 权限码 | 请求体 | 响应 |
|---|---|---|---|---|---|
| POST | `/api/v1/auth/login` | - | `登录即可（无额外权限码）` | LoginReq | - |
| POST | `/api/v1/auth/logout` | - | `登录即可（无额外权限码）` | - | - |
| POST | `/api/v1/auth/logout-all` | - | `登录即可（无额外权限码）` | - | - |
| GET | `/api/v1/auth/me` | - | `登录即可（无额外权限码）` | - | - |
| POST | `/api/v1/auth/refresh` | - | `登录即可（无额外权限码）` | - | - |

## dorm

| 方法 | 路径 | 说明 | 权限码 | 请求体 | 响应 |
|---|---|---|---|---|---|
| GET | `/api/v1/dorm/assignments` | - | `dorm:assignment:manage` | - | DormAssignmentOut[] |
| POST | `/api/v1/dorm/assignments` | 办理入住：指定床位，占用并写入分配记录。 | `dorm:assignment:manage` | DormAssignmentCreate | DormAssignmentOut |
| GET | `/api/v1/dorm/assignments/me` | 当前用户的在住记录，学生端“我的宿舍”用。 | `登录即可（无额外权限码）` | - | DormAssignmentOut |
| POST | `/api/v1/dorm/assignments/{assignment_id}/checkout` | 办理退宿：记录置为已退宿并释放床位。 | `dorm:assignment:manage` | DormCheckoutReq | DormAssignmentOut |
| POST | `/api/v1/dorm/assignments/{assignment_id}/transfer` | 办理调宿：原记录归档为退宿，新记录 assign_type=2。 | `dorm:assignment:manage` | DormAssignmentTransfer | DormAssignmentOut |
| GET | `/api/v1/dorm/beds` | - | `dorm:room:read` | - | DormBedOut[] |
| GET | `/api/v1/dorm/buildings` | - | `dorm:building:read` | - | DormBuildingOut[] |
| POST | `/api/v1/dorm/buildings` | - | `dorm:building:write` | DormBuildingCreate | DormBuildingOut |
| GET | `/api/v1/dorm/buildings/{building_id}` | - | `dorm:building:read` | - | DormBuildingOut |
| PUT | `/api/v1/dorm/buildings/{building_id}` | - | `dorm:building:write` | DormBuildingUpdate | DormBuildingOut |
| GET | `/api/v1/dorm/rooms` | - | `dorm:room:read` | - | DormRoomOut[] |
| POST | `/api/v1/dorm/rooms` | - | `dorm:room:write` | DormRoomCreate | DormRoomOut |
| DELETE | `/api/v1/dorm/rooms/{room_id}` | - | `dorm:room:write` | - | - |
| GET | `/api/v1/dorm/rooms/{room_id}` | - | `dorm:room:read` | - | DormRoomOut |
| PUT | `/api/v1/dorm/rooms/{room_id}` | - | `dorm:room:write` | DormRoomUpdate | DormRoomOut |

## knowledge

| 方法 | 路径 | 说明 | 权限码 | 请求体 | 响应 |
|---|---|---|---|---|---|
| GET | `/api/v1/knowledge/categories` | - | `kb:read` | - | CategoryOut[] |
| POST | `/api/v1/knowledge/categories` | - | `kb:manage` | CategoryCreate | CategoryOut |
| DELETE | `/api/v1/knowledge/categories/{category_id}` | - | `kb:manage` | - | - |
| GET | `/api/v1/knowledge/categories/{category_id}` | - | `kb:read` | - | CategoryOut |
| PUT | `/api/v1/knowledge/categories/{category_id}` | - | `kb:manage` | CategoryUpdate | CategoryOut |
| DELETE | `/api/v1/knowledge/chunks/{chunk_id}` | - | `kb:manage` | - | - |
| GET | `/api/v1/knowledge/chunks/{chunk_id}` | - | `kb:read` | - | ChunkOut |
| PUT | `/api/v1/knowledge/chunks/{chunk_id}` | - | `kb:manage` | ChunkUpdate | ChunkOut |
| GET | `/api/v1/knowledge/documents` | - | `kb:read` | - | DocumentOut[] |
| POST | `/api/v1/knowledge/documents` | - | `kb:manage` | DocumentCreate | DocumentOut |
| DELETE | `/api/v1/knowledge/documents/{document_id}` | - | `kb:manage` | - | - |
| GET | `/api/v1/knowledge/documents/{document_id}` | - | `kb:read` | - | DocumentOut |
| PUT | `/api/v1/knowledge/documents/{document_id}` | - | `kb:manage` | DocumentUpdate | DocumentOut |
| GET | `/api/v1/knowledge/documents/{document_id}/chunks` | - | `kb:read` | - | ChunkOut[] |
| POST | `/api/v1/knowledge/documents/{document_id}/chunks` | - | `kb:manage` | ChunkCreate | ChunkOut |
| POST | `/api/v1/knowledge/documents/{document_id}/reindex` | - | `kb:manage` | - | DocumentOut |

## messages

| 方法 | 路径 | 说明 | 权限码 | 请求体 | 响应 |
|---|---|---|---|---|---|
| GET | `/api/v1/notices` | - | `msg:read` | - | NoticeOut[] |
| POST | `/api/v1/notices` | - | `msg:send` | NoticeCreate | NoticeOut |
| DELETE | `/api/v1/notices/{notice_id}` | - | `msg:send` | - | - |
| GET | `/api/v1/notices/{notice_id}` | - | `msg:read` | - | NoticeOut |
| PUT | `/api/v1/notices/{notice_id}` | - | `msg:send` | NoticeUpdate | NoticeOut |
| POST | `/api/v1/notices/{notice_id}/publish` | - | `msg:send` | - | NoticeOut |
| POST | `/api/v1/notices/{notice_id}/unpublish` | - | `msg:send` | - | NoticeOut |
| GET | `/api/v1/notifications` | - | `msg:read` | - | NotificationOut[] |
| POST | `/api/v1/notifications` | - | `msg:send` | NotificationCreate | NotificationOut |
| POST | `/api/v1/notifications/read-all` | - | `msg:read` | - | - |
| DELETE | `/api/v1/notifications/{notification_id}` | - | `msg:send` | - | - |
| GET | `/api/v1/notifications/{notification_id}` | - | `msg:read` | - | NotificationOut |
| POST | `/api/v1/notifications/{notification_id}/read` | - | `msg:read` | - | NotificationOut |
| GET | `/api/v1/threads` | - | `msg:read` | - | ThreadOut[] |
| POST | `/api/v1/threads` | - | `msg:send` | ThreadCreate | ThreadOut |
| DELETE | `/api/v1/threads/{thread_id}` | - | `msg:send` | - | - |
| GET | `/api/v1/threads/{thread_id}` | - | `msg:read` | - | ThreadDetailOut |
| POST | `/api/v1/threads/{thread_id}/close` | - | `msg:send` | - | ThreadOut |
| POST | `/api/v1/threads/{thread_id}/process` | - | `msg:send` | - | ThreadOut |
| GET | `/api/v1/threads/{thread_id}/replies` | - | `msg:read` | - | ReplyOut[] |
| POST | `/api/v1/threads/{thread_id}/replies` | - | `msg:send` | ReplyCreate | ReplyOut |
| POST | `/api/v1/threads/{thread_id}/resolve` | - | `msg:send` | - | ThreadOut |

## org

| 方法 | 路径 | 说明 | 权限码 | 请求体 | 响应 |
|---|---|---|---|---|---|
| GET | `/api/v1/classes` | - | `class:read` | - | ClassOut[] |
| POST | `/api/v1/classes` | - | `class:write` | ClassCreate | ClassOut |
| DELETE | `/api/v1/classes/{obj_id}` | - | `class:write` | - | - |
| GET | `/api/v1/classes/{obj_id}` | - | `class:read` | - | ClassOut |
| PUT | `/api/v1/classes/{obj_id}` | - | `class:write` | ClassUpdate | ClassOut |
| GET | `/api/v1/colleges` | - | `college:read` | - | CollegeOut[] |
| POST | `/api/v1/colleges` | - | `college:write` | CollegeCreate | CollegeOut |
| DELETE | `/api/v1/colleges/{obj_id}` | - | `college:write` | - | - |
| GET | `/api/v1/colleges/{obj_id}` | - | `college:read` | - | CollegeOut |
| PUT | `/api/v1/colleges/{obj_id}` | - | `college:write` | CollegeUpdate | CollegeOut |
| GET | `/api/v1/students` | - | `student:read` | - | StudentOut[] |
| POST | `/api/v1/students` | - | `student:write` | StudentCreate | StudentOut |
| DELETE | `/api/v1/students/{obj_id}` | - | `student:write` | - | - |
| GET | `/api/v1/students/{obj_id}` | - | `student:read` | - | StudentOut |
| PUT | `/api/v1/students/{obj_id}` | - | `student:write` | StudentUpdate | StudentOut |
| GET | `/api/v1/teachers` | - | `teacher:read` | - | TeacherOut[] |
| POST | `/api/v1/teachers` | - | `teacher:write` | TeacherCreate | TeacherOut |
| DELETE | `/api/v1/teachers/{obj_id}` | - | `teacher:write` | - | - |
| GET | `/api/v1/teachers/{obj_id}` | - | `teacher:read` | - | TeacherOut |
| PUT | `/api/v1/teachers/{obj_id}` | - | `teacher:write` | TeacherUpdate | TeacherOut |

## rbac

| 方法 | 路径 | 说明 | 权限码 | 请求体 | 响应 |
|---|---|---|---|---|---|
| GET | `/api/v1/rbac/me/permissions` | 查看当前登录用户的角色、权限与生效数据范围。 | `登录即可（无额外权限码）` | - | MyPermissionOut |
| GET | `/api/v1/rbac/permissions` | 权限目录：给角色配权限时用来渲染勾选树。 | `sys:perm:view` | - | PermissionOut[] |
| GET | `/api/v1/rbac/roles` | 列出未删除的系统角色。 | `sys:role:view` | - | RoleOut[] |
| GET | `/api/v1/rbac/roles/{role_id}/permissions` | 角色当前已绑的权限主键。写入是「先删后插」的覆盖语义，前端必须先读再改。 | `sys:role:view` | - | RolePermissionOut |
| POST | `/api/v1/rbac/roles/{role_id}/permissions` | 覆盖指定角色的权限绑定。 | `sys:role:manage` | AssignPermReq | - |
| GET | `/api/v1/rbac/users` | 用户检索：按账号或姓名模糊匹配，供「给用户配角色」选人。 | `sys:user:manage` | - | SysUserBrief[] |
| GET | `/api/v1/rbac/users/{user_id}/roles` | 用户当前已绑的角色主键。理由同上：给用户配角色是覆盖语义。 | `sys:user:manage` | - | UserRoleOut |
| POST | `/api/v1/rbac/users/{user_id}/roles` | 覆盖指定用户的角色绑定。 | `sys:user:manage` | AssignRoleReq | - |

## tickets

| 方法 | 路径 | 说明 | 权限码 | 请求体 | 响应 |
|---|---|---|---|---|---|
| GET | `/api/v1/tickets` | - | `ticket:read` | - | TicketOut[] |
| POST | `/api/v1/tickets` | - | `ticket:create` | TicketCreate | TicketOut |
| DELETE | `/api/v1/tickets/{ticket_id}` | - | `ticket:manage` | - | - |
| GET | `/api/v1/tickets/{ticket_id}` | - | `ticket:read` | - | TicketOut |
| PUT | `/api/v1/tickets/{ticket_id}` | - | `ticket:manage` | TicketUpdate | TicketOut |
| POST | `/api/v1/tickets/{ticket_id}/approve` | - | `ticket:approve` | TransitionIn | TicketOut |
| POST | `/api/v1/tickets/{ticket_id}/cancel` | - | `ticket:create` | TransitionIn | TicketOut |
| POST | `/api/v1/tickets/{ticket_id}/complete` | - | `ticket:manage` | TransitionIn | TicketOut |
| POST | `/api/v1/tickets/{ticket_id}/dispatch` | - | `ticket:manage` | TransitionIn | TicketOut |
| GET | `/api/v1/tickets/{ticket_id}/flows` | - | `ticket:read` | - | TicketFlowOut[] |
| POST | `/api/v1/tickets/{ticket_id}/reject` | - | `ticket:approve` | TransitionIn | TicketOut |

## utility

| 方法 | 路径 | 说明 | 权限码 | 请求体 | 响应 |
|---|---|---|---|---|---|
| GET | `/api/v1/utility/bills` | - | `utility:read` | - | BillOut[] |
| POST | `/api/v1/utility/bills/generate` | - | `utility:manage` | BillGenerate | BillOut |
| DELETE | `/api/v1/utility/bills/{bill_id}` | - | `utility:manage` | - | - |
| GET | `/api/v1/utility/bills/{bill_id}` | - | `utility:read` | - | BillOut |
| PUT | `/api/v1/utility/bills/{bill_id}` | - | `utility:manage` | BillUpdate | BillOut |
| GET | `/api/v1/utility/meters` | - | `utility:read` | - | MeterOut[] |
| POST | `/api/v1/utility/meters` | - | `utility:manage` | MeterCreate | MeterOut |
| DELETE | `/api/v1/utility/meters/{meter_id}` | - | `utility:manage` | - | - |
| GET | `/api/v1/utility/meters/{meter_id}` | - | `utility:read` | - | MeterOut |
| PUT | `/api/v1/utility/meters/{meter_id}` | - | `utility:manage` | MeterUpdate | MeterOut |
| GET | `/api/v1/utility/payments` | - | `utility:read` | - | PaymentOut[] |
| POST | `/api/v1/utility/payments` | - | `utility:manage` | PaymentCreate | PaymentOut |
| GET | `/api/v1/utility/payments/{payment_id}` | - | `utility:read` | - | PaymentOut |
| GET | `/api/v1/utility/prices` | - | `utility:read` | - | PriceOut[] |
| POST | `/api/v1/utility/prices` | - | `utility:manage` | PriceCreate | PriceOut |
| DELETE | `/api/v1/utility/prices/{price_id}` | - | `utility:manage` | - | - |
| GET | `/api/v1/utility/prices/{price_id}` | - | `utility:read` | - | PriceOut |
| PUT | `/api/v1/utility/prices/{price_id}` | - | `utility:manage` | PriceUpdate | PriceOut |
| GET | `/api/v1/utility/readings` | - | `utility:read` | - | ReadingOut[] |
| POST | `/api/v1/utility/readings` | - | `utility:manage` | ReadingCreate | ReadingOut |
| DELETE | `/api/v1/utility/readings/{reading_id}` | - | `utility:manage` | - | - |
| GET | `/api/v1/utility/readings/{reading_id}` | - | `utility:read` | - | ReadingOut |

## 其他

| 方法 | 路径 | 说明 | 权限码 | 请求体 | 响应 |
|---|---|---|---|---|---|
| GET | `/` | - | `登录即可（无额外权限码）` | - | - |
| GET | `/health` | 检查应用依赖，依赖不可用时返回 503。 | `登录即可（无额外权限码）` | - | - |
