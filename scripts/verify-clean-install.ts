#!/usr/bin/env bun
/**
 * One-command clean-install verification.
 *
 * Proves the repository works from a pristine install: wipe node_modules,
 * reinstall with the lockfile frozen, then run the full quality gate and
 * the production build. This is the sequence dependency-affecting changes
 * must pass; before this script it was manual and each step drifted.
 *
 * Deliberately a standalone command (`bun run verify:clean`), not part of
 * `check:changed`: a full reinstall inside the per-commit gate would add
 * minutes to every commit for a check that only matters when dependencies
 * or install wiring change.
 */
import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

function run(label: string, command: string) {
  try {
    execSync(command, { stdio: "inherit" });
    console.log(`${label} PASSED`);
  } catch {
    console.error(`${label} FAILED`);
    process.exit(1);
  }
}

rmSync("node_modules", { recursive: true, force: true });
console.log("node_modules REMOVED");

run("frozen install", "bun install --frozen-lockfile");
run("check", "bun run check");
run("build", "bun run build");

console.log("verify:clean PASSED");
