# 阅读模块接口约定

[返回阅读任务模块总览](../reading-tasks.md)

## 风格与当前边界

- 遵循 **Google AIP 风格**，保持简单，逐项确认需求。
- 沿用登录 Cookie 和服务端会话身份，不由客户端指定操作者；现有班级 API 仅供参考，本轮不重构。
- 资源名示例为 `classes/10000/readingTasks/20000`。JSON 字段沿用 `name`、`createTime`、`updateTime` 等命名，资源 ID 以字符串表达，数据库使用 `BIGINT`。
- 参考：[资源名 AIP-122](https://google.aip.dev/122)、[创建 AIP-133](https://google.aip.dev/133)、[更新 AIP-134](https://google.aip.dev/134)、[自定义方法 AIP-136](https://google.aip.dev/136)、[请求去重 AIP-155](https://google.aip.dev/155)、[部分响应 AIP-157](https://google.aip.dev/157)、[分页 AIP-158](https://google.aip.dev/158)。

## 草稿接口

三个接口都使用登录老师的身份，班级须有效且归该老师所有。

| 操作 | 方法与路径 | 请求体 | 成功响应 |
| --- | --- | --- | --- |
| 获取或创建草稿 | `POST /v1/classes/{class_id}/readingTasks:getOrCreateDraft` | 无 | 新建和恢复均返回 `200` 和完整草稿。恢复已有草稿时保留原内容和更新时间 |
| 整份保存 | `POST /v1/classes/{class_id}/readingTasks/{task_id}:saveDraft` | `title`、`requirements`、`content` 三个字段必传，清空阅读要求传 `null` | `200`，返回刚保存的整份草稿及更新时间 |
| 发布 | `POST /v1/classes/{class_id}/readingTasks/{task_id}:publish` | 无 | 首次和重复发布均返回 `200` 和完整的已发布任务，保留原任务、文章 ID 及首次发布人和时间 |

前端从返回的 `name` 取得固定任务 ID。保存和发布始终使用这个 ID；发布读取数据库里最后一次成功保存的内容。新草稿的标题和正文为 `""`，阅读要求和发布时间为 `null`。响应字段清单拟为 `name`、`status`、`title`、`requirements`、`content`、`createTime`、`updateTime`、`publishTime`，完整字段映射待定。

| 情形 | 已确认的响应及处理 |
| --- | --- |
| 未登录、非教师、班级不可访问（不存在、已删除或属于其他老师） | 分别返回 `401`、`403`、`404` |
| 保存时缺字段、类型错误或字数超限 | `422`，指出错误字段；三个字段均保留上次保存的值 |
| 已发布任务收到草稿保存请求 | `409 READING_TASK_ALREADY_PUBLISHED`，页面提示「任务已发布，无法保存草稿」并保留当前输入 |
| 发布时标题或正文为空白 | `400 READING_TASK_INCOMPLETE`，指出需补齐的字段，任务仍为草稿 |

未登录、非教师的业务码拟沿用 `UNAUTHENTICATED`、`FORBIDDEN`。班级不可访问返回 `404 CLASS_NOT_FOUND`。保存或发布时任务不存在或不属于路径中的班级，返回 `404 READING_TASK_NOT_FOUND`。老师保存草稿时的不可访问提示和输入保留行为见[权限与历史保留](workflow.md#权限与历史保留)。

## 计时、统计与任务查询接口

| 操作 | 路径 | 状态 |
| --- | --- | --- |
| 进入阅读 | `POST /v1/classes/{class_id}/readingTasks/{task_id}:enter` | 已确认 |
| 阅读心跳 | `POST /v1/classes/{class_id}/readingTasks/{task_id}:heartbeat` | 已确认 |
| 查词 | `POST /v1/classes/{class_id}/readingTasks/{task_id}:lookupWord` | 已确认，命中返回 `200` 和词条对象，明确未命中返回 `200` 和 JSON `null` |
| 加入学习 | `POST /v1/classes/{class_id}/readingTasks/{task_id}:addToLearning` | 已确认，请求体只传 `defId`，首次和重复加入均返回 `204 No Content` |
| 教师查看任务统计 | `GET /v1/classes/{class_id}/readingTasks/{task_id}/studentStats?page=1` | 已确认 |
| 班级阅读任务列表 | `GET /v1/classes/{class_id}/readingTasks?page=1` | 已确认。老师和学生共用此路径，按页码查询。仅学生响应中的每条任务带本人的 `myStats`。 |
| 学生查看详情、读取正文 | `GET /v1/classes/{class_id}/readingTasks/{task_id}` | 已确认，阅读页取正文时传 `view=FULL` |
| 老师修改已发布任务 | `PATCH /v1/classes/{class_id}/readingTasks/{task_id}` | 部分更新请求、成功响应和字段校验错误已确认 |

进入与心跳使用相同的 JSON 请求体：

```json
{
  "windowId": "550e8400-e29b-41d4-a716-446655440000"
}
```

- `windowId` 为必填 UUID 字符串，由页面实例生成并保存在内存中。班级和任务由路径指定，学生身份取登录会话。
- 「实际进入阅读」与只读详情分开；前端收到进入成功后，再开始正常心跳周期。状态处理、计时、成功响应和错误响应见[阅读计时](timing.md)。
- 默认详情返回 `name`、`title`、`publishTime` 和 `requirements`（未填写时为 `null`）。学生点击「开始阅读」，前端收到 `:enter` 的 `204` 后，再请求同一路径并加 `?view=FULL`，此时响应增加正文 `content`。
- 班级任务列表用 `page` 请求页码，从 1 开始。响应返回 `readingTasks`（本页任务）、`page`（当前页码）和 `totalPages`（总页数）。分页栏只显示页码。列表项字段见[数量口径与展示](workflow.md#数量口径与展示)。
- 教师任务统计接口仅供老师查看自己名下有效班级中指定已发布任务的学生名单。请求参数 `page` 从 1 开始，响应包含 `studentStats`（本页学生统计）、`page` 和 `totalPages`。每行返回 `studentId`（字符串，前端用作行标识）、`nickname`、`hasLeftClass`（布尔值）、`readingDurationSeconds`、`lookupCount` 和 `newSenseCount`。
- 学生点击「查词典」时，请求体只传选中的拼写，例如 `{"word":"running"}`。后端先查该拼写，未命中再查原形。响应体沿用 EnLangMemo 的 `DictionaryEntry | null`。命中时返回 `200` 和词条对象：`word` 为实际命中的拼写（如 `run`），`phoneticSymbol` 为音标，`senses` 按词性分组，组内每条释义带 `defId`。明确未命中时返回 `200` 和 JSON 值 `null`，前端用选中的原词提示未找到。查词不查询学习卡片，响应不包含学生的加入状态。
- 学生点击某条释义的「加入学习」时，路径指定当前任务，请求体只传该条的 `defId`，例如 `{"defId": 5}`。后端从登录会话取得学生身份，从任务取得来源文章。首次加入时保存来源任务和文章；已有卡片时保留首次来源和计数。首次加入和重复加入均返回 `204 No Content`，响应体为空。前端收到 `204` 后仅将所点释义显示为「已加入」，其他释义保持原样。

**修改已发布任务。** 本项目的 PATCH 接口按 JSON 请求体中实际出现的字段更新。老师可提交 `title`、`requirements` 和 `content` 中的任意改动，省略的字段保留原值。多个窗口分别修改不同字段时，各自的修改都保留；修改同一字段时，以最后一次成功保存的值为准。显式传 `"requirements": null` 会清空阅读要求，学生看到「暂无要求」。标题和正文仍须满足发布时的非空和字数要求。

| PATCH 请求体 | 结果 |
| --- | --- |
| `{"title":"第二周阅读"}` | 更新标题，保留原阅读要求和正文 |
| `{"title":"第三周阅读","requirements":null}` | 更新标题并清空阅读要求，保留原正文 |

- 保存成功返回 `200` 和更新后的完整任务。页面用响应刷新内容并显示「已保存」。`updateTime` 记录本次修改，`publishTime` 保留首次发布时间，学生已有统计继续保留。
- 任一字段校验失败时，整次修改不写入。接口返回 `422`，沿用项目的字段校验错误格式，指出字段和原因。页面保留本次输入，在相应字段旁提示，供老师修改后重新保存。
