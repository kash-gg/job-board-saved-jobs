// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { findJob, loadJobs, searchJobs } from "./lib/jobs.js";
import { createSavedStore } from "./lib/saved.js";

const PORT = Number(process.env.PORT ?? 3000);
const savedFile = fileURLToPath(new URL("./saved.json", import.meta.url));

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export function createApp({ savedPath = savedFile } = {}) {
  const saved = createSavedStore(savedPath);
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }
      if (req.method === "GET" && url.pathname === "/api/saved") {
        const [jobs, ids] = await Promise.all([loadJobs(), saved.list()]);
        return sendJson(res, 200, ids.map((id) => findJob(jobs, id)).filter(Boolean));
      }
      if (req.method === "POST" && url.pathname === "/api/saved") {
        let body;
        try {
          body = await readJson(req);
        } catch (err) {
          if (!(err instanceof SyntaxError)) throw err;
          return sendJson(res, 400, { error: "Request body must be valid JSON" });
        }

        const jobId = body?.jobId;
        if (typeof jobId !== "string" || !jobId.trim()) {
          return sendJson(res, 400, { error: "jobId must be a non-empty string" });
        }
        const job = findJob(await loadJobs(), jobId);
        if (!job) return sendJson(res, 404, { error: "Unknown job ID" });

        const added = await saved.setSaved(jobId, true);
        return sendJson(res, added ? 201 : 200, job);
      }
      const savedJob = /^\/api\/saved\/([^/]+)$/.exec(url.pathname);
      if (req.method === "DELETE" && savedJob) {
        let jobId;
        try {
          jobId = decodeURIComponent(savedJob[1]);
        } catch (err) {
          if (!(err instanceof URIError)) throw err;
          return sendJson(res, 400, { error: "Invalid job ID encoding" });
        }
        if (!findJob(await loadJobs(), jobId)) {
          return sendJson(res, 404, { error: "Unknown job ID" });
        }
        await saved.setSaved(jobId, false);
        res.writeHead(204);
        return res.end();
      }
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}
