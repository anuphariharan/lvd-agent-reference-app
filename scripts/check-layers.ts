// Not part of the app, so it sits outside the layers: it reads src/ and judges it.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { SyntaxKind, type Node, type StringLiteral } from "typescript/ast";
import { API } from "typescript/sync";

export interface Violation {
  rule: string;
  file: string;
  message: string;
}

const LAYERS = ["schema", "utils", "resources", "tools", "api", "mcp", "skills", "agents", "ui"];
const ROOT_FILE = "main.ts"; // composition root: may import any layer, nothing imports it
const SERVER_SDKS = ["@anthropic-ai/", "openai", "node:sqlite"];

const label = (layer: number) => `L${layer} ${LAYERS[layer - 1]}`;
const layerOf = (file: string) => Number(/^l([1-9])-/.exec(file)?.[1] ?? 0);
const isContract = (file: string) => /^l[5-8]-[a-z]+\/contract\//.test(file);
const featureOf = (file: string) => /^l9-ui\/features\/([^/]+)\//.exec(file)?.[1];

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? listFiles(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

/** Every string that names a module: import, export from, import(), require, import types. */
function specifiers(node: Node, found: string[] = []): string[] {
  if (node.kind === SyntaxKind.StringLiteral) {
    const parent = node.parent.kind;
    if (
      parent === SyntaxKind.ImportDeclaration ||
      parent === SyntaxKind.ExportDeclaration ||
      parent === SyntaxKind.ExternalModuleReference ||
      parent === SyntaxKind.LiteralType && node.parent.parent.kind === SyntaxKind.ImportType ||
      parent === SyntaxKind.CallExpression && /^(import|require)\s*\(/.test(node.parent.getText())
    ) {
      found.push((node as StringLiteral).text);
    }
  }
  node.forEachChild((child) => void specifiers(child, found));
  return found;
}

/** Returns a path relative to src/, or undefined for a package import. */
function resolveImport(src: string, from: string, spec: string): string | undefined {
  const alias = /^@([a-z]+)\/(.*)$/.exec(spec);
  const index = alias ? LAYERS.indexOf(alias[1]!) : -1;
  let base: string;
  if (index >= 0) base = join(src, `l${index + 1}-${LAYERS[index]}`, alias![2]!);
  else if (spec.startsWith(".")) base = resolve(dirname(join(src, from)), spec);
  else return undefined;

  const candidates = [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")];
  const hit = candidates.find((path) => existsSync(path) && statSync(path).isFile()) ?? base;
  return relative(src, hit).split(sep).join("/");
}

function judge(from: string, spec: string, to: string | undefined): [rule: string, message: string][] {
  const found: [string, string][] = [];
  const source = layerOf(from);

  if (to === undefined) {
    if (source !== 3 && from !== ROOT_FILE && SERVER_SDKS.some((sdk) => spec.startsWith(sdk)))
      found.push(["vendor-sdk", `"${spec}" may only be imported in L3 resources, so vendor types stay there`]);
    if (source === 1 && spec !== "zod")
      found.push(["schema-dependency", `L1 schema may import only zod, not "${spec}"`]);
    if (source === 2 && spec.startsWith("node:"))
      found.push(["server-api-in-utils", `L2 utils ships to the browser and does no I/O, so it cannot import "${spec}"`]);
    return found;
  }

  if (to === ROOT_FILE) return [["root-import", `nothing may import ${ROOT_FILE}, the composition root`]];
  if (from === ROOT_FILE) return found;
  const target = layerOf(to);
  if (!target) return [["no-layer", `"${spec}" points outside the layers`]];

  if (target > source)
    found.push(["upward-import", `${label(source)} may not import ${label(target)}, a higher layer`]);
  if (source === 4 && target === 4)
    found.push(["A5", "a tool never imports another tool. Move shared logic down, or let the caller sequence them"]);
  if (source === 9 && target > 2 && target < 9 && !isContract(to))
    found.push(["A6", `the UI may not import ${label(target)}. Allowed: L1, L2 and published contracts of L5 to L8`]);
  if (source === 8 && target === 4)
    found.push(["agents-use-mcp", "agents invoke tools through the MCP layer, never directly"]);
  if (isContract(from) && target > 2 && !isContract(to))
    found.push(["contract-leak", "a published contract may import only L1, L2 and other contracts"]);
  const [mine, theirs] = [featureOf(from), featureOf(to)];
  if (mine && theirs && mine !== theirs)
    found.push(["ui-cross-feature", `UI feature "${mine}" may not import feature "${theirs}". Compose them above`]);
  return found;
}

function findCycles(graph: Map<string, string[]>): string[][] {
  const done = new Set<string>();
  const stack: string[] = [];
  const cycles: string[][] = [];
  const visit = (file: string) => {
    if (stack.includes(file)) return void cycles.push([...stack.slice(stack.indexOf(file)), file]);
    if (done.has(file)) return;
    stack.push(file);
    graph.get(file)?.forEach(visit);
    stack.pop();
    done.add(file);
  };
  [...graph.keys()].forEach(visit);
  return cycles;
}

export function checkLayers(projectDir: string): Violation[] {
  const src = join(resolve(projectDir), "src");
  const violations: Violation[] = [];
  const graph = new Map<string, string[]>();
  const api = new API({ cwd: projectDir });

  try {
    for (const path of listFiles(src)) {
      const file = relative(src, path).split(sep).join("/");
      const report = (rule: string, message: string) => violations.push({ rule, file: `src/${file}`, message });

      if (layerOf(file) === 7 && !file.endsWith(".md")) {
        report("skills-are-documents", "L7 holds Markdown only. Skills never import or run anything");
        continue;
      }
      if (!/\.[cm]?[tj]sx?$/.test(file)) continue;
      if (file !== ROOT_FILE && !layerOf(file)) report("no-layer", "every source file belongs in a layer folder");

      const { sourceFile } = api.createSourceFile(path, readFileSync(path, "utf8"));
      const edges: string[] = [];
      for (const spec of specifiers(sourceFile)) {
        const to = resolveImport(src, file, spec);
        if (to !== undefined) edges.push(to);
        for (const [rule, message] of judge(file, spec, to)) report(rule, `imports "${spec}": ${message}`);
      }
      graph.set(file, edges);
    }
  } finally {
    api.close();
  }

  for (const cycle of findCycles(graph))
    violations.push({ rule: "no-cycles", file: `src/${cycle[0]}`, message: `import loop: ${cycle.join(" -> ")}` });
  return violations;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const violations = checkLayers(process.cwd());
  for (const v of violations) console.error(`${v.file}\n  [${v.rule}] ${v.message}\n`);
  if (violations.length) {
    console.error(`Layer check failed: ${violations.length} violation(s).`);
    process.exitCode = 1;
  } else console.log("Layer check passed.");
}
