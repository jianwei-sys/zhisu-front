# 回家继续开发：搬迁方案

日期：2026-11-03
场景：离职后在自己的电脑上继续做，用 AI 辅助开发。

---

## 一、要带走的东西

| 东西 | 现在在哪 | 怎么办 | 优先级 |
|---|---|---|---|
| 前端代码 | 个人 GitHub `jianwei-sys/zhisu-front` | 回家 `git clone` 即可，已同步 | 已有 |
| 后端代码 | 公司电脑 `Desktop\zhisu-client-core` | 拷到 U 盘或自己的私有仓库 | 必须 |
| 数据库数据 | 公司电脑的 MySQL | `mysqldump` 导出成 sql 文件 | 必须 |
| 项目笔记 | `zhisu-front\.workbuddy\` | 一起拷走（已 gitignore，不在仓库里） | 强烈建议 |
| 上传的附件 | 后端 `uploads\` 目录 | 目前是空的（还没有上传接口），可忽略 | 可忽略 |
| 向量库数据 | Qdrant 容器 | 不用迁，回家重建索引即可 | 不用 |

前端仓库里没有任何密钥，可以直接 clone。后端 `.env` 里可能有数据库密码和模型配置，拷贝时注意别传到公开仓库。

---

## 二、数据库怎么处理

### 2.1 三个方案的对比

| 方案 | 做法 | 优点 | 缺点 |
|---|---|---|---|
| A. 整库导出 sql | `mysqldump` 出 `.sql`，回家 import | 数据、表结构、账号密码 hash 全带过去，导入就能跑 | 文件里含密码 hash，不能传公开仓库 |
| B. 只要表结构 + 种子脚本 | 导出 schema，回家跑后端的 `seed_admin / seed_rbac / seed_dorm / seed_org / seed_kb` | 干净，可重复 | 演示数据要重造，学生端那些验证就没数据了 |
| C. 只要契约从零造 | 前端按 `docs/API.md` 造数据 | 最干净 | 工作量最大，且后端得先重写完 |

**推荐 A**。数据量很小（一个楼栋、一间房、一张账单、两份知识库文档），导出文件不会超过几百 KB，一次带走最省事。回家导入后，`it_admin / Passw0rd!9` 直接能登录，账号密码是哈希，不依赖明文。

### 2.2 导出步骤

先在**公司电脑**上确认库名，看后端 `.env` 里的 `DATABASE_URL`，或者：

```powershell
mysql -u root -p -e "show databases;"
```

然后导出（把 `zhisu` 换成实际库名）：

```powershell
cd C:\Users\Administrator\Desktop
mysqldump -u root -p --single-transaction --routines --triggers --default-character-set=utf8mb4 zhisu > zhisu-20261103.sql
```

参数说明：

- `--single-transaction` 保证导出期间不锁表，导出的是一个一致快照
- `--routines --triggers` 把存储过程和触发器带上，虽然现在没用到，带上不吃亏
- `--default-character-set=utf8mb4` 防止中文变问号

导完检查一眼大小和内容：

```powershell
(Get-Item .\zhisu-20261103.sql).Length / 1KB
Select-String -Path .\zhisu-20261103.sql -Pattern "CREATE TABLE" | Measure-Object
```

### 2.3 回家恢复步骤

```powershell
# 1. 建库（字符集必须是 utf8mb4，否则中文会乱）
mysql -u root -p -e "CREATE DATABASE zhisu DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;"

# 2. 导入
mysql -u root -p zhisu < zhisu-20261103.sql

# 3. 确认数据在
mysql -u root -p zhisu -e "select count(*) from sys_user; select count(*) from dorm_building;"
```

期望看到 `sys_user` 至少 2 条（it_admin、it_tester），`dorm_building` 1 条。

### 2.4 关于向量库

知识库的切片在 MySQL 里，向量在 Qdrant 里。**Qdrant 不用迁移**，回家后：

1. 起 Qdrant 和 Ollama（后端 `docker\docker-compose.yml` 里有定义）
2. 拉两个模型：`docker exec -it <ollama容器> ollama pull nomic-embed-text`，另一个是生成模型
3. 前端进「知识库 → 文档」，点「重建全部索引」

重建索引会把切片重新 embed 并写进 Qdrant，几分钟就能恢复。切片的 `vector_id` 会变，但业务上无影响。

### 2.5 如果后端不方便给整库

退一步用方案 B：让后端给你 `schema.sql`（只有 CREATE TABLE，没有数据），回家建库后跑他们的五个种子脚本（`app/scripts/` 下有 `seed_admin`、`seed_rbac`、`seed_dorm`、`seed_org`、`seed_kb`）。

这样至少账号和权限目录是齐的，但演示数据（在住记录、抄表、账单、留言）要重造。前端要验学生端和账务页时会缺数据。

---

## 三、回家第一天的环境检查清单

| 项 | 要求 | 验证方式 |
|---|---|---|
| Node | 18 以上（我这边用的是 22） | `node -v` |
| Python | 3.13（后端 venv 用的这个版本） | `python --version` |
| MySQL | 8.x，字符集 utf8mb4 | `mysql --version` |
| Redis | 6 以上，默认 6379 | `redis-cli ping` 返回 PONG |
| Docker | 用来跑 Qdrant 和 Ollama | `docker ps` |
| 端口 | 8000、5173、3306、6379、6333、11434 不被占用 | `netstat -ano \| findstr :8000` |

顺序建议：先起 MySQL 和 Redis → 导入数据库 → 起后端 → 起 Qdrant 和 Ollama → 起前端。后端在 Qdrant 没起来时也能跑，只是知识库和 AI 问答不可用。

---

## 四、让 AI 接手：开场怎么说

回家第一次打开 AI 对话，把下面这段贴进去，它能少问很多废话：

```
这是一个宿舍管理系统，前后端分离。

前端：C:\...\zhisu-front，React 19 + TS + Vite + antd 5 + TanStack Query，已在
github.com/jianwei-sys/zhisu-front。后端：C:\...\zhisu-client-core，FastAPI。

接手前请按顺序读：
1. docs/HANDOVER.md（总览与坑位）
2. docs/SUMMARY-FRONTEND.md（现状与问题）
3. docs/HANDOVER-FE-BE.md（前后端约定与未对齐清单）
4. docs/FRONTEND-SPEC.md 第 0 节和第 12 节（铁律与已知坑）

规矩：
- 只改前端，后端缺能力就记进 docs/FRONTEND-SPEC.md 第 12 节，不要造 mock 冒充完成
- 不猜 ID、不伪造数据、接口拿不到就显示空态
- 每改一个业务，同步更新 docs/DEV-PLAN.md（进度表 + 变更日志）
- 我本机开着后端（8000）和数据库，你不要自己启后端或前端 dev server，会端口冲突
- 给我的命令用 PowerShell 语法
- 改完跑 npm run build 验证，然后告诉我按哪几步人工验收

现在先通读上面四份文档，然后告诉我：当前最该做的三件事，以及你判断的依据。
```

最后那句很关键：让它先读再答，避免上来就改代码。

---

## 五、回家后建议先做的三件事

1. **把环境跑起来并录一次屏**。跑通的步骤、踩的坑记进 `docs/HANDOVER.md` 第 3 节，避免下次又摸一遍。
2. **确认后端代码能起**。如果后端拿不全，先按 `docs/API.md` 把契约对一遍，缺的接口列出来，再决定是补后端还是先只做前端能做的（导出、失败态、types 生成）。
3. **补 ESLint 和第一个单测**。`http.ts`、`paging.ts`、`roleHome.ts` 这三个文件逻辑最密、最值得先有测试，也最不容易被后续改动碰坏。

---

## 六、风险提示

1. **代码归属**。前端在你个人 GitHub，后端在公司目录。离职前最好书面确认一句归属，避免之后扯不清。
2. **数据库文件带密码**。`mysqldump` 出来的 sql 里有 `sys_user` 的密码 hash，别放公开仓库。真要放 Git，先删掉 `sys_user` 的 INSERT 语句，回家用种子脚本重建账号。
3. **演示数据可能对不上代码**。库里现在这批数据是按当时的接口造的，如果后端后续改了表结构，导入后可能有字段缺失。导入后第一时间跑一遍首页概览，数字出得来就说明基本对齐。
