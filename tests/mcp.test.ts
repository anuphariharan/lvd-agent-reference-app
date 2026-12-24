import assert from "node:assert/strict";
import { test } from "node:test";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { createLibraryMcpServer } from "@mcp/server";
import { openLibrary } from "@resources/library";

async function connect(token: string) {
  const server = createLibraryMcpServer(openLibrary(), token);
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test", version: "0" });
  await server.connect(serverSide);
  await client.connect(clientSide);
  return client;
}

const textOf = (result: { content: unknown }) => (result.content as { text: string }[])[0]!.text;

test("publishes three tools, none of which takes a member id", async () => {
  const { tools } = await (await connect("demo-robin")).listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ["get_fees", "list_loans", "renew_loan"]);
  assert.ok(!JSON.stringify(tools.map((t) => t.inputSchema)).includes("member"));
});

test("calls reach the tool for the signed-in member", async () => {
  const client = await connect("demo-sam");
  const result = await client.callTool({ name: "renew_loan", arguments: { loanId: "loan-5" } });
  assert.equal(JSON.parse(textOf(result)).reason, "fees_owed");
});

test("rejects bad input and unknown tokens", async () => {
  const client = await connect("demo-robin");
  const result = await client.callTool({ name: "renew_loan", arguments: {} });
  assert.equal(result.isError, true);
  await assert.rejects(connect("nope"), /Unknown agent token/);
});
