// L3: the one file that knows Anthropic's SDK. Changing provider starts and ends here.
import Anthropic from "@anthropic-ai/sdk";
import type { LlmClient, LlmMessage } from "./llm-client";

function toVendor(message: LlmMessage): Anthropic.Beta.Messages.BetaMessageParam {
  if (message.role === "user") return { role: "user", content: message.text };
  if (message.role === "assistant")
    // The full content, thinking blocks included, must go back unchanged.
    return { role: "assistant", content: message.replay as Anthropic.Beta.Messages.BetaContentBlockParam[] };
  return {
    role: "user",
    content: message.results.map((r) => ({
      type: "tool_result",
      tool_use_id: r.callId,
      content: r.content,
      is_error: r.isError,
    })),
  };
}

export function createAnthropicLlm(model = "claude-opus-5-6", client = new Anthropic()): LlmClient {
  return {
    async complete({ system, tools, messages }) {
      const response = await client.beta.messages.create({
        model,
        max_tokens: 16000,
        system,
        thinking: { type: "adaptive" },
        output_config: { effort: "low" },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        tools: tools.map((t) => ({
          name: t.name,
          description: t.description,
          input_schema: t.inputSchema as Anthropic.Beta.Messages.BetaTool.InputSchema,
        })),
        messages: messages.map(toVendor),
      });
      if (response.stop_reason !== "end_turn" && response.stop_reason !== "tool_use")
        throw new Error(`The model stopped early (${response.stop_reason}).`);

      return {
        text: response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""),
        toolCalls: response.content.flatMap((b) =>
          b.type === "tool_use" ? [{ id: b.id, name: b.name, input: b.input as Record<string, unknown> }] : [],
        ),
        replay: response.content,
      };
    },
  };
}
