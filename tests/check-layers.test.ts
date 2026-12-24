import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { checkLayers } from "../scripts/check-layers";

function rulesBrokenBy(files: Record<string, string>): string[] {
  const dir = mkdtempSync(join(tmpdir(), "lvd-"));
  try {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, "src", path)), { recursive: true });
      writeFileSync(join(dir, "src", path), text);
    }
    return [...new Set(checkLayers(dir).map((v) => v.rule))].sort();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const empty = "export const x = 1;";
const bad: [rule: string, files: Record<string, string>][] = [
  ["upward-import", { "l2-utils/a.ts": `import "@tools/b";`, "l4-tools/b.ts": empty }],
  ["A5", { "l4-tools/a.ts": `import "./b";`, "l4-tools/b.ts": empty }],
  ["A6", { "l9-ui/a.ts": `import "@resources/b";`, "l3-resources/b.ts": empty }],
  ["agents-use-mcp", { "l8-agents/a.ts": `import "@tools/b";`, "l4-tools/b.ts": empty }],
  ["skills-are-documents", { "l7-skills/a.ts": empty }],
  ["vendor-sdk", { "l4-tools/a.ts": `import "@anthropic-ai/sdk";` }],
  ["schema-dependency", { "l1-schema/a.ts": `import "react";` }],
  ["server-api-in-utils", { "l2-utils/a.ts": `import "node:fs";` }],
  ["contract-leak", { "l5-api/contract/a.ts": `import "@tools/b";`, "l4-tools/b.ts": empty }],
  ["ui-cross-feature", { "l9-ui/features/x/a.ts": `import "../y/b";`, "l9-ui/features/y/b.ts": empty }],
  ["no-cycles", { "l2-utils/a.ts": `import "./b";`, "l2-utils/b.ts": `import "./a";` }],
  ["root-import", { "l8-agents/a.ts": `import "../main";`, "main.ts": empty }],
  ["no-layer", { "helpers/a.ts": empty }],
];

for (const [rule, files] of bad) {
  test(`catches ${rule}`, () => assert.deepEqual(rulesBrokenBy(files), [rule]));
}

test("catches every way of naming a module", () => {
  for (const statement of [
    `import type { x } from "@tools/b";`,
    `export * from "@tools/b";`,
    `export const load = () => import("@tools/b");`,
    `export type T = import("@tools/b").T;`,
    `const b = require("@tools/b");`,
  ]) {
    assert.deepEqual(rulesBrokenBy({ "l2-utils/a.ts": statement, "l4-tools/b.ts": empty }), ["upward-import"], statement);
  }
});

test("accepts downward imports, contracts and ordinary strings", () => {
  assert.deepEqual(
    rulesBrokenBy({
      "l1-schema/a.ts": `import "zod";`,
      "l2-utils/b.ts": `import "@schema/a"; export const note = "@tools/c";`,
      "l9-ui/c.tsx": `import "@utils/b"; import "@api/contract/d";`,
      "l5-api/contract/d.ts": `import "@schema/a";`,
    }),
    [],
  );
});
