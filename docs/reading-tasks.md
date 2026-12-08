# 阅读任务模块

更新日期：2026-12-07

老师在班级发布阅读任务，学生阅读、查词并按释义加入学习。教师端首期方案已确认，业务代码尚待开始。个人学习复习设计处于待实现阶段。

<a name="51-下次从这里继续"></a>

## 下次从这里继续

首期交付教师登录、班级列表与创建、任务列表、草稿自动保存与发布、已发布任务编辑，以及教师统计接口和页面。学生侧首期交付任务列表和详情 API，学生阅读页面与计时留待后续阶段。当前用户与退出会话接口供前端恢复登录状态和退出。[接口约定](reading-tasks/api.md#草稿接口) · [验收清单](reading-tasks/acceptance.md)

词典官方 ID 与 Epoch 毫秒时间采用 `BIGINT`，内部外键采用 `ON DELETE RESTRICT`，已确认。复习取卡返回独立的 `card.content`，前端用固定模板组织正反面。卡片字段去掉 Audio，可空文本固定返回 `null`，英美音标分别提供，公开标量 ID 使用 JSON 数字。[表设计](reading-tasks/data-model.md#postgresql-适配) · [复习卡片内容](reading-tasks/review.md#复习卡片内容)

复习概览保留 `totalCount`，`earlyCount` 统计东八区当日稍后到期的学习或重学卡。复习接口使用 PostgreSQL 读取队列和保存评分，耗时由客户端提交，评分日志仅追加。复习流程不使用 Redis、评分不做幂等或并发保护。新前端采用 React + TypeScript，本地使用 Vite 代理 API，Compose 演示由 Nginx 提供静态页面和同源 API 代理。[复习设计与交接](reading-tasks/review.md#待继续设计) · [前端运行规划](reading-tasks/handoff.md#前端运行与演示部署) · [接手指南](reading-tasks/handoff.md#后续顺序)

## 按主题阅读

| 子文档 | 内容 |
| --- | --- |
| [任务与阅读流程](reading-tasks/workflow.md) | 草稿、发布和修改，查词、加入学习、统计展示、权限与历史保留 |
| [阅读计时](reading-tasks/timing.md) | 进入、心跳、窗口接管、Redis 状态、时长入库和错误处理 |
| [表设计](reading-tasks/data-model.md) | 任务、文章、统计与学习卡片的字段、索引和事务 |
| [接口约定](reading-tasks/api.md) | 草稿、发布、查询、查词、加入学习、统计和复习的接口契约 |
| [代码结构](reading-tasks/code-structure.md) | 阅读任务首期服务端、前端、数据库与测试代码的目录规划 |
| [个人学习与复习](reading-tasks/review.md) | 个人学习概览、词典例句、FSRS 队列、评分和复习验收 |
| [阅读模块验收](reading-tasks/acceptance.md) | 当前阶段待实现的验收场景 |

## 当前实现状态

- PostgreSQL 初始化脚本已包含旧版 `articles`、`reading_tasks` 和 `reading_stats` 结构。教师草稿流程将以更新后的初始化 SQL 作为开发数据库基线，并在全新 PostgreSQL 测试库验收。学习卡片与复习日志建表待后续实现。
- `web` 目录目前没有前端源码。教师页面与后续学习页采用 React + TypeScript，本地使用 Vite 代理，Compose 演示采用 Nginx 同源代理。
- 词典完整数据暂不纳入本阶段。收到数据后先编写导入脚本，校验并导入 PostgreSQL，再整理为 seed SQL。
