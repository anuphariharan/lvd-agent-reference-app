// L1: what the agent emits and the UI renders. Shared here so neither imports the other.
import { z } from "zod";

export const ChatRequestSchema = z.object({ message: z.string().trim().min(1).max(500) });

export const AgentEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("message"), text: z.string() }),
  z.object({ type: z.literal("tool.started"), callId: z.string(), toolName: z.string() }),
  z.object({ type: z.literal("tool.finished"), callId: z.string(), ok: z.boolean() }),
  z.object({ type: z.literal("run.completed") }),
  z.object({ type: z.literal("run.failed"), reason: z.string() }),
]);
export type AgentEvent = z.infer<typeof AgentEventSchema>;
