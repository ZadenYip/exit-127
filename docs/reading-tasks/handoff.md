# 阅读任务接手指南

[返回阅读任务模块总览](../reading-tasks.md)

更新日期：2026-12-13

## 本轮交接

2026-12-13，复习分支 `feature/learning-review` 从 `feature/reading-tasks` 的 `726edec` 切出，已推送至 `origin`，开发交接提交为 `d9b5d8b`。

[PR #4](https://github.com/ZadenYip/exit-127/pull/4) 已将 `feature/learning-review`（`bbf5d55`）合并至 **`feature/reading-tasks`**，合并提交为 `d56e3ea`。后续从该集成分支接手。合并时 GitHub 未列出 CI 检查，数据库与浏览器验收仍待完成，`main` 保持不变。

当前继续低内存开发，暂不启动 Docker、数据库、前后端服务或完整构建。到达独立提交节点时提醒用户。

| 提交 | 功能 | 代码入口 |
| --- | --- | --- |
| `d6f7e8c` | 学生学习概览、东八区统计边界 | `server/src/v1/study/router.py`、`web/src/pages/study/StudyPage.tsx` |
| `695c8d7` | 普通与提前取卡、翻面、四档评分、日志 | `server/src/v1/study/schedule.py`、`web/src/pages/study/ReviewSession.tsx`、`docker/pg/init-scripts/002_review.sql` |
| `695c8d7` | 英文原形回退、双语释义及例句 | `server/src/v1/reading_tasks/learning.py`、`web/src/pages/reading-tasks/DictionaryText.tsx` |

### 实现与验证

- 查词沿用 EnLangMemo 的查询顺序。先精确查原拼写，未命中才用 Python `simplemma==2.0.0` 查英文原形。后端无需 Node.js。歧义词结果可能与 Wink 不同。英音取 `phonetic_bre`，美音取 `phonetic_ame`。复习直接按卡片的释义 ID 读取例句。
- 普通取卡先取到期卡，再取新卡。提前取卡会重新检查普通队列。评分使用 `fsrs==6.3.4`，更新卡片并在同一事务追加日志。评分不保证幂等，响应丢失时不要自动重发。见[接口约定](api.md#个人学习与复习接口)。
- 查词、概览及复习共 27 个离线用例通过。前端单线程 Oxlint 和 TypeScript 检查未报告错误。数据库调用使用模拟对象，尚未验证实际 SQL、并发事务、完整构建和浏览器交互。

在 `server` 目录使用已安装锁定依赖的虚拟环境复跑离线测试。保留 `--noconftest`，避免加载项目的容器测试配置。

```powershell
.\.venv\Scripts\python.exe -B -m pytest -q --noconftest -p no:cacheprovider tests/v1/reading_tasks/test_learning.py tests/v1/study
```

### 下次从这里继续

1. 低内存阶段先补普通队列为空、提前取卡时出现新卡、评分提交失败等测试用例。完整词库尚未导入。
2. 恢复联调后保留旧卷，在独立新库按顺序应用 `000_schema.sql`、`001_learning.sql`、`002_review.sql`。已有卷不会自动执行新增脚本。
3. 用多义词走通选词、建卡、学习概览、翻面、评分和再次取卡。验证同一释义只建一张卡、跨学生隔离、评分失败整笔回滚、成功仅追加一条日志。核对东八区零点边界及提前取卡被普通卡阻止的场景。

## 阅读模块历史交接

此前六个阅读分支已推送至 `origin`，各分支沿同一条提交历史依次推进，无需逐个合并。

| 远端分支（省略 origin/） | 阶段提交 | 该阶段新增内容 |
| --- | --- | --- |
| `feature/reading-draft-transactions` | `3a5d92a` | 草稿与发布事务 |
| `feature/reading-task-api` | `f7ed3f7` | 会话、任务与教师统计接口 |
| `feature/reading-timing` | `2f0abcf` | 阅读计时与窗口接管 |
| `feature/reading-teacher-web` | `988b7a9` | 教师和学生页面在同一提交中，尚无查词建卡 |
| `feature/reading-dictionary` | `740398e` | 词典、查词与学习卡片 |
| `feature/reading-tasks` | `b8722f7` 及后续交接提交 | 完整阅读模块、接口说明和交接记录 |

### 代码入口

| 提交 | 代码入口 | 实现范围 |
| --- | --- | --- |
| `2f0abcf` | `server/src/v1/reading_tasks/timing.py` | 进入、心跳、窗口接管、时长写入 |
| `988b7a9` | `web/src/pages/reading-tasks/ReaderPage.tsx`、`web/src/App.tsx` | 师生路由、教师任务管理、学生阅读和计时 |
| `740398e` | `server/src/v1/reading_tasks/learning.py`、`web/src/pages/reading-tasks/DictionaryText.tsx`、`docker/pg/init-scripts/001_learning.sql` | 查词、按释义建卡、首次来源和任务统计 |

### 验证范围

- 查词与建卡的 8 个纯函数及模拟用例通过，覆盖词形顺序、释义分组、未命中计数、故障不计数和来源文章。直接调用了测试函数，未运行完整 pytest。查词相关前端文件单线程 Oxlint 通过。
- 计时模块已检查 Python 语法，`test_timing.py` 尚未运行。班级首页和详情页此前各有一条 React effect 警告。早期教师版构建结果和 73 项后端测试结果仅适用于当时版本。
- 当前未执行新增 SQL、完整构建或浏览器联调。完整词库尚未收到，词形回退只覆盖常见规则和部分不规则词。空词库下的未命中无法验证查词成功路径。

### 恢复联调后

1. 保留开发卷。已有 PostgreSQL 卷不会自动重跑初始化脚本，需先核对实际表结构。独立新库按 `000_schema.sql`、`001_learning.sql` 顺序初始化，并准备多词性、多释义样例。
2. 按[验收清单](acceptance.md)验证双窗口接管、过期与恢复、原词和原形优先级、超时重试。让同一学生从两个任务并发加入同一释义，核对仅一张卡、一个首次来源、仅来源任务新增计数加一。
3. Windows 事件循环问题暂未复现验证。本机 Uvicorn 源码显示启用重载或多 worker 时使用 Selector，普通 Windows 单进程可能使用 Proactor。先记录实际启动方式，再判断是否需要修改配置。本轮未改配置。

## 早期教师端交接

- 数据库与草稿事务已提交到 `feature/reading-draft-transactions`（`3a5d92a`）。更新了 PostgreSQL 初始化 SQL，草稿和已发布任务共用任务、文章表；部分唯一索引限制每班一份草稿。任务仓储与现有 `ClassRepo` 共用请求级 `AsyncSession`，所有任务写入先在事务内锁定所属有效班级。
- 后端接口已提交到 `feature/reading-task-api`（`f7ed3f7`）。已接入会话恢复与退出、教师草稿和发布、已发布任务部分更新、师生任务列表和详情、教师统计及依赖故障响应。两个提交按上述顺序相承。
- 当前在 `feature/reading-teacher-web`，从后端接口提交切出。教师前端已实现并通过生产构建。保留用户准备的 `web/public/reading-demo.html`。
- 新增[代码结构文档](code-structure.md)，规划服务端、前端、数据库和测试目录。Python 业务接口默认按 Controller、Service、Repo 分层，简单或特殊场景按实际需要处理，避免增加纯转发层。
- 教师首期包含登录、班级列表与创建、任务列表、草稿编辑与发布、已发布任务编辑，以及教师统计接口和页面。学生侧首期交付任务列表与详情 API，学生页面、计时和查词建卡留待后续阶段。
- 草稿有待保存、保存中或保存失败的改动时，站内离开可以取消，刷新或关闭时使用浏览器原生提示。重新打开恢复服务端最近成功保存的内容。已发布任务编辑页只提交实际改动。空 `PATCH {}` 的实现默认值是通过权限与发布状态检查后返回当前任务，保留原更新时间。
- 已启动 Docker Desktop 并使用现有 Testcontainers fixture 在独立 PostgreSQL 及 Redis 上运行后端完整测试，结果为 **73 passed**。其中三项事务测试分别验证同班并发开稿只生成一份任务和一篇文章、先保存时发布使用最新内容、先发布时迟到的草稿保存整笔拒绝。已有开发数据库卷得到保留。
- 教师前端生产构建已通过，lint 无错误但有 5 条 React hooks/Fast Refresh 警告。浏览器验收和 Compose 演示仍待完成。完整后端测试通过并不等同于逐条走完 [验收清单](acceptance.md)。

## 早期演示计划

1. 在独立分支接续 Compose 演示。Vite 代理 `/v1`、`/healthz` 到 FastAPI，Compose `app` profile 用 Nginx 托管静态资源并同源代理，配置子路由刷新回退。已有 PostgreSQL 卷可能仍是旧表结构，验收使用独立项目名和新卷，避免重置开发数据；启动时还需核对默认端口及固定 Redis 容器名是否冲突。
2. 在 Docker Desktop 可用后按[验收清单](acceptance.md)做浏览器验收。至少走通「登录 → 选班 → 开草稿 → 发布 → 查看统计」，再检查会话刷新与退出、自动保存失败重试、已发布部分更新、分页和 Compose 子路由直接访问。记录通过和待验证项目。

## 2026-12-11 下线交接

- 当前分支为 `feature/reading-teacher-web`。教师端 React 页面已实现，按 `pages/auth`、`pages/classes`、`pages/reading-tasks` 拆分，通用组件位于 `components/common`，任务编辑器组件位于 `components/reading-tasks`。API 使用 Axios，Vite 已配置将 `/v1`、`/healthz` 代理到 `http://localhost:8000`。Anthropic 的 `DESIGN.md` 与 CSS tokens 已接入。
- 前端生产构建通过，pnpm frozen/offline 锁文件检查通过。Oxlint 无错误，有 5 条 React hooks/Fast Refresh 警告。浏览器完整流程与 Compose 演示尚未验收。
- 本地教师验收账号已创建并通过注册、登录及 `GET /v1/auth/me` 验证，教师用户 ID 为 `10022`，登录 ID 为 `teachdemo1210`。密码已在创建账号的对话中提供，未写入仓库文档。
- 教师演示账号已通过本地 `POST /v1/auth/register` 注册并通过 `POST /v1/auth/login` 验证。用户 ID 为 `10000`，登录 ID 为 `teacher_demo2`，密码为 `DemoRead#1211`。
- 最新本地数据库问题：教师请求创建班级时，`POST /v1/classes` 返回 500，PostgreSQL 报 `psycopg.errors.UndefinedTable: relation "classes" does not exist`。用户浏览器也报告 `GET /v1/classes` 返回 500。API 与 PostgreSQL 可以连接，但当前数据库缺少班级表。
- `docker/pg/init-scripts/000_schema.sql` 已包含 `CREATE TABLE IF NOT EXISTS classes`。Compose 将其挂载到 PostgreSQL 的 `/docker-entrypoint-initdb.d`，但初始化脚本只在数据目录首次创建时运行。现有 `pg_data` 卷不会因文件更新而自动补表。先确认 FastAPI 实际连接的数据库与卷，再对该数据库安全地应用缺失 schema 或补充迁移。不要直接删除或重建现有数据库卷，以免丢失已有数据。
- Docker Engine 当时不可连接，因此 Compose 尚未启动或验证。Vite 曾在本地 5174 端口成功提供页面并通过代理完成登录与会话查询；若服务已停止，重新启动 Vite 后从登录页验收。

### 恢复后的优先顺序

1. 核对服务端实际 PostgreSQL 连接目标、当前数据库和 `pg_data` 卷状态，确认缺表数据库是哪一个。
2. 在保留现有卷和数据的前提下，为当前数据库应用缺失的初始化结构或明确的迁移，再验证 `GET /v1/classes` 与创建班级。
3. 启动 Docker Engine 后完成 Compose 演示和浏览器端「登录 → 创建/选择班级 → 开草稿 → 发布 → 查看统计」验收，并补记结果。
4. 继续查看[验收清单](acceptance.md)，记录尚未覆盖的会话恢复、自动保存失败重试、已发布任务部分更新和分页场景。

## 当前进度

- 阅读任务、教师统计、学生计时、查词建卡、个人学习概览和复习均已实现，待联调。
- 教师前后端首期范围已确认，包含登录、班级列表与创建、任务列表、草稿编辑与发布、已发布任务编辑，以及教师统计。教师写操作返回完整八字段对象，教师编辑页与学生阅读页用 `view=FULL` 取正文。任务列表和统计名单每页 10 条，越界返回 `200` 空页并保留请求页码。教师按班级与任务分别处理不可访问错误，学生详情和正文统一用任务错误。[草稿接口](api.md#草稿接口) · [查询与管理权限](api.md#查询与管理权限) · [验收清单](acceptance.md#教师草稿发布与编辑)
- 个人学习与复习的主要取舍已确认。例句默认显示前三条，可展开查看剩余例句。卡片保存目标词和释义 ID，例句、词性和释义文本通过词典读取。
- 学习卡片保存 FSRS 调度状态，复习日志仅在评分成功时追加。概览、取卡和评分使用独立接口。取卡不创建 `reviewId`，评分请求携带 `cardId`、`rating` 和客户端提交的 `durationMs`。每个有效评分请求都作为一次评分处理，不提供幂等重试或并发评分保证。
- 复习队列和评分状态通过 PostgreSQL 处理，不使用 Redis。登录仍沿用当前 Redis 会话，阅读计时仍使用现有 Redis 状态。
- 提前复习覆盖东八区（UTC+08:00）当天稍后到期的学习或重学卡。`earlyCount` 使用 `queue = 1` 且 `T < due < D`，其中 `D` 为东八区次日零点。`dueCount` 使用 `queue IN (1, 2)` 且 `due <= T`，`newCount` 使用 `queue = 0`。到期卡按 `due`、`id` 升序，新卡按 `created_at`、`id` 升序。概览包含用户确认保留的 `totalCount`。
- 已收到用户提供的词典四表 schema 和 RN 样例，词条、词性、释义、例句及译文的字段关联已明确。用户已确认词性、释义和例句按各自 ID 升序展示。
- PostgreSQL 词典官方 ID 和 Epoch 毫秒时间采用 `BIGINT`，词典内部外键采用 `ON DELETE RESTRICT`，已确认。`1786108008142` 为毫秒时间戳。版本号使用 `INTEGER`、文本使用 `TEXT` 的适配方案见表设计。[词典 PostgreSQL 适配](data-model.md#postgresql-适配)
- 复习取卡返回独立的 `card.content`，由前端固定模板组织正反面。卡片参考 EnLangMemo 字段映射和预置模板，去掉 Audio，使用 `word`、`phonetic.bre`、`phonetic.ame`、`partOfSpeech`、`sourceDefinition`、`targetDefinition` 和 `contexts`。可空文本固定字段并以 `null` 表达，无例句时 `contexts: []`。[复习卡片内容](review.md#复习卡片内容)
- 公开标量 ID 使用 JSON 数字，资源名 `name` 保持路径字符串。实现前核对词典最大 ID 是否在前端数值安全范围内。
- 前端采用 React + TypeScript，开发使用 Vite，Compose 演示使用 Nginx 同源代理。端口、健康检查和 Cookie 配置见[前端运行与演示部署](#前端运行与演示部署)。
- 草稿编辑采用防抖自动保存和手动发布。保存请求按顺序处理，发布等待在途保存并提交最新内容。保存失败保留当前输入并允许重试。已发布任务编辑使用部分更新接口。
- 教师页面增加 `GET /v1/auth/me` 恢复当前用户与角色状态，`POST /v1/auth/logout` 撤销 Redis 会话并清除 Cookie。首期提供登录，不提供注册页面，教师账户通过现有认证 API 建立。
- 词典完整数据导入暂缓。收到数据后先编写导入脚本，验证后再整理为 seed SQL。

## 后续顺序

1. 按[本轮交接](#本轮交接)补测试并准备联调。
2. 收到完整词典数据后编写独立导入脚本，按已提供映射和 RN 样例校验 ID、拼写、必填字段、关联完整性与排序。验证通过后再生成或整理为 seed SQL。
3. 对照[复习设计](review.md)验收取卡顺序、评分调度与日志一致性。

## 前端运行与演示部署

- 本地前端采用 Vite 开发服务器，页面地址为 `http://localhost:5173`。Vite 将 `/v1` 和 `/healthz` 代理到 FastAPI 的 `http://localhost:8000`，浏览器请求继续使用相对路径和同源 Cookie。
- FastAPI 在宿主机运行，PostgreSQL 与 Redis 由现有 `docker/compose.yml` 启动。宿主机服务端使用 `localhost` 连接容器发布的数据库端口。Adminer 保持为数据库管理入口。
- Compose 演示由 `app` profile 启动 API 和 Web。Web 镜像分阶段构建 React 静态资源，再由 Nginx 提供页面并将 `/v1`、`/healthz` 转发给 API。Web 发布到宿主机 `8081` 端口，浏览器访问 `http://localhost:8081`。现有 Adminer 保持使用 `8080`。数据库与 Redis 使用 Compose 服务名供 API 容器连接。
- API 和 Web 加入现有 Compose 文件的 `app` profile，默认启动仍用于本地开发依赖。完整演示从仓库根目录执行 `docker compose -f docker/compose.yml --profile app up --build`。实现时为 API 增加容器健康检查，并让 Web 等待 API 健康后启动。
- 登录 Cookie 使用 `Secure`、`SameSite=Strict` 和 `__Host-` 前缀。浏览器对 `localhost` 的本地开发和演示访问支持 Secure Cookie。其他主机名部署由外部 HTTPS 反向代理终止 TLS，并将请求转发给 Compose Web 服务。
- `web` 和 API 容器构建文件、Nginx 配置、Vite 代理以及 Compose profile 属于实施阶段工作。实施时沿用上述入口路径，并验证登录、刷新、退出和 API 错误响应。

## 已确认的业务约定

| 功能 | 约定 |
| --- | --- |
| 发布与修改 | 每班最多一份草稿。发布沿用任务 ID。修改已发布任务时，只更新请求中出现的字段。同一字段以最后一次成功保存为准。 |
| 阅读与计时 | 师生共用班级任务列表。打开详情只展示要求，学生收到 `:enter` 的 `204` 后才读取正文和启动计时。计时按 `windowId` 管理窗口接管。 |
| 查词与建卡 | 先查询选中拼写，再尝试原形。点击释义的「加入学习」才提交 `defId`。学生和释义全局唯一一张卡，首次建卡才增加任务新增释义数，并保存首次来源。 |
| 词典关联与顺序 | `sense_id` 关联 `definitions.def_id`，词性经 `word_pos_id` 关联，例句经 `examples.def_id` 关联。词性、释义和例句分别按 `pose_id`、`def_id`、`exp_id` 升序展示。 |
| 词典 PostgreSQL 适配 | 官方 ID 与 Epoch 毫秒时间使用 `BIGINT`，词典内部外键采用 `ON DELETE RESTRICT`。 |
| 卡片归属 | 卡片属于学生个人。退班或来源班级删除后，学生仍可学习和复习自己的卡片，权限按登录学生与卡片归属校验。 |
| 卡片内容与渲染 | 复习取卡返回独立的 `card.content`，前端通过固定模板组织正反面。采用 `word`、英美音标、词性、释义和有序例句字段，可空文本返回 `null`，不包含 Audio。 |
| 复习评分请求 | 评分请求携带 `cardId`、`rating` 和客户端 `durationMs`。评分日志仅追加，每个有效请求均作为一次新评分处理。 |
| 复习基础设施 | 复习数据和队列使用 PostgreSQL，登录会话与阅读计时沿用现有 Redis。复习流程不使用 Redis，也不提供并发或幂等处理。 |
| 前端栈与运行 | 新建 React + TypeScript 学习页。本地用 Vite 代理 `/v1` 和 `/healthz`，Compose `app` profile 用 Nginx 提供静态页并代理同一路径。浏览器入口分别为 `localhost:5173` 和 `localhost:8081`，Adminer 保持在 `localhost:8080`。 |
| 例句展示 | 通过 `sense_id` 实时读取词典内容。默认展示前三条例句，「查看更多例句」展开剩余内容。卡片保存目标词，不保存例句快照或选择状态。缺少例句时展示目标词。 |
| FSRS 状态 | 调度状态保存在卡片记录。字段及状态值见[表设计](data-model.md#learning_cards)。每日新卡不设上限。 |
| 复习队列 | 普通取卡先到期卡后新卡。学习或重学卡可在本轮再次出现。到期卡和新卡都做完后，可提前复习东八区当天稍后到期的学习或重学卡，最早到期优先。当天范围截至次日零点之前。 |
| 学习页刷新 | 直接复用 `POST /v1/study:draw` 重新取卡。耗时从前端本次展示开始计算，未评分且仍符合条件的原卡片可以再次出现。 |
| 复习评分 | 四档评分映射 `Again`、`Hard`、`Good`、`Easy`。日志采用 EnLangMemo 的评分后状态字段，耗时由客户端提交。卡片调度更新和日志写入在同一事务完成，日志 ID 由数据库生成。 |
| 复习接口 | `GET /v1/study/overview` 查询数量，`POST /v1/study:draw` 取卡，`POST /v1/study:review` 评分。取卡只返回卡片，空队列返回 `200` 和 `card: null`。每个合法评分请求都作为一次新评分处理，不提供幂等或并发评分保证。 |
| 教师登录与会话 | 页面使用现有登录接口，`GET /v1/auth/me` 返回当前用户数字 `id` 与 `role`，`POST /v1/auth/logout` 撤销当前 Redis 会话并清除登录 Cookie。 |
| 教师自动保存 | 草稿编辑防抖后整份保存，单次只运行一个保存请求。发布前完成在途保存并写入最新输入，失败则保留输入并阻止发布，供老师重试。已发布任务的编辑使用 `PATCH` 部分更新。 |

## 实现前需核对

- 读取适用的 `AGENTS.md`，核实仓库状态和实际 PostgreSQL 数据库结构。
- `docker/pg/init-scripts/000_schema.sql` 已更新为草稿与发布共用结构。在独立测试库验收通过。初始化 SQL 只会在新 PostgreSQL 数据目录执行，现有开发数据卷保留。
- 词典源 schema 和 RN 样例已提供，字段关联、排序、官方 ID 与毫秒时间的 `BIGINT` 类型及内部外键删除策略已确认。卡片内容字段采用当前文档约定，完整数据导入时检查唯一性、关联完整性和公开数值 ID 精度。
- `web` 目录已有用户准备的 Vite 模板。继续新增首期页面和 Vite 本地代理，演示阶段补齐 API 与 Web 容器构建及 Nginx 配置。
- 认证 API 已提供 `GET /v1/auth/me` 和 `POST /v1/auth/logout`，前端用这两个接口恢复角色和退出。
- 个人学习接口错误响应、字段校验和空队列响应见[复习接口约定](api.md#个人学习与复习接口)。实施时为 `503 SERVICE_UNAVAILABLE` 覆盖认证、Redis 和数据库依赖故障。
- 异常处理器已映射 Redis 连接与超时以及 PostgreSQL 连接故障。仍应核查验收清单中的依赖故障场景。
- `server/src/infra/pg/pg.py` 的 `pool_timeout` 与 `connect_timeout` 均为 5 秒。这是连接超时配置，不代表业务操作有整体执行时限。

## 代码入口

| 入口 | 用途 |
| --- | --- |
| [代码结构](code-structure.md) | Python Controller、Service、Repo 分层约定，以及首期服务端、前端和测试目录 |
| [班级模块](../../server/src/v1/classes/)与[班级 API](../../server/src/v1/classes/classes-api.md) | 现有模型、仓储、服务、路由、权限和错误响应约定 |
| [登录模块](../../server/src/v1/auth/) | 登录 Cookie 与会话身份，沿用现有认证方式 |
| [PostgreSQL 初始化脚本](../../docker/pg/init-scripts/000_schema.sql) | 当前数据库结构和类型约定 |
| [Redis 客户端](../../server/src/infra/redis.py)与[数据库会话](../../server/src/infra/pg/pg.py) | Redis 客户端和异步数据库会话 |
| [异常处理器](../../server/src/error/handlers.py) | 现有异常映射及新接口错误处理入口 |

## 已废弃提案

- 旧的「不做草稿、创建即发布」方案已废弃。
- 旧发布 Redis 去重提案中的 `idempotencyKey`、60 秒 TTL、`409 PUBLISH_IN_PROGRESS`、10 秒执行上限和故障重试规则，不属于当前发布契约。
- 草稿直接使用任务和文章记录，不增加草稿表、保存版本号、发布去重表或正文历史版本表。
- 多窗口编辑不增加内容合并、备份或专门的故障恢复流程。阅读计时使用的 `windowId` 和 Redis 规则继续有效。


## 2026-12-12 班级首页消费端调整交接

- 按用户提供的长江雨课堂截图调整教师班级入口，首页采用左侧窄导航、顶部轻栏、搜索和响应式彩色班级卡片网格。主操作只有创建班级。
- 创建班级使用原生 dialog 弹窗，保留班级名称和可选说明字段，调用现有 `POST /v1/classes`。班级卡片直接进入既有班级详情和阅读任务流程，没有增加课程实体或课程创建流程。
- 更新了 web/src/App.tsx、web/src/pages/classes/HomePage.tsx、web/src/pages/classes/ClassPage.tsx 和 web/src/App.css。使用现有 Anthropic DESIGN.md 与 web/src/design-tokens.css 变量，窄屏下卡片折叠为单列或双列。
- `pnpm run build` 已通过。`pnpm run lint` 无错误，有 5 条 React hooks / Fast Refresh 警告，其中首页首次加载 effect 有一条。
- 2026-12-12 检查时，Vite 开发入口、`/src/App.tsx` 和 `/src/pages/classes/HomePage.tsx` 均返回 `200`。
- FastAPI 启动被 Windows 默认 `ProactorEventLoop` 阻塞，psycopg 报 `Psycopg cannot use the 'ProactorEventLoop' to run in async mode`，因此本轮没有继续调用登录、班级列表和创建班级 API，也没有完成交互式浏览器验收。后续需先解决 Windows 下的事件循环配置，再检查登录、班级列表、搜索、创建班级和班级详情流程。
- 启动检查产生的 `server/api-run*.log` 与 `web/vite-preview*.log` 已清理。继续前如本地服务已停止，按前文启动 FastAPI 与 Vite。完成浏览器检查后，把实际结果补到本节。

## 2026-12-13 模型切换交接

以下为学生阅读功能提交前的历史记录。最新进度和验证范围见[本轮交接](#本轮交接)。

- 本轮前端目标来自用户提供的长江雨课堂截图。已把班级入口调整为左侧班级导航、顶部轻栏、搜索栏和响应式彩色班级卡片，创建动作明确为「创建班级」。创建使用原生 `<dialog>`，调用既有 `POST /v1/classes`，班级卡片链接到现有班级详情与阅读任务列表。业务中没有新增课程或课程创建。
- 前端变更仍在工作区，尚未提交。当前 `git status --short` 显示 `docs/reading-tasks.md`、本交接文档，以及 `web/index.html`、`web/package.json`、`web/pnpm-lock.yaml`、`web/src/App.css`、`web/src/App.tsx`、`web/src/index.css`、`web/vite.config.ts` 有改动，`web/src/components/`、`web/src/pages/`、`web/src/services/` 是未跟踪目录。继续前先查看并保留这些已有改动，不要用清理或重置命令覆盖。
- 最新验证：`pnpm run build` 通过。`pnpm run lint` 为 0 errors、5 warnings，包含 `HomePage.tsx` 和 `ClassPage.tsx` 的 `react(set-state-in-effect)`，`AuthContext.tsx` 的 `react(only-export-components)`，以及 `StatsPage.tsx`、`DraftEditorPage.tsx` 的 effect 警告。Vite 的 `/`、`/src/App.tsx`、`/src/pages/classes/HomePage.tsx` 已有 HTTP 200 检查记录。尚无交互式浏览器验收结果。
- 当前已知运行阻塞：直接在 Windows 启动 FastAPI 时，psycopg 异步连接报 `Psycopg cannot use the 'ProactorEventLoop' to run in async mode`。这阻止了登录、班级列表和创建班级的接口验收。此前尝试通过 Selector policy 脚本启动仍失败，不能将其视为已解决。优先检查 Uvicorn/Windows event loop 设置和项目启动方式，修复后确认 PostgreSQL 连接正常，再继续 UI 验收。
- 本地演示账号 `teacher_demo2` / `DemoRead#1211`，用户 ID `10000`，此前已通过本地注册和登录 API 验证。密码已写在仓库交接文档，验收时使用；若数据库重置或账号不存在，再按认证 API 注册。
- 建议接手顺序：先查看上述工作区差异和 `web/src/App.css` 末尾的 Class workspace 样式，重跑 build/lint；解决 API Windows 启动问题；打开教师首页验收搜索、班级卡片、创建弹窗与班级详情；最后继续 `acceptance.md` 和 Compose 演示。浏览器验收完成后把逐项结果补到交接文档。
