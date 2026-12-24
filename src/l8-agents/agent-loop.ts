// L8: chooses and chains tools. It reaches them only through MCP and emits events;
// drawing them is the UI's job.
import { readFileSync } from "node:fs";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { createLibraryMcpServer } from "@mcp/server";
import type { Library } from "@resources/library";
import type { LlmClient, LlmMessage, LlmToolCall } from "@resources/llm/llm-client";
import type { AgentEvent } from "@schema/agent-events";
import { librarian } from "./librarian-config";

/** Skills are read as text, never imported. */
const skills = librarian.skills.map((name) => readFileSync(new URL(`../l7-skills/${name}.md`, import.meta.url), "utf8"));
const system = [librarian.systemPrompt, ...skills].join("\n\n");

async function connect(library: Library, token: string): Promise<Client> {
  const server = createLibraryMcpServer(library, token);
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "librarian", version: "0.1.0" });
  await server.connect(serverSide);
  await client.connect(clientSide);
  return client;
}

async function useTool(client: Client, call: LlmToolCall) {
  const result = await client.callTool({ name: call.name, arguments: call.input });
  const content = result.content.map((part) => (part.type === "text" ? part.text : "")).join("");
  return { callId: call.id, content, isError: result.isError === true };
}

export function createAgent(library: Library, llm: LlmClient) {
  return async (token: string, message: string, emit: (event: AgentEvent) => void): Promise<void> => {
    let client: Client | undefined;
    try {
      client = await connect(library, token);
      const tools = (await client.listTools()).tools.map((t) => ({
        name: t.name,
        description: t.description ?? "",
        inputSchema: t.inputSchema,
      }));
      const messages: LlmMessage[] = [{ role: "user", text: message }];

      for (let step = 0; step < librarian.maxSteps; step++) {
        const reply = await llm.complete({ system, tools, messages });
        messages.push({ role: "assistant", ...reply });
        if (reply.text) emit({ type: "message", text: reply.text });
        if (reply.toolCalls.length === 0) return emit({ type: "run.completed" });

        // One at a time, so the member sees each step and writes never overlap.
        const results = [];
        for (const call of reply.toolCalls) {
          emit({ type: "tool.started", callId: call.id, toolName: call.name });
          const result = await useTool(client, call);
          emit({ type: "tool.finished", callId: call.id, ok: !result.isError });
          results.push(result);
        }
        messages.push({ role: "tool", results });
      }
      emit({ type: "run.failed", reason: "That took too many steps." });
    } catch (error) {
      console.error(error);
      emit({ type: "run.failed", reason: "The assistant could not finish. Please try again." });
    } finally {
      await client?.close();
    }
  };
}
