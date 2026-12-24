import assert from "node:assert/strict";
import { test } from "node:test";
import Anthropic from "@anthropic-ai/sdk";
import { createAgent } from "@agents/agent-loop";
import { openLibrary } from "@resources/library";
import { createAnthropicLlm } from "@resources/llm/anthropic-llm";
import type { LlmClient } from "@resources/llm/llm-client";
import type { AgentEvent } from "@schema/agent-events";

async function run(llm: LlmClient) {
  const events: AgentEvent[] = [];
  await createAgent(openLibrary(), llm)("demo-robin", "hello", (e) => events.push(e));
  return events;
}

test("a model that never stops is cut off", async () => {
  const looping: LlmClient = { complete: async () => ({ text: "", toolCalls: [{ id: "1", name: "get_fees", input: {} }] }) };
  assert.equal((await run(looping)).at(-1)?.type, "run.failed");
});

test("the Anthropic adapter maps tool calls and results both ways, without calling out", async () => {
  const sent: any[] = [];
  const replies = [
    { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "get_fees", input: {} }] },
    { stop_reason: "end_turn", content: [{ type: "text", text: "Nothing owed." }] },
  ];
  const fake = { beta: { messages: { create: async (p: unknown) => (sent.push(structuredClone(p)), replies.shift()) } } };
  const events = await run(createAnthropicLlm("test-model", fake as unknown as Anthropic));

  assert.deepEqual(events.map((e) => e.type), ["tool.started", "tool.finished", "message", "run.completed"]);
  assert.equal(sent[0].tools.length, 3);
  assert.equal(sent[1].messages[1].content[0].id, "t1");
  assert.equal(sent[1].messages[2].content[0].tool_use_id, "t1");
});
