# 阅读任务代码结构

[返回阅读任务模块总览](../reading-tasks.md)

本文按当前仓库结构规划阅读任务首期代码归属。服务端沿用现有 FastAPI 分层，前端在 `web` 目录新建 React + TypeScript 应用。接口契约与验收范围分别见[接口约定](api.md)和[阅读模块验收](acceptance.md)。

## 服务端

阅读任务按业务模块独立放在 `server/src/v1/reading_tasks/`。URL 仍使用 `/v1/classes/{class_id}/readingTasks/...`，由 `main.py` 注册模块路由。

### Python 分层约定

- 有明确业务规则的接口默认采用 Controller、Service、Repo 三层。FastAPI Router 作为 Controller，负责路由、依赖注入、请求与响应模型及 HTTP 错误映射。Service 负责业务规则和事务编排，Repo 负责 PostgreSQL 查询与写入。
- 需要多个仓储协作或要求事务边界明确时，由 Service 协调，并通过 `deps.py` 将同一个请求级 `AsyncSession` 传给相关 Repo。
- 不为简单逻辑增加只做参数转发的层。健康检查、简单会话读取或纯数据转换等场景可以按实际复杂度保留在路由或依赖函数中。

```text
server/
├── src/
│   ├── main.py                     # 注册身份认证、班级和阅读任务路由
│   ├── error/handlers.py           # 统一处理 Redis、PostgreSQL 暂时不可用
│   └── v1/
│       ├── auth/                   # 在现有认证模块增加查询当前用户和退出会话
│       ├── classes/                # 保留现有班级 API 与 ClassRepo
│       └── reading_tasks/
│           ├── router.py           # 汇总并导出本模块 Controller
│           ├── common_router.py    # 师生共用任务列表和已发布任务详情 Controller
│           ├── teacher_router.py   # 草稿、发布、已发布任务修改和统计 Controller
│           ├── deps.py             # 组装仓储与服务，共用请求级 AsyncSession
│           ├── schemas.py          # 请求校验与 API 响应结构
│           ├── models.py           # Article、ReadingTask、ReadingStat 数据模型
│           ├── repo.py             # PostgreSQL 查询、写入和事务内数据操作
│           ├── errors.py           # 模块业务异常
│           ├── http_errors.py      # 业务异常到 HTTP 响应的映射
│           └── services/
│               ├── common.py       # 师生可见范围、任务查询与响应组装
│               └── teacher.py      # 草稿、发布、修改及统计业务规则
└── tests/v1/reading_tasks/          # 按仓储、服务和路由覆盖模块行为
```

`ReadingTaskRepo` 与 `ClassRepo` 使用同一请求级数据库会话。草稿、保存、发布和修改沿用文档约定，在事务中复用班级归属检查与班级行锁。阅读任务数据访问留在本模块，班级的成员和所有权规则继续由班级模块提供。

身份认证继续使用现有登录接口。在 `auth` 模块扩展 `/auth/me` 和 `/auth/logout`，并在异常处理器中为首期依赖故障返回统一的 `503 SERVICE_UNAVAILABLE` 响应。

后续学生阅读计时、查词和加入学习接口加入 `reading_tasks` 模块的学生路由与服务。个人复习逻辑放在独立的学习模块，涵盖 FSRS 队列与评分。

## 前端

```text
web/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts                  # 本地代理 /v1 和 /healthz
├── Dockerfile                      # 构建静态资源并交给 Nginx 提供
├── nginx.conf                      # 提供页面并代理 API 与健康检查
└── src/
    ├── main.tsx
    ├── app/
    │   ├── App.tsx
    │   ├── router.tsx
    │   └── auth/                    # 当前用户恢复、角色入口和受保护路由
    ├── shared/
    │   ├── api/                     # Cookie 请求、错误解析与 HTTP 状态处理
    │   └── components/              # 页面共享组件
    └── features/
        ├── auth/                    # 登录和退出
        ├── classes/                 # 教师班级列表与创建
        └── reading-tasks/
            ├── api.ts               # 阅读任务 API 调用
            ├── types.ts             # 接口数据类型
            ├── pages/               # 任务列表、草稿、已发布编辑、统计名单
            └── components/          # 自动保存编辑器和统计展示组件
```

本期前端完成教师登录、班级管理入口、任务列表、草稿编辑与发布、已发布任务编辑和教师统计页面。学生任务列表与详情只交付 API，学生阅读界面在后续阶段实现。共享 API 客户端统一携带 Cookie、解析业务错误，并按响应状态处理 `204 No Content`。

## 数据库与验收

- `docker/pg/init-scripts/000_schema.sql` 是新数据库的结构基线。服务端 Testcontainers fixture 使用该脚本创建独立 PostgreSQL 测试库，保留现有开发数据卷。
- 后端测试放在 `server/tests/v1/reading_tasks/`，并在 `server/tests/conftest.py` 注册新路由。重点覆盖并发获取草稿、保存与发布事务顺序、权限、分页和响应结构。
- 前端以 Vite 生产构建和验收清单中的页面流程验证交付。Compose 的 API 与 Web 服务配置继续放在 `docker/compose.yml`，Web 通过 Nginx 提供静态资源和同源 API 代理。
