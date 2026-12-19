# project_template

基于 **pnpm monorepo + Vite + React 19 + TypeScript（strict）+ Tailwind CSS 4 + shadcn/ui** 的现代前端项目模板，内置 **zustand** 状态管理与 **zod** 数据校验示例。

## 技术栈

| 类别 | 技术 | 版本 |
|------|------|------|
| 包管理器 | [pnpm](https://pnpm.io)（monorepo workspace） | ≥ 9 |
| 构建工具 | [Vite](https://vite.dev) | 7.x |
| UI 框架 | [React](https://react.dev) | 19.x |
| 语言 | [TypeScript](https://www.typescriptlang.org)（strict 模式） | 5.9 |
| 样式 | [Tailwind CSS](https://tailwindcss.com)（`@tailwindcss/vite` 插件） | 4.x |
| 组件库 | [shadcn/ui](https://ui.shadcn.com)（base-nova 风格，组件源码进 `packages/ui`） | latest |
| 状态管理 | [zustand](https://zustand.docs.pmnd.rs) | 5.x |
| 数据校验 | [zod](https://zod.dev) | 4.x |
| 数据持久化 | Node 内置 [node:sqlite](https://nodejs.org/api/sqlite.html)（`apps/server`，零第三方运行时依赖） | Node ≥ 22.13 |

## 快速开始

```bash
# 安装依赖
pnpm install

# 启动开发服务器（web :5173 + 持久化服务 :3001 同时启动）
pnpm run dev

# 类型检查 + 生产构建（输出到 apps/web/dist/）
pnpm run build

# 本地预览生产构建
pnpm run preview

# 质量门禁（提交前必跑）
pnpm run check
```

## 项目结构

```
.
├── apps/
│   ├── web/                # 启动器应用
│   │   ├── index.html     # Vite 入口 HTML
│   │   ├── vite.config.ts # Vite 配置（react + tailwindcss 插件，/api 代理到 :3001）
│   │   ├── components.json# shadcn CLI 配置（组件装到 packages/ui）
│   │   ├── tsconfig.json  # TypeScript 配置（strict）
│   │   └── src/
│   │       ├── main.tsx   # React 入口（StrictMode）
│   │       ├── App.tsx    # 根组件（Tailwind 样式示例）
│   │       ├── store.ts   # zustand store + zod schema 校验示例
│   │       ├── index.css  # 引入 @workspace/ui/globals.css
│   │       └── vite-env.d.ts
│   └── server/             # 持久化服务（node:http + node:sqlite，无构建步骤）
│       └── src/
│           ├── main.ts    # HTTP 服务入口（/api/persist 路由）
│           └── persist.ts # key→schema 注册表 + sqlite 读写
├── packages/
│   └── ui/                # @workspace/ui：shadcn/ui 组件源码
│       ├── components.json
│       └── src/
│           ├── components/ # shadcn 组件（pnpm dlx shadcn add 写入）
│           └── styles/globals.css # Tailwind 4 入口 + 主题令牌
├── scripts/               # 仓库级脚本（check:changed、verify:clean）
└── pnpm-workspace.yaml    # workspace 定义（apps/*、packages/*）
```

添加 shadcn 组件（在 `apps/web` 目录下执行，组件源码会自动进入 `packages/ui`）：

```bash
cd apps/web
pnpm dlx shadcn@latest add button
```

## 使用示例

### zustand 状态管理（`src/store.ts`）

```ts
import { create } from 'zustand'

export const useCounterStore = create((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
}))
```

组件中直接调用 hook 即可订阅状态：

```tsx
const { count, increment } = useCounterStore()
```

### zod 数据校验

```ts
import { z } from 'zod'

const counterSchema = z.object({
  count: z.number().int().min(0),
})

const result = counterSchema.safeParse({ count: 1 })
if (result.success) {
  // result.data 类型安全
}
```

### Tailwind CSS 4

Tailwind 4 通过 `@tailwindcss/vite` 插件集成，无需 `tailwind.config.js`，样式入口只需一行：

```css
@import "tailwindcss";
```

在 JSX 中直接使用原子类：

```tsx
<button className="rounded-lg bg-blue-600 px-5 py-2.5 text-white">按钮</button>
```

## 提交规范

本项目遵循 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/) 规范：

```
<type>(<scope>): <description>

Types: feat | fix | docs | style | refactor | perf | test | build | ci | chore | revert
```

## 参与贡献

欢迎贡献！本项目采用**双轨贡献门禁**：

- **Bug fix**：开 bug report（或用已有的），PR 描述写 `Fixes #N`，**直接开工，不用等任何人**
- **New feature**：开 feature request 并等待维护者标记 `accepted`，之后才能开发
- 文档 / 测试类 PR 不需要 issue
- 所有 PR 需通过**证据契约**（验证结果 + live run + Known problems: None），经 **AI 首审**后进入维护者终审队列

详细规则见 [CONTRIBUTING.md](CONTRIBUTING.md)。安全问题请勿公开报告，参见 [SECURITY.md](SECURITY.md)。

## License

[MIT](LICENSE) © anomalycode777 and project_template contributors
