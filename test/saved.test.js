import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createApp } from "../server.js";

async function temporarySavedPath(t) {
  const dir = await mkdtemp(join(tmpdir(), "job-board-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return join(dir, "saved.json");
}

async function startApp(t, savedPath) {
  const server = createApp({ savedPath }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const close = () => new Promise((resolve, reject) => {
    server.close((err) => err ? reject(err) : resolve());
    server.closeAllConnections();
  });
  t.after(() => server.listening ? close() : undefined);
  const base = `http://127.0.0.1:${server.address().port}/api/saved`;

  return {
    close,
    list: async () => {
      const response = await fetch(base);
      assert.equal(response.status, 200);
      return response.json();
    },
    post: (body) => fetch(base, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    }),
    remove: (jobId) => fetch(`${base}/${jobId}`, { method: "DELETE" }),
  };
}

test("lists no jobs initially, saves one full listing, and removes it", async (t) => {
  const app = await startApp(t, await temporarySavedPath(t));
  assert.deepEqual(await app.list(), []);

  const response = await app.post(JSON.stringify({ jobId: "j2" }));
  assert.equal(response.status, 201);
  const job = await response.json();
  assert.equal(job.id, "j2");
  assert.equal(job.title, "Frontend Developer Intern");
  assert.equal(job.company, "Kite Learning");
  assert.deepEqual(await app.list(), [job]);

  assert.equal((await app.remove("j2")).status, 204);
  assert.deepEqual(await app.list(), []);
  assert.equal((await app.remove("j2")).status, 204);
});

test("keeps one copy per job across concurrent saves", async (t) => {
  const savedPath = await temporarySavedPath(t);
  const app = await startApp(t, savedPath);
  const responses = await Promise.all(
    ["j1", "j2", "j1"].map((jobId) => app.post(JSON.stringify({ jobId }))),
  );
  assert.deepEqual(responses.map((response) => response.status).sort(), [200, 201, 201]);
  assert.deepEqual((await app.list()).map((job) => job.id).sort(), ["j1", "j2"]);
  assert.deepEqual(JSON.parse(await readFile(savedPath, "utf8")).sort(), ["j1", "j2"]);
});

test("returns clear errors for unknown IDs and invalid input", async (t) => {
  const app = await startApp(t, await temporarySavedPath(t));
  const unknown = await app.post(JSON.stringify({ jobId: "missing" }));
  assert.equal(unknown.status, 404);
  assert.deepEqual(await unknown.json(), { error: "Unknown job ID" });

  const missing = await app.post("{}");
  assert.equal(missing.status, 400);
  assert.match((await missing.json()).error, /jobId/);

  const invalidJson = await app.post("{");
  assert.equal(invalidJson.status, 400);
  assert.match((await invalidJson.json()).error, /JSON/);

  const unknownDelete = await app.remove("missing");
  assert.equal(unknownDelete.status, 404);
  assert.deepEqual(await unknownDelete.json(), { error: "Unknown job ID" });
  assert.equal((await app.remove("%ZZ")).status, 400);
  assert.deepEqual(await app.list(), []);
});

test("saves and removals persist after restarting the server", async (t) => {
  const savedPath = await temporarySavedPath(t);
  const first = await startApp(t, savedPath);
  for (const jobId of ["j3", "j4"]) {
    assert.equal((await first.post(JSON.stringify({ jobId }))).status, 201);
  }
  assert.equal((await first.remove("j3")).status, 204);
  await first.close();

  const restarted = await startApp(t, savedPath);
  assert.deepEqual((await restarted.list()).map((job) => job.id), ["j4"]);
});
