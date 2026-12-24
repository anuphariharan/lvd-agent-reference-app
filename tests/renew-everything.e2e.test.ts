// End to end: HTTP to agent to MCP to tools to storage, with the scripted model.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { createAgent } from "@agents/agent-loop";
import { createApiHandler } from "@api/routes";
import { openLibrary } from "@resources/library";
import { scriptedLlm } from "@resources/llm/scripted-llm";
import { AgentEventSchema } from "@schema/agent-events";

const library = openLibrary(() => "2026-03-10");
const api = createApiHandler(library, createAgent(library, scriptedLlm));
const server = createServer((req, res) => void api(req, res)).listen(0);
after(() => server.close());

async function ask(message: string, token: string) {
  const res = await fetch(`http://localhost:${(server.address() as AddressInfo).port}/api/chat`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify({ message }),
  });
  const events = (await res.text()).trim().split("\n").map((line) => AgentEventSchema.parse(JSON.parse(line)));
  return {
    last: events.at(-1)!.type,
    tools: events.flatMap((e) => (e.type === "tool.started" ? [e.toolName] : [])),
    text: events.flatMap((e) => (e.type === "message" ? [e.text] : [])).join("\n"),
  };
}

test("Renew everything I can", async () => {
  const { tools, text, last } = await ask("Renew everything I can.", "demo-robin");
  assert.equal(last, "run.completed");
  assert.deepEqual(tools, ["list_loans", "get_fees", "renew_loan", "renew_loan", "renew_loan", "renew_loan"]);
  assert.match(text, /Renewed The Tidewater Almanac, now due 29 Mar/);
  assert.match(text, /Renewed The Clockmaker's Allotment/);
  assert.match(text, /Not renewed: Lanterns for the Orchard\. Another member/);
  assert.match(text, /Not renewed: A Cartographer's Winter\. It has reached/);
  assert.deepEqual(
    library.listLoans("m1").map((l) => [l.id, l.renewalCount]).sort(),
    [["loan-1", 1], ["loan-2", 0], ["loan-3", 2], ["loan-4", 2]],
  );
});

test("Renew everything with fees owed renews nothing", async () => {
  const { text } = await ask("Renew everything I can.", "demo-sam");
  assert.match(text, /Not renewed: Salt and Sparrows\. You owe \$4\.40/);
  assert.equal(library.listLoans("m2")[0]!.renewalCount, 0);
});

test("the other two questions", async () => {
  assert.match((await ask("Which books do I have out?", "demo-robin")).text, /You have 4 books out/);
  assert.match((await ask("Do I owe any late fees?", "demo-sam")).text, /You owe \$4\.40/);
  assert.match((await ask("Do I owe any late fees?", "demo-robin")).text, /don't owe anything/);
});
