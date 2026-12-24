// L3: the one file that knows OpenAI's SDK.
import OpenAI from "openai";
import type { LlmClient, LlmMessage } from "./llm-client";

function toVendor(message: LlmMessage): OpenAI.Chat.ChatCompletionMessageParam[] {
  if (message.role === "user") return [{ role: "user", content: message.text }];
  if (message.role === "assistant") return [message.replay as OpenAI.Chat.ChatCompletionMessageParam];
  return message.results.map((r) => ({ role: "tool", tool_call_id: r.callId, content: r.content }));
}

export function createOpenAiLlm(model: string, client = new OpenAI()): LlmClient {
  return {
    async complete({ system, tools, messages }) {
      const response = await client.chat.completions.create({
        model,
        messages: [{ role: "system", content: system }, ...messages.flatMap(toVendor)],
        tools: tools.map((t) => ({
          type: "function",
          function: { name: t.name, description: t.description, parameters: t.inputSchema },
        })),
      });
      const reply = response.choices[0]!.message;
      return {
        text: reply.content ?? "",
        toolCalls: (reply.tool_calls ?? []).flatMap((c) =>
          c.type === "function" ? [{ id: c.id, name: c.function.name, input: JSON.parse(c.function.arguments) }] : [],
        ),
        replay: reply,
      };
    },
  };
}
