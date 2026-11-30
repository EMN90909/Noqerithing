import { existsSync, readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const required = [
  "src/porta.noqeri",
  "src/porta_types.noqeri",
  "src/porta_analyze.noqeri",
  "src/porta_language.noqeri",
  "src/porta_convert.noqeri",
  "src/porta_nqon.noqeri",
  "src/porta_record.noqeri",
  "src/porta_diff.noqeri",
  "src/porta_bridge.noqeri",
  "src/porta_front_door.noqeri",
  "src/porta_gate.noqeri",
  "src/porta_lift.noqeri",
  "src/porta_mcp.noqeri",
  "src/porta_cli.noqeri",
  "tests/porta_smoke.noqeri",
  "tests/porta_engine.noqeri",
  "tests/porta_complete.noqeri",
  "tests/porta_conversion.noqeri",
  "scripts/porta-agent.mjs",
  "templates/porta_abi.h",
];
for (const relative of required) {
  if (!existsSync(join(root, relative))) throw new Error(`missing Porta file: ${relative}`);
}

for (const language of ["python", "typescript", "react", "golang", "rust", "zig", "html", "nextjs", "nodejs", "javascript", "sveltekit", "vue", "css"]) {
  const directory = join(root, "templates", language);
  const contractOnly = ["html", "css", "vue"].includes(language);
  const files = readdirSync(directory).filter(file => contractOnly ? (file.includes("porta_contract") || file.includes("porta_bridge")) : file.includes("porta_bridge"));
  if (files.length !== 1) throw new Error(`missing ${language} bridge template`);
  const source = readFileSync(join(directory, files[0]), "utf8");
  if (!contractOnly && !source.includes("noqeri_free") && !(language === "react" && source.includes("callPorta")) && !(language === "nextjs" && source.includes("callPorta")) && !(language === "sveltekit" && source.includes("callPorta")) && !(language === "javascript" && source.includes("callPorta"))) {
    throw new Error(`${language} bridge does not release ABI memory`);
  }
}

const compiler = process.env.NOQERI_COMPILER;
if (compiler) {
  for (const test of ["tests/porta_smoke.noqeri", "tests/porta_engine.noqeri", "tests/porta_complete.noqeri", "tests/porta_conversion.noqeri"]) {
    for (const command of ["check", "run"]) {
      const result = spawnSync(compiler, [command, join(root, test)], { encoding: "utf8" });
      process.stdout.write(result.stdout ?? "");
      process.stderr.write(result.stderr ?? "");
      if (result.status !== 0) throw new Error(`Noqeri ${command} failed for ${test}`);
    }
  }
} else {
  console.log("PORTA_COMPILER_SKIPPED (set NOQERI_COMPILER for native verification)");
}

console.log("PORTA_TEST_PASS");
