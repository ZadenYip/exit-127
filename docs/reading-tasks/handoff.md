# 阅读任务接手指南

[返回阅读任务模块总览](../reading-tasks.md)

更新日期：2026-12-08

## 本轮交接

- 首期功能范围、接口契约、表设计和验收场景已经整理完毕，业务代码尚未开始。详情见[接口约定](api.md)、[表设计](data-model.md)和[验收清单](acceptance.md)。
- 新增[代码结构文档](code-structure.md)，规划服务端、前端、数据库和测试目录。Python 业务接口默认按 Controller、Service、Repo 分层，简单或特殊场景按实际需要处理，避免增加纯转发层。
- 教师首期包含登录、班级列表与创建、任务列表、草稿编辑与发布、已发布任务编辑，以及教师统计接口和页面。学生侧首期交付任务列表与详情 API，学生页面、计时和查词建卡留待后续阶段。
- 草稿有待保存、保存中或保存失败的改动时，站内离开可以取消，刷新或关闭时使用浏览器原生提示。重新打开恢复服务端最近成功保存的内容。已发布任务编辑页只提交实际改动。空 `PATCH {}` 的实现默认值是通过权限与发布状态检查后返回当前任务，保留原更新时间。
- 工作区包含未提交的阅读任务文档修改，接手时保留。
- 最近检查时 Docker daemon 未运行，Testcontainers 集成测试和 Compose 演示尚未验证。运行容器测试前需要启动 Docker Desktop。

## 接手起点

开始业务编码时，先按[表设计](data-model.md#唯一约束索引与事务)更新[初始化 SQL](../../docker/pg/init-scripts/000_schema.sql)。使用现有 Testcontainers fixture 创建独立的新 PostgreSQL 测试库，保留现有开发数据卷。优先验证同班并发开稿只生成一份任务和一篇文章，以及保存与发布按事务提交顺序生效。随后接入会话、任务与统计 API，再完成 React 页面。[代码结构](code-structure.md) · [后续顺序](#后续顺序)

## 当前进度

- 阅读任务、计时、统计、查词、建卡和复习流程已有设计文档，业务代码尚未实现。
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
- 词典完整数据导入暂缓。收到数据后先编写导入脚本，验证后再整理为 seed SQL。FSRS Python 库版本在复习功能实施时确认并锁定。

## 后续顺序

1. 开始业务编码后，先更新 PostgreSQL 初始化 SQL，在独立测试库验证。再实现会话、草稿、发布、修改、师生任务查询与教师统计接口，最后接入 React 页面并验收。
2. 收到完整词典数据后编写独立导入脚本，按已提供映射和 RN 样例校验 ID、拼写、必填字段、关联完整性与排序。验证通过后再生成或整理为 seed SQL。
3. 实现复习功能时，按[学习卡片表](data-model.md#learning_cards)和[复习日志表](data-model.md#review_logs)建表，服务端使用 Python `fsrs` 库并锁定依赖版本。`due`、`last_review` 和 `review_time` 使用 `TIMESTAMPTZ(3)`。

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
- 当前 `docker/pg/init-scripts/000_schema.sql` 仍是创建即发布结构。教师草稿实施时更新此初始化脚本，在独立测试库验收，并保留现有开发数据卷。
- 词典源 schema 和 RN 样例已提供，字段关联、排序、官方 ID 与毫秒时间的 `BIGINT` 类型及内部外键删除策略已确认。卡片内容字段采用当前文档约定，完整数据导入时检查唯一性、关联完整性和公开数值 ID 精度。
- `web` 目录仍待搭建。实施时新增教师首期页面、Vite 本地代理、API 容器构建配置和 Nginx 代理配置。
- 当前认证 API 没有获取当前用户或退出登录接口。教师页面实施时增加 `GET /v1/auth/me` 和 `POST /v1/auth/logout`，覆盖刷新后的角色恢复与 Redis 会话撤销。
- 个人学习接口错误响应、字段校验和空队列响应见[复习接口约定](api.md#个人学习与复习接口)。实施时为 `503 SERVICE_UNAVAILABLE` 覆盖认证、Redis 和数据库依赖故障。
- 登录会话读取 Redis 失败时，当前代码记录日志后重新抛出。异常处理器尚无阅读模块 `503` 映射，实现时要覆盖认证阶段的依赖故障。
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
