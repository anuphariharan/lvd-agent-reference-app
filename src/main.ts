// Composition root: the one file outside the layers. It connects the pieces and holds
// no logic. Nothing may import it.
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { createServer as createViteServer } from "vite";
import { createAgent } from "@agents/agent-loop";
import { createApiHandler } from "@api/routes";
import { openLibrary } from "@resources/library";
import { createOpenAiLlm } from "@resources/llm/openai-llm";
import { scriptedLlm } from "@resources/llm/scripted-llm";

if (existsSync(".env")) process.loadEnvFile();
const { OPENAI_API_KEY, OPENAI_MODEL = "", PORT = "3000" } = process.env;
const library = openLibrary();
const llm = OPENAI_API_KEY ? createOpenAiLlm(OPENAI_MODEL) : scriptedLlm;
const api = createApiHandler(library, createAgent(library, llm));

const server = createServer();
const vite = await createViteServer({ server: { middlewareMode: true, hmr: { server } }, appType: "spa" });
server.on("request", async (req, res) => {
  try {
    if (!(await api(req, res))) vite.middlewares(req, res);
  } catch (error) {
    console.error(error);
    res.writeHead(500).end();
  }
});
server.listen(Number(PORT), "127.0.0.1", () =>
  console.log(`Lending desk: http://localhost:${PORT} (${OPENAI_API_KEY ? OPENAI_MODEL : "scripted model, no key needed"})`),
);
