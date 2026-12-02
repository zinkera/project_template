#!/usr/bin/env node
/**
 * AI first-pass PR review for project_template (run inside pr-review workflow).
 *
 * Provider-agnostic: speaks two protocols.
 *   - openai-compatible: POST {base}/chat/completions, Bearer auth
 *     (zhipu / deepseek / openai / openrouter / moonshot / ollama / vllm ...)
 *   - anthropic:         POST {base}/v1/messages, x-api-key + anthropic-version
 *
 * Configuration (workflow env / repo Variables + Secrets):
 *   AI_API_KEY   secret  — the provider's API key
 *   AI_PROVIDER  var     — preset name: zhipu | deepseek | openai | anthropic |
 *                          openai-compatible (default: zhipu)
 *   AI_BASE_URL  var     — overrides the preset endpoint
 *   AI_MODEL     var     — overrides the preset model
 *
 * Cross-model discipline (AGENTS.md 体系): prefer pointing this review at a
 * different vendor/model than the one that wrote the code.
 *
 * Verdict contract:
 *   - the LAST non-empty line must be exactly `**Verdict: <one of four>**`
 *   - metadata (reviewed HEAD sha, model) recorded as an HTML comment
 *
 * Exit codes:
 *   0 — review produced (comment body + verdict written to files)
 *   3 — LLM output violated the verdict format (caller posts automation-failed)
 *   1 — infrastructure error (caller posts automation-failed)
 *
 * Advisory by design: the workflow never fails the PR check on any verdict.
 */
const fs = require("node:fs");

const PR = process.env.PR_NUMBER;
const REPO = process.env.GITHUB_REPOSITORY;
const HEAD = process.env.HEAD_SHA;
const DIFF_FILE = process.env.DIFF_FILE || "diff.txt";

const VERDICTS = ["PASS", "NEEDS_EVIDENCE", "BLOCKED", "HUMAN_REVIEW_REQUIRED"];
const MAX_DIFF_CHARS = 120_000;

const PROVIDER_PRESETS = {
  zhipu: { base: "https://open.bigmodel.cn/api/paas/v4", model: "glm-4.7-flash", protocol: "openai" },
  deepseek: { base: "https://api.deepseek.com", model: "deepseek-chat", protocol: "openai" },
  openai: { base: "https://api.openai.com/v1", model: "gpt-4o-mini", protocol: "openai" },
  anthropic: { base: "https://api.anthropic.com", model: "claude-3-5-haiku-latest", protocol: "anthropic" },
  "openai-compatible": { base: "", model: "", protocol: "openai" }, // requires AI_BASE_URL + AI_MODEL
};

const PROVIDER = (process.env.AI_PROVIDER || "zhipu").toLowerCase();
const PRESET = PROVIDER_PRESETS[PROVIDER];
if (!PRESET) {
  console.error(`unknown AI_PROVIDER "${PROVIDER}". Valid: ${Object.keys(PROVIDER_PRESETS).join(", ")}`);
  process.exit(1);
}
const BASE = process.env.AI_BASE_URL || PRESET.base;
const MODEL = process.env.AI_MODEL || PRESET.model;
const KEY = process.env.AI_API_KEY;
const GH_TOKEN = process.env.GH_TOKEN; // REVIEW_TOKEN / GITHUB_TOKEN — 用于拉取关联 Issue
if (!BASE || !MODEL) {
  console.error(`AI_PROVIDER "${PROVIDER}" requires AI_BASE_URL and AI_MODEL (repo Variables)`);
  process.exit(1);
}
if (!KEY) {
  console.error("AI_API_KEY secret is not set");
  process.exit(1);
}

// 与 pr-gate.cjs 的 linkedIssues 相同的关闭关键字判定——保证 gate 与 review 看到同一组关联 issue
async function fetchLinkedIssues() {
  const bodyText = process.env.PR_BODY ?? "";
  const re = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):\s*#(\d+)|\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)/gi;
  const ids = [];
  let m;
  while ((m = re.exec(bodyText)) !== null) ids.push(Number(m[1] ?? m[2]));
  const unique = [...new Set(ids)].slice(0, 3);
  if (unique.length === 0) {
    return "PR body 未通过 Fixes/Closes/Resolves 关键字链接任何 issue。注意：外部贡献者的非文档 PR 必须链接带 bug 或 accepted 标签的 issue，否则会被 pr-intake 自动关闭。";
  }
  const out = [];
  for (const id of unique) {
    try {
      const res = await fetch(`https://api.github.com/repos/${REPO}/issues/${id}`, {
        headers: {
          Authorization: `Bearer ${GH_TOKEN}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "project-template-ai-review",
        },
      });
      if (!res.ok) {
        out.push(`#${id}: 拉取失败 (HTTP ${res.status})`);
        continue;
      }
      const d = await res.json();
      const labels = (d.labels ?? []).map((l) => l.name).join(", ") || "无";
      out.push(`#${id} [state: ${d.state}] 标签: ${labels} — ${String(d.title ?? "").slice(0, 80)}`);
    } catch (e) {
      out.push(`#${id}: 拉取异常 (${e.message})`);
    }
  }
  return out.join("\n");
}

function readRules() {
  const parts = [];
  for (const f of ["AGENTS.md"]) {
    try {
      const content = fs.readFileSync(f, "utf8");
      parts.push(content.slice(0, 12_000));
    } catch {}
  }
  return parts.join("\n\n");
}

function buildPrompt(diff, linkedIssues) {
  const system = `你是 project_template 仓库的 AI 首审 reviewer。你的 verdict 是咨询性的：不直接决定合并，只帮助维护者把注意力集中在少数值得人审的 PR 上。

审查四合一：correctness（diff 是否正确）+ 仓库规范遵从（对照下方仓库规则）+ PR 质量（证据契约是否履行）+ 证据充分性。

证据契约要点（CONTRIBUTING.md）：
- Validation 只写命令名不算证据，必须带结果；类型通过、CI 绿不等于 live run。
- Known problems 必须是 None（发现的问题应在同一 PR 内修掉，而不是列出）。
- UI 变更必须有截图证据（在 PR 描述中）；改哪个层面就要在那个层面验证过。
- 无关修复混入 = scope 问题，按最大的部分排队审查。

输出要求：
1. findings 列表：每条给 file:line、问题、属于 blocking 还是 preference。没有 finding 就写"未发现阻断性问题"。
2. 最后一行（必须是物理上的最后一行，前面无空行以外的内容）输出 verdict，格式精确为以下四选一：
   **Verdict: PASS**
   **Verdict: NEEDS_EVIDENCE**
   **Verdict: BLOCKED**
   **Verdict: HUMAN_REVIEW_REQUIRED**

verdict 判定：PASS=证据契约履行且未发现问题；NEEDS_EVIDENCE=代码可接受但证据不足；BLOCKED=存在阻断性问题（正确性/回归/违反仓库规则）；HUMAN_REVIEW_REQUIRED=超出你的判断权（含策略文件语义变更、产品决策问题）。

关联 Issue 的标签与状态已由系统自动核验并附在下文——**将其作为已确认事实直接引用**，无需再输出"无法确认 / 请维护者确认状态"类检查项；只有当标签与改动性质明显矛盾时才升级为 finding。`;

  const user = `## 仓库规则（AGENTS.md）

${readRules()}

## PR 信息

标题: ${process.env.PR_TITLE ?? "(无)"}
作者: ${process.env.PR_AUTHOR ?? "(未知)"}
HEAD: ${HEAD}

## PR 描述

${(process.env.PR_BODY ?? "(空)").slice(0, 8_000)}

## 关联 Issue 状态（系统自动核验，可作为事实引用）

${linkedIssues}

## Diff（相对 base）

${diff}

请输出审查意见，verdict 作为最后一行。`;

  return { system, user };
}

async function callLLM(system, user) {
  if (PRESET.protocol === "anthropic") {
    const res = await fetch(`${BASE}/v1/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 4096,
        system,
        messages: [{ role: "user", content: user }],
        temperature: 0.2,
      }),
    });
    if (!res.ok) throw new Error(`Anthropic API error: ${res.status} ${await res.text()}`);
    const data = await res.json();
    return (data.content ?? []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
  }
  // default: openai-compatible
  const res = await fetch(`${BASE}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.2,
    }),
  });
  if (!res.ok) throw new Error(`LLM API error: ${res.status} ${await res.text()}`);
  const data = await res.json();
  return (data.choices?.[0]?.message?.content ?? "").trim();
}

async function main() {
  let diff = fs.readFileSync(DIFF_FILE, "utf8");
  if (diff.length > MAX_DIFF_CHARS) {
    diff = diff.slice(0, MAX_DIFF_CHARS) + `\n\n…（diff 超长已截断，原始长度 ${diff.length} 字符）`;
  }

  // 拉取关联 Issue 失败时降级继续审查（AI 会退回"无法确认"的保守表述）
  let linkedIssues;
  try {
    linkedIssues = await fetchLinkedIssues();
  } catch (e) {
    linkedIssues = `关联 Issue 拉取失败: ${e.message}`;
    console.error(linkedIssues);
  }

  const { system, user } = buildPrompt(diff, linkedIssues);
  const text = (await callLLM(system, user)).trim();
  if (!text) {
    console.error("LLM returned empty content");
    process.exit(1);
  }

  const lines = text.split("\n").filter((l) => l.trim() !== "");
  const last = lines[lines.length - 1].trim();
  const match = last.match(/^\*\*Verdict:\s*(PASS|NEEDS_EVIDENCE|BLOCKED|HUMAN_REVIEW_REQUIRED)\*\*$/);
  if (!match) {
    console.error(`verdict contract violated. Last line was: ${JSON.stringify(last)}`);
    fs.writeFileSync("review-raw.txt", text);
    process.exit(3);
  }

  const verdict = match[1];
  const meta = `<!-- project_template-ai-review head=${HEAD} model=${MODEL} pr=${PR} repo=${REPO} -->`;
  const body = `## 🤖 AI 首审（advisory）

${text}

${meta}`;

  fs.writeFileSync("review-comment.md", body);
  fs.writeFileSync("review-verdict.txt", verdict);
  console.log(`verdict=${verdict}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
