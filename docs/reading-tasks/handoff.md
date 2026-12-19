# 阅读任务交接

## 本轮交接

### 2026-12-19 离线验收

- 集成分支为 `feature/reading-tasks`，独立功能从该分支切出，PR 也以该分支为目标。暂不合入 `main`。GitHub 仓库已更名为 `ZadenYip/vibe`。
- [PR #5](https://github.com/ZadenYip/vibe/pull/5) 已合入。卡片不可用时评分返回 `LEARNING_CARD_NOT_FOUND`。内存 SQLite 直接执行取卡 SQL，覆盖优先级、同时间排序、旧版 early、连续学习、跨日和学生隔离。
- [PR #6](https://github.com/ZadenYip/vibe/pull/6) 已合入。新增[完整词典导入器](../../server/scripts/import_dictionary.py)与[操作指南](dictionary-import.md)。分组切换前写完父表尾批次。`--check-only` 只读文件，`--dry-run` 在 PostgreSQL 事务中写入并回滚。实际数据库操作尚未执行。
- [PR #7](https://github.com/ZadenYip/vibe/pull/7) 为 `feature/compose-demo` 草稿。Compose 的 demo 配置、Nginx 同源代理和子路由刷新回退已经编写，仅做了静态检查。待允许使用 Docker 时，按该分支的 `docs/reading-tasks/demo.md` 验收后再合并。
- [PR #9](https://github.com/ZadenYip/vibe/pull/9) 已合入。选词后点「查词典」或聚焦正文用方向键选词、Enter 查询。浮窗展示原句高亮、词条和建卡操作，右栏展示要求和操作提示。换词或关闭后忽略旧请求结果。真实查词、加入学习与计数仍待联调。
- [PR #10](https://github.com/ZadenYip/vibe/pull/10) 已合入。学习概览与学习过程拆分为 `/study` 和 `/study/review`。刷新学习页直接重新取卡。取卡失败可重试，评分失败禁止重复提交。后续验收部署时也要直接刷新 `/study/review`，检查路由回退和登录会话。
- `feature/class-invitations` 接入[班级邀请接口](../../server/src/v1/classes/classes-api.md#5-创建或重置加入邀请)。教师在班级详情点击「邀请学生」，可生成、复制、重置或撤销邀请。学生从「我的班级」输入邀请码，也可打开 `/join-class?invite_code=...`。登录后保留邀请码，学生确认后才加入。后端没有查询现有邀请的接口，生成的链接只在当前页面保留，刷新前请先复制。

**下一步** 无需启动服务时可继续下方[待开发功能](#待开发功能)。服务就绪后优先用真实账号验证连续学习。完整词库请在独立空库试运行，保留演示库的 bank、river 及卡片引用。不要自行启动 Docker 或服务。

## 待开发功能

本页主要跟踪阅读任务。下列跨模块事项来自班级接口和项目开题材料。开发顺序是建议，尚未确定的设计需单独确认。

| 功能 | 已有依据 | 还缺什么 |
| --- | --- | --- |
| 学生退出班级 | [班级接口第 8 节](../../server/src/v1/classes/classes-api.md#8-学生退出班级)、[历史保留](workflow.md#权限与历史保留) | 后端已实现，前端需要退出确认、刷新班级列表，并说明个人学习卡保留。 |
| 教师删除班级 | [班级接口第 4 节](../../server/src/v1/classes/classes-api.md#4-删除班级) | 后端已支持软删除，前端需要明确影响范围、确认删除并返回列表。 |
| 阅读原句问答 | 本地开题材料中的语境辅助设想 | 目前只有划词查词和原句高亮。需约定原句与上下文范围、模型调用、权限和失败处理，再实现问答。 |
| 按所选义项生成例句 | 本地开题材料中的例句生成设想 | 当前[复习约定](review.md#复习卡片内容)直接使用词典例句。引入生成例句前需确认保存方式、触发时机和展示规则。 |

## Ant Design 迁移

- 先读 [AGENTS.md](../../AGENTS.md) 和 [DESIGN.md](../../DESIGN.md)。[main.tsx](../../web/src/main.tsx) 的 ConfigProvider 统一简体中文和主题，公共反馈、分页、发布确认放在 [ui.tsx](../../web/src/components/common/ui.tsx)。旧设计变量文件已移除。
- 已安装 antd 6.7.4 和 @ant-design/icons 6.3.4。若在新环境恢复依赖，在 web 目录使用 pnpm install --frozen-lockfile。导航已改到顶部，学生从「学习」入口进入。各业务页面按路由加载。
- 本地模拟数据下检查过创建班级弹窗、桌面及窄屏阅读布局、仅一张当日学习卡的入口。下次重点复核真实登录、创建班级、草稿发布确认、词典切换与评分。不要把模拟页面验证当作真实接口验收。

## 恢复现场

1. 在仓库根目录阅读 [AGENTS.md](../../AGENTS.md)，运行 `git status -sb`、`git log -5 --oneline` 和 `git diff --stat`。从 `feature/reading-tasks` 切出独立分支，按功能提交。
2. 检查最近提交中的普通取卡规则与 Ant Design 迁移，保留用户原有的 `.gitignore` 改动。
3. **用户自己启动前端、后端、PostgreSQL 和 Redis。** 未经明确要求不要代启动、重启服务或运行会拉起容器的 Testcontainers 测试。不要假设上次启动的服务仍在线。可直接做离线检查。

## 后续顺序

### 待联调验收

**第一件事：确认新版普通队列能连续学习。** 用户若已开始验收，优先处理反馈。取卡顺序和零点边界已有离线测试，浏览器流程仍需联调。

1. 学生仅剩一张今天稍后到期的学习或重学卡时，概览应显示待学 1 张，只有「开始学习」。点击立即取到该卡。评分后若仍在今日学习阶段，继续出卡，不要求等待或再次点击。若已毕业且下次到期在未来，不应立即出现。评分失败不得自动重试。
2. 用下方样例复核桌面阅读。开始前不展示正文、不计时。开始后检查长文滚动、选词、切换单词、关闭释义和加入学习。核对右栏是否遮挡正文、正文阅读位置是否保持。窄屏检查换行和横向溢出。
3. 教师生成有暗号的邀请，学生用独立会话登录、输入错误暗号后重试，检查新班级出现在列表中。验证重复加入、重置和撤销后旧链接失效。打开分享链接不应直接加入班级。
4. 确认用户同意启动隔离测试容器后，再复跑集成测试。记录实际结果，更新本页。另在独立空库验收完整词库导入，在 PR #7 分支验收部署。

## 本轮改动位置

| 位置 | 接手时要知道的行为 |
| --- | --- |
| [ReaderPage.tsx](../../web/src/pages/reading-tasks/ReaderPage.tsx)、[ReaderPage.css](../../web/src/pages/reading-tasks/ReaderPage.css)、[DictionaryText.tsx](../../web/src/pages/reading-tasks/DictionaryText.tsx) | 内容区最大 1280px，宽屏正文面板 872px、栏间 24px、右栏 384px。960px 及以下单栏。词典浮窗随选区定位，释义独立滚动。 |
| [StudyPage.tsx](../../web/src/pages/study/StudyPage.tsx)、[ReviewSession.tsx](../../web/src/pages/study/ReviewSession.tsx)、[api.ts](../../web/src/services/api.ts) | 待学数为 `dueCount + newCount + earlyCount`。移除提前复习入口，首次和评分后都请求 `mode: "normal"`。 |
| [router.py](../../server/src/v1/study/router.py)、[test_study_api.py](../../server/tests/v1/study/test_study_api.py) | 普通队列按已到期卡、新卡、当日稍后到期的学习或重学卡依次取卡。第三组限 `queue = 1` 且 `now < due < 北京时间次日零点`。保留旧客户端的 early 模式。调度算法未改。 |
| [复习规则](review.md#选卡边界与概览)、[接口](api.md) | 前后端需同时使用新版。若概览有待学卡但点进去立刻退出，先检查后端是否仍按旧版 normal 过滤。 |

## 演示数据与操作

本地「阅读测试班」的教师为 `teacher01`，学生为 `student01`，初始密码均为 `123456`。使用不同浏览器会话。账号来自 [example.sql](../../docker/pg/init-scripts/example.sql)。本机开发库已导入 [bank 和 river 演示词条](../../docker/pg/demo/reading.sql)，无需重复导入。隔离测试库使用 read，二者数据不同。

先找已有任务 **A Walk by the River**，缺失时再创建。正文为 “I left the bank at five. Then I sat on the bank of the river.”。选中第二个 bank，点「查词典」，选择「河岸」加入学习。翻卡例句应为 “We sat on the bank of the river.”。已添加过的释义不会重复建卡。教师端检查阅读时长、查词次数和新增释义数。

## 验证记录

- 12 月 19 日，[班级邀请离线测试](../../web/tests/invitations.test.mjs) 的 7 个场景通过。1440px 桌面与 320px 窄屏下验证生成和复制、重置与撤销、角色区分、登录返回、暗号重试、失效链接和重复加入。接口与剪贴板均为模拟，尚未进行真实师生联调。
- 12 月 19 日，学习页构建、相关 Oxlint 检查和 [6 个离线浏览器场景](../../web/tests/study.test.mjs) 通过。使用 1440px 和 320px 宽度，覆盖今日学习卡、刷新后重新取卡、例句展开、四档评分、连续取卡、取卡重试、评分响应丢失、空队列和不可用卡片。服务端响应由测试模拟。
- 12 月 19 日，前端生产构建和 DictionaryText 的 Oxlint 检查通过。离线 Chromium 使用模拟接口，按 1440、960、390、320px 的顺序检查浮窗定位和溢出，另验选区与按钮间隔、长文滚动、顶部换向、键盘与焦点、原句高亮、连续换词和迟到响应、加载、空结果、查词失败重试与加入学习失败重试。未连接真实服务。
- 12 月 19 日，以下 68 项离线测试通过，覆盖词典、阅读编辑校验、计时和复习。RN 样例用合成文本按逆序插入，核对释义 1 对应例句 1、2，释义 2 对应例句 3。完整 JSONL 文件离线校验通过，单词 67,984、词性 73,208、释义 99,244、例句 129,186。未启动 Docker、服务或真实数据库。
- 12 月 16 日前端构建通过。静态样例检查了宽屏双栏和窄屏单栏。离线复习测试 21 项通过，另用内存 SQLite 临时验证了选卡顺序和跨日排除。新版尚未做真实页面联调，新增普通取卡集成断言未执行。
- 12 月 15 日旧版在隔离 PostgreSQL、Redis 上通过 132 项测试，含查词建卡、评分回滚、教师发布与草稿并发。该结果早于今天的队列改动。

在仓库根目录复跑学习页测试。先构建，测试从 `web/dist` 读取页面并拦截网络请求，无需启动服务。需要已安装项目依赖和匹配的 Playwright Chromium。新环境缺少浏览器时可单独运行 `pnpm --dir web exec playwright-core install chromium --only-shell` 下载。

```powershell
pnpm --dir web build
pnpm --dir web test:study
pnpm --dir web test:invites
```

在仓库根目录可执行以下后端离线检查：

```powershell
Push-Location server
.venv\Scripts\python.exe -m pytest --noconftest -o addopts= -q `
  tests/test_import_dictionary.py tests/v1/reading_tasks/test_learning.py `
  tests/v1/reading_tasks/test_editor_validation.py tests/v1/reading_tasks/test_timing.py `
  tests/v1/study/test_review.py tests/v1/study/test_overview.py tests/v1/study/test_draw_queue.py
# 仅在本机有 tmp/dictionary.jsonl 时执行
.venv\Scripts\python.exe scripts/import_dictionary.py --check-only
Pop-Location
```

以下命令在 server 目录执行，**会启动临时数据库容器**，仅在用户明确要求后使用：

```powershell
.venv\Scripts\python.exe -m pytest -o addopts= -q tests/v1/study tests/v1/reading_tasks tests/v1/auth tests/v1/classes
```

## 前端运行与演示部署

本地 Vite 通过 `/v1`、`/healthz` 代理到 8000。Windows 上用户之前在 server 目录使用 `.venv\Scripts\python.exe -m uvicorn main:app --app-dir src --reload --reload-dir src`。省略 reload 时曾遇到 psycopg 与 ProactorEventLoop 不兼容。更多场景见[验收清单](acceptance.md)。
