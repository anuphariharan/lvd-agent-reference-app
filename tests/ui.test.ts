import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { askAgent } from "@ui/services/agent-client";

test("the agent client reassembles events split across chunks", async () => {
  const chunks = ['{"type":"mess', 'age","text":"hi"}\n{"type":"run.completed"}\n'];
  const body = new ReadableStream({
    start(c) {
      chunks.forEach((chunk) => c.enqueue(new TextEncoder().encode(chunk)));
      c.close();
    },
  });
  mock.method(globalThis, "fetch", async () => new Response(body));
  const events = await Array.fromAsync(askAgent("t", "hello"));
  assert.deepEqual(events.map((e) => e.type), ["message", "run.completed"]);
});
