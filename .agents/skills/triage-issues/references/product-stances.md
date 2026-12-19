# Product Stances

> 已定的产品立场。每条 = 结论 + 一句原因 + 出处。处理与立场矛盾的请求时，引用编号关闭，不重开辩论。
> 决策变更时改写条目，不追加反转记录。维护者每次做出"会再被问到的决定"，当场回写一行。

## 工程形态

- Bun 是唯一的包管理器和脚本运行时。不引入 npm/pnpm/yarn 兼容层：依赖锁与脚本已绑定 bun，双源只会漂移。
- 单包项目，无 monorepo、无 workspace。模板的定位是单应用脚手架；拆包是产品决策，需 accepted issue。
- 无运行时矩阵：只支持现代浏览器（Vite 默认 target）。不适配 IE/旧版 Safari：模板不值得为边缘环境付复杂度。
- TypeScript strict 全开，不放宽任何 strict 旗标。模板的价值在把严格习惯带给使用者。

## 依赖策略

- 依赖集刻意最小：react、react-dom、zod、zustand、tailwindcss、vite 及其类型/插件。加依赖 = feature decision。
- 不引入 UI 组件库（radix、shadcn、antd 等）：模板展示"从零组装"的方式，组件库是使用者自己的选择。
- 不引入状态库之外的请求/缓存层（react-query、swr）：示例保持零外部依赖，模式靠 DOCUMENTATION 说明。
- zod 是唯一校验库。边界处 safeParse 一次，解析后的类型向后流动，不再散落 typeof 检查。

## 流程与治理

- AI 自动化参与开发，但策略文件（AGENTS.md、CONTRIBUTING.md、.github/workflows、.agents/**）的修改仅限人工审查——自动化不能批准对自身规则的修改。
- AI review verdict 是咨询性的，只有维护者能合并。`review:ready` 是唯一就绪信号。
- 仓库文档语言：面向人的文档用中文，代码/注释/commit 用英文，agent 文档（AGENTS/skills/DOCUMENTATION.md）用英文。不再争论。
- Lint 用 oxlint，不引入 eslint/biome：Rust 实现毫秒级、默认 correctness 规则够用，与 openchamber 经验一致；换引擎是产品决策，需 accepted issue。
- AI/API 建 issue 必须显式带类型标签（bug/feature）：模板自动打标只在网页提交生效，gate 只认字面标签不做蕴含推理。(#11)
- 质量门禁 = `bun run check`（tsc --noEmit + oxlint）；第一个测试框架的引入仍是 feature decision（先立 stance 再装）。

## 历史立场（已否决的替代方案保留在条目内）

- Tailwind 4 通过 `@tailwindcss/vite` 插件集成，不用 postcss 配置文件：v4 的官方 Vite 路径更简单，配置文件是 v3 遗留方式。
- TypeScript 用单一 tsconfig + `tsc --noEmit`，不用 project references：单包规模下 references 只增加构建复杂度，无收益。
