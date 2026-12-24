import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { createApiHandler } from "@api/routes";
import { openLibrary } from "@resources/library";

const api = createApiHandler(openLibrary(), async (_token, message, emit) => emit({ type: "message", text: message }));
const server = createServer((req, res) => void api(req, res)).listen(0);
const url = `http://localhost:${(server.address() as AddressInfo).port}`;
after(() => server.close());

const request = (path: string, init: RequestInit = {}, token = "demo-robin") =>
  fetch(url + path, { ...init, headers: { authorization: `Bearer ${token}` } });

test("rejects an unknown token", async () => {
  assert.equal((await request("/api/loans", {}, "nope")).status, 401);
});

test("lists loans and fees for the caller", async () => {
  const { loans } = (await (await request("/api/loans")).json()) as { loans: unknown[] };
  assert.equal(loans.length, 4);
  const fees = (await (await request("/api/fees", {}, "demo-sam")).json()) as { totalCents: number };
  assert.equal(fees.totalCents, 350);
});

test("a refused renewal is a 200 with the reason", async () => {
  const res = await request("/api/loans/loan-2/renew", { method: "POST" });
  assert.equal(res.status, 200);
  assert.equal(((await res.json()) as { reason: string }).reason, "hold");
});

test("validates the chat body and streams events as lines", async () => {
  assert.equal((await request("/api/chat", { method: "POST", body: "{}" })).status, 400);
  const res = await request("/api/chat", { method: "POST", body: JSON.stringify({ message: "hi" }) });
  assert.equal(await res.text(), '{"type":"message","text":"hi"}\n');
});

test("unknown API paths are 404", async () => {
  assert.equal((await request("/api/nope")).status, 404);
});
