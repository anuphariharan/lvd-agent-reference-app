// L9: reads the agent's event stream. The event shape comes from L1, not from the agent.
import { API } from "@api/contract/api-contract";
import { AgentEventSchema, type AgentEvent } from "@schema/agent-events";
import { call } from "./api-client";

export async function* askAgent(token: string, message: string): AsyncGenerator<AgentEvent> {
  const res = await call(token, API.chat, { method: "POST", body: JSON.stringify({ message }) });
  let buffered = "";
  for await (const chunk of res.body!.pipeThrough(new TextDecoderStream())) {
    buffered += chunk;
    const lines = buffered.split("\n");
    buffered = lines.pop()!;
    for (const line of lines) yield AgentEventSchema.parse(JSON.parse(line));
  }
}
