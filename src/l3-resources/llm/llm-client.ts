// L3: the model is an outside service. These types are ours, so no vendor shape leaks up.
export interface LlmTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface LlmToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface LlmReply {
  text: string;
  toolCalls: LlmToolCall[];
  /** Adapter-private data to hand back unchanged on the next turn. */
  replay?: unknown;
}

export type LlmMessage =
  | { role: "user"; text: string }
  | ({ role: "assistant" } & LlmReply)
  | { role: "tool"; results: { callId: string; content: string; isError: boolean }[] };

export interface LlmClient {
  complete(request: { system: string; tools: LlmTool[]; messages: LlmMessage[] }): Promise<LlmReply>;
}
