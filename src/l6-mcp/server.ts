// L6: the MCP server, built per member session.
import { McpServer } from "@modelcontextprotocol/server";
import type { Library } from "@resources/library";
import { authenticateAgent } from "./agent-auth";
import { registerTools } from "./tool-definitions";

export function createLibraryMcpServer(library: Library, token: string): McpServer {
  const memberId = authenticateAgent(library, token);
  const server = new McpServer({ name: "lending-desk", version: "0.1.0" });
  registerTools(server, library, memberId);
  return server;
}
