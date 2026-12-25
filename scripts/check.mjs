import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const bin = (pkg, file) => join(root, "node_modules", pkg, file);

const PRETTIER_EXT =
  /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|json|jsonc|md|mdx|css|scss|html|yml|yaml)$/i;
const ESLINT_EXT = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/i;

function runStep(label, args) {
  console.log(`\n▶ ${label}`);
  const started = Date.now();
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    stdio: "inherit",
  });
  const ok = result.status === 0;
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`${ok ? "✓" : "✗"} ${label} — ${seconds} с`);
  return ok;
}

function gitFiles() {
  const result = spawnSync("git", ["ls-files", "-z"], {
    cwd: root,
    encoding: "utf8",
  });
  if (result.status !== 0) {
    console.error("git ls-files завершился ошибкой");
    return null;
  }
  return result.stdout.split("\0").filter(Boolean);
}

const files =
  gitFiles()?.filter((file) => existsSync(join(root, file))) ?? null;

const steps = [];
let allOk = files !== null;

if (files !== null) {
  const prettierFiles = files.filter((file) => PRETTIER_EXT.test(file));
  const eslintFiles = files.filter((file) => ESLINT_EXT.test(file));

  const checks = [
    [
      "prettier --check",
      [bin("prettier", "bin/prettier.cjs"), "--check", ...prettierFiles],
    ],
    ["eslint", [bin("eslint", "bin/eslint.js"), ...eslintFiles]],
    ["next typegen", [bin("next", "dist/bin/next"), "typegen"]],
    ["tsc --noEmit", [bin("typescript", "bin/tsc"), "--noEmit"]],
    ["vitest run", [bin("vitest", "vitest.mjs"), "run"]],
  ];

  for (const [label, args] of checks) {
    const ok = runStep(label, args);
    steps.push({ name: label, ok });
    if (!ok) allOk = false;
  }
}

const status = {
  status: allOk ? "green" : "red",
  time: new Date().toISOString(),
  steps,
};
writeFileSync(
  join(root, ".check-status.json"),
  JSON.stringify(status, null, 2) + "\n",
);
console.log(`\nПроверка: ${allOk ? "зелёная" : "красная"}`);
process.exit(allOk ? 0 : 1);
