# 贡献指南（Contributing）

感谢你参与 project_template！本文档定义了本项目的贡献规则。规则不多，但每条都会被自动化强制执行——请先读完再提交。

## 一、双轨制：先判断你的变更是哪一类

所有变更分两类，门槛完全不同：

### Bug fix —— 即开即做，不用等任何人

开一个 bug report（或找到已有的），在 PR 描述里写上 `Fixes #N`，然后直接开工。

**你不需要等待任何人批准。** bug 是客观事实：崩溃、错误数据、错误文案、行为与文档矛盾、不改变行为的性能修复。修完提交 PR 即可。

### New feature —— 必须先过 `accepted` 门

开一个 feature request，然后**等待**。维护者将其标记为 `accepted` 之后才能开始写代码。

**为什么**：产品决策归维护者，在写代码之前敲定，绝不在 diff 里讨价还价（"A product decision belongs to the maintainer and is settled before the code, never inside the diff"）。

### 判定标准：两个理性人测试

> **两个理性的人，是否可能对"它该不该存在、该怎么表现"产生分歧？**
> 可能 → feature request；不可能 → bug。

### 豁免

**文档、测试类 PR 不需要 issue**，直接开。

## 二、Contribution Gate：自动化的双向门禁

本项目的 CI 会自动执行以下规则，无需人工干预：

1. PR 描述没有链接 bug report 或 `accepted` 的 feature request → **bot 自动关闭** PR，打 `needs-accepted-issue` 标签
2. 对应 issue 被标记 `accepted` 的瞬间，**链接它的 PR 会自动重新打开**——你不需要任何人手动放行
3. 被标记 `in-house` 的 issue（维护者团队在做）→ 链接它的外部 PR 仍会被关闭
4. `.github/trusted-contributors` 名单中的账号**免 gate**（维护者信任名单，仅邀加入）
5. workflow 的触发事件受仓库设置的 Actions event policy 白名单管控——新增或修改任何 `on:` 触发器前，先看 `.github/DOCUMENTATION.md` 的事件不变量并同步更新白名单，否则 run 会以 `startup_failure` 静默失败

## 三、对 AI 生成内容的要求

> 一篇带小标题、实现计划和文件清单的长篇 AI 生成文章，不会被阅读。

- feature request 请用**你自己的话写几句**，说清楚问题和使用场景
- 修复类 PR 的描述请讲**变更的故事**（为什么改），而不是 diff 走读、文件清单
- AI coding agent 可以参与开发，但 PR 描述必须人类可读、能通过"证据契约"（见下）

## 四、PR 证据契约

PR 描述必须包含以下五类内容（模板已内置，bot 会检查）：

### 1. What and why

用平实的语言讲清这次变更的故事。**不是 diff 走读，不是文件列表。**

### 2. Affected surfaces（影响面表）

模板强制一张表。本项目当前的影响面：

| 影响面 | 说明 |
|---|---|
| 类型与构建 | `bun run build`（tsc --noEmit + vite build）是否通过 |
| 浏览器运行时 | 在真实浏览器里跑了什么、看到了什么 |
| 文档 | 是否涉及 AGENTS.md / CONTRIBUTING / 文档变更 |

每一行要么写明"做了什么、看到了什么"，要么写 "same code as X, run there"。**改了什么就要在那个层面验证过**——读了 diff、类型通过、CI 绿，都不等于 live run。

### 3. Validation（自动化验证证据）

> **只写命令名不算证据，必须带结果。**

错误示范：`跑了 bun run build`
正确示范：`bun run build → ✓ built in 656ms, 0 type errors`

### 4. Live run（真机运行）

`bun run dev` 启动后在浏览器里实际操作过。贴截图到 PR 描述（见下）。

### 5. Known problems: None

> PR 就绪的定义：**作者不知道它里面还有任何问题。**

模板默认填 `None`。发现的问题必须在**同一个 PR 里修掉**，而不是列出来——"列出一堆已知问题的 PR"不是 ready 状态。

## 五、Visual Evidence：截图规则

> 证据放 PR 描述里，**永远不要提交进分支**。

- 截图、录屏、日志放进仓库会污染之后的每一次 clone
- 证据必须代表 PR 的**当前 HEAD**（改了代码就要更新证据；删掉证据段落不构成豁免）
- 性能相关的声明必须附 before/after 测量数据
- bot 行为：分支里检出提交截图 → `evidence-in-branch` 标签；改了 UI 但描述无截图 → `needs-visual-evidence` 标签

## 六、小而专注的 PR

PR 按 size 分级排队审查（XS → XXL，tests / lockfile / i18n 文件不计行数）：

> **小而专注的 PR 先审；混入无关修复的 PR，按其中最大的部分排队。**

一个 PR 做一件事。想修两个 bug？开两个 PR。

## 七、Review 流程与应答纪律

1. PR 提交后，**AI 首审**自动执行，产出四档 verdict：`PASS` / `NEEDS_EVIDENCE` / `BLOCKED` / `HUMAN_REVIEW_REQUIRED`
2. AI verdict 是**咨询性**的，永远不会直接卡死你的 PR check；`PASS` 的 PR 进入 `review:ready` 队列
3. **维护者只消费 `review:ready` 队列**，人工终审后合并
4. 修改 AGENTS.md、CONTRIBUTING.md、.github/workflows 等策略文件的 PR → **自动跳过 AI 审查**，打 `review:human-required`（自动化系统无权批准对自身规则的修改）

### 回应 review findings 的纪律

- **自己权衡每一条 finding**，不要盲目附和
- **本次变更引入的回归永远不是 nit**，无论场景多罕见
- **永远不要为了结束 review 而同意一条 finding**
- 双方各回应两轮后仍有分歧的 finding，上报维护者裁决

## 八、本地开发

```bash
bun install        # 安装依赖
bun run dev        # 开发服务器 http://localhost:5173
bun run build      # 类型检查 + 生产构建
bun run preview    # 预览生产构建
bun run check      # 质量门禁（提交前必跑）
```

提交前跑一次 `bun run check`，把带结果的输出贴进 PR 的 Validation 段。

提交信息遵循 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/)：`<type>(<scope>): <description>`。

## 九、行为准则

保持专业与善意。review 针对代码，不针对人。有分歧走流程（各答两轮后上报维护者），不在评论区缠斗。
