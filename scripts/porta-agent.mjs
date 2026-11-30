#!/usr/bin/env node
// Porta's project-facing conversion inventory. It never executes project code
// and never declares a source file converted merely because it was discovered.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, extname, join, relative, resolve } from "node:path";

const ignored = new Set([".git", "node_modules", "dist", "build", ".next", ".svelte-kit", "target", "vendor"]);

function walk(root, current = root, output = []) {
  for (const entry of readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isDirectory()) {
      if (!ignored.has(entry.name)) walk(root, join(current, entry.name), output);
      continue;
    }
    if (entry.isFile()) output.push(relative(root, join(current, entry.name)).replaceAll("\\", "/"));
  }
  return output;
}

function packageSignals(root) {
  const file = join(root, "package.json");
  if (!existsSync(file)) return { next: false, sveltekit: false };
  try {
    const pkg = JSON.parse(readFileSync(file, "utf8"));
    const all = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
    return { next: Boolean(all.next), sveltekit: Boolean(all["@sveltejs/kit"]) };
  } catch {
    return { next: false, sveltekit: false };
  }
}

export function classifyPath(path, signals = {}) {
  const lower = path.toLowerCase();
  const ext = extname(lower);
  const appLike = /(^|\/)(app|pages|src|components|lib|routes|server|api)(\/|$)/.test(lower);
  if ((signals.next && appLike && [".ts", ".tsx", ".js", ".jsx"].includes(ext)) || lower.includes("next.config.")) return "nextjs";
  if ((signals.sveltekit && appLike) || ext === ".svelte" || lower.includes("svelte.config.")) return "sveltekit";
  if (ext === ".tsx" || ext === ".jsx") return "react";
  if (ext === ".py") return "python";
  if (ext === ".rs") return "rust";
  if (ext === ".go") return "golang";
  if (ext === ".zig") return "zig";
  if (ext === ".html" || ext === ".htm") return "html";
  if (ext === ".css" || ext === ".scss" || ext === ".sass") return "css";
  if (ext === ".vue") return "vue";
  if (ext === ".ts") return "typescript";
  if (ext === ".js" || ext === ".mjs" || ext === ".cjs") return "nodejs";
  return null;
}

function roleFor(language, path) {
  if (["html", "css", "react", "vue", "sveltekit"].includes(language)) return "frontend";
  if (language === "nextjs") return "fullstack";
  if (language === "typescript") return /(^|\/)(server|api|backend)(\/|\.)/i.test(path) ? "backend" : "fullstack";
  return "backend";
}

function slug(path) { return path.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase(); }

export function inventoryProject(projectDir) {
  const root = resolve(projectDir);
  const signals = packageSignals(root);
  const units = walk(root).map(path => {
    const language = classifyPath(path, signals);
    if (!language) return null;
    return {
      id: `project.${slug(path)}`,
      path,
      language,
      role: roleFor(language, path),
      state: "legacy",
      kill_switch: "on",
      target: `porta/targets/${slug(path)}.noqeri`,
      recorded_cases: 0,
      parity_cases: 0,
      requires_agent_port: "on",
    };
  }).filter(Boolean);
  return { format: "porta-agent-inventory-v1", project: root, units };
}

function render(inventory) {
  const lines = [
    "format=porta-agent-inventory-v1",
    `project=${inventory.project}`,
    `unit_count=${inventory.units.length}`,
  ];
  inventory.units.forEach((unit, index) => {
    const n = index + 1;
    for (const [key, value] of Object.entries(unit)) lines.push(`unit.${n}.${key}=${value}`);
  });
  return `${lines.join("\n")}\n`;
}

function writePlan(root, inventory) {
  const portaDir = join(root, "porta");
  mkdirSync(portaDir, { recursive: true });
  writeFileSync(join(portaDir, "agent-inventory.nqon"), render(inventory));
  writeFileSync(join(portaDir, "porta.nqon"), `${render(inventory)}migration_state=legacy\nrequires_agent_port=on\n`);
  writeFileSync(join(portaDir, "plan.nqon"), [
    "format=porta-conversion-plan-v1",
    "gate=blocked_until_target_units_exist",
    ...inventory.units.map(unit => `unit=${unit.id}\nsource=${unit.path}\ntarget=${unit.target}\nlanguage=${unit.language}\nrole=${unit.role}\n`),
  ].join(""));
}

function selfTest() {
  const cases = new Map([
    ["app.py", "python"], ["api.ts", "typescript"], ["App.tsx", "react"],
    ["main.rs", "rust"], ["main.go", "golang"], ["main.zig", "zig"],
    ["index.html", "html"], ["next.config.js", "nextjs"], ["app/page.tsx", "nextjs"],
    ["scripts/server.mjs", "nodejs"], ["src/routes/+page.svelte", "sveltekit"],
  ]);
  for (const [path, expected] of cases) if (classifyPath(path, { next: expected === "nextjs", sveltekit: expected === "sveltekit" }) !== expected) return false;
  return true;
}

const [command = "help", project = ".", ...flags] = process.argv.slice(2);
if (command === "--self-test") {
  if (!selfTest()) { console.error("PORTA_AGENT_FAIL"); process.exit(1); }
  console.log("PORTA_AGENT_PASS");
} else if (command === "analyze") {
  const inventory = inventoryProject(project);
  if (flags.includes("--write")) writePlan(resolve(project), inventory);
  console.log(JSON.stringify(inventory, null, 2));
} else {
  console.error("Usage: porta-agent.mjs analyze <project> [--write] | --self-test");
  process.exit(command === "help" ? 0 : 2);
}
