import { spawnSync } from "node:child_process";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const quick = process.argv.includes("--quick");

const checks = [
  {
    name: "Frontend formatting (Prettier)",
    command: npm,
    args: ["run", "check:format:frontend"],
  },
  {
    name: "Backend formatting (ruff format)",
    command: "uv",
    args: ["run", "--directory", "backend", "ruff", "format", "--check", "."],
  },
  {
    name: "Frontend lint and complexity (ESLint)",
    command: npm,
    args: ["run", "lint:frontend"],
  },
  {
    name: "Backend lint and complexity (ruff check)",
    command: "uv",
    args: ["run", "--directory", "backend", "ruff", "check", "."],
  },
  {
    name: "Frontend types (tsc)",
    command: npm,
    args: ["run", "typecheck:frontend"],
  },
  {
    name: "Backend types (ty)",
    command: "uv",
    args: ["run", "ty", "check", "backend"],
  },
  {
    name: "Secrets (gitleaks)",
    command: "gitleaks",
    args: ["dir", ".", "--config", ".gitleaks.toml", "--no-banner", "--redact"],
  },
  {
    name: quick ? "Unit tests with coverage" : "Tests with coverage (npm test)",
    command: npm,
    args: quick ? ["run", "test:unit"] : ["test"],
  },
];

let failed = 0;
for (const check of checks) {
  console.log(`\n=== ${check.name} ===`);
  const result = spawnSync(check.command, check.args, {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    failed += 1;
    console.error(`\n=== FAILED: ${check.name} ===`);
  }
}

if (failed > 0) {
  console.error(`\n${failed} check${failed === 1 ? "" : "s"} failed.`);
  process.exit(1);
}

console.log(`\nAll checks passed${quick ? " (quick)" : ""}.`);
