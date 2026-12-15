# 阅读任务交接

## 本轮交接

### 2026-12-15 本地浏览器验收

已在本机空词典导入 [演示词条](../../docker/pg/demo/reading.sql)，仅供开发库使用。脚本检测到已有词条会跳过，正式词库请另用独立数据库。Windows 在 server 目录运行 `.venv\Scripts\python.exe -m uvicorn main:app --app-dir src --reload --reload-dir src`，省略 reload 时当前环境的 ProactorEventLoop 与 psycopg 不兼容。前端代理 /healthz 已返回 200。

教师发布 “I left the bank at five. Then I sat on the bank of the river.”，学生查询第二个 bank，选择「河岸」加入学习。检查翻卡例句是否为 “We sat on the bank of the river.”，评分后回教师端核对统计。浏览器流程待验收。

### 2026-12-15 PostgreSQL 与 Redis 联调通过

在隔离的 Testcontainers 环境中，学习、阅读、认证、班级共 132 个测试通过（29 条警告）。草稿并发测试已复用公共的用例前清理逻辑，避免把前一用例留下的任务计入总数。在 server 目录按本次顺序复测：

```powershell
.venv\Scripts\python.exe -m pytest -o addopts= -q tests/v1/study tests/v1/reading_tasks tests/v1/auth tests/v1/classes
```

新增的接口流程从 read 的两个释义中选择「攻读」，重复加入两次后只产生一张卡，查词和新增释义统计各为 1。取卡只返回所选释义的例句，评分后核对来源、复习次数、评分和耗时。样例只写入临时测试库，开发库没有导入词典。

### 2026-12-15 复习接口集成测试

测试应用已挂载个人学习路由。PostgreSQL 测试容器依次加载 000、001、002 三份建表脚本，跳过 example.sql。新增两个用例，分别验证新卡阻止提前取卡，以及日志写入失败后卡片整行不变、日志为空。后者移除临时约束后再独立提交一次评分，检查复习次数和日志耗时。

提前取卡和评分回滚已在隔离容器通过。单独复测复习接口时，在 server 目录执行以下命令，无需清空开发库。

```powershell
.venv\Scripts\python.exe -m pytest -o addopts= -q tests/v1/study/test_study_api.py
```

### 2026-12-15 清空阅读要求

新增服务层回归测试，确认单独提交空白阅读要求会清空该字段，同时保留标题、正文换行、正文更新时间和发布时间。沿用下方复测命令，两个文件共 17 个用例通过。测试模拟了仓储和事务，仍需在真实数据库保存后刷新页面复核。

### 2026-12-14 编辑请求校验

新增 6 个离线用例，覆盖空白草稿、已发布任务拒绝空白标题或正文、单独清空阅读要求，以及标题 50 字和正文 5,000 字的长度边界。与密码校验合跑共 16 个用例通过。下一步联调时，单独清空阅读要求并刷新，确认数据库保留原标题和正文。

在 `server` 目录复测两个文件：

```powershell
.venv\Scripts\python.exe -m pytest --noconftest -o addopts= -q tests/v1/reading_tasks/test_editor_validation.py tests/v1/auth/test_password_length.py
```

### 2026-12-14 登录与注册校验

新增 10 个离线用例，覆盖登录密码 6–16 位、注册密码 8–16 位的边界，全部通过。在 `server` 目录运行 `.venv\Scripts\python.exe -m pytest --noconftest -o addopts= -q tests/v1/auth/test_password_length.py` 可复测。

本次只验证请求模型。下一步按[本地验收](acceptance.md#本地验收)分别登录教师和学生账号，确认双方看到同一个测试班。

### 2026-12-14 教师工作台与本地测试数据

草稿和已发布任务共用单栏编辑表单，阅读要求位于正文下方。班级页将人数移到班名旁，任务标题与发布时间共用一列，操作按钮单独占一列。统计表头为 12px，数据为 14px。后续修改遵循根目录 AGENTS.md 的字号和间距规则。

本地测试数据脚本已连续执行两次，首次创建两个用户、一个班级和一条入班记录，第二次均新增零行。登录密码长度调整为 6–16 位，注册仍为 8–16 位。前端构建通过，完整双角色流程和最终版页面仍需按[本地验收清单](acceptance.md#本地验收)复核。

### 阅读与复习进度

在 `feature/reading-tasks` 继续开发，暂不合并到 `main`。阅读、查词建卡和 FSRS 复习已实现，31 个离线用例通过，数据库和浏览器流程待验收。

## 后续顺序

1. 使用上方演示词条验证多义词选择与翻卡内容。
2. 按[验收清单](acceptance.md)用教师和学生账号复核页面、计时、建卡和评分。评分请求不可自动重试。
3. 完整词库待导入。离线测试加 `--noconftest`，集成测试必须加载 tests/conftest.py。

## 前端运行与演示部署

本地使用 Vite 代理。Compose 演示仍需完成 Nginx 同源代理和子路由刷新回退。
