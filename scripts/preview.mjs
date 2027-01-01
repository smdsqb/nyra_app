/**
 * Browser preview for the exported web build: serves `dist/` and proxies
 * /api to the brain on the SAME origin, so the web bundle can talk to the
 * brain without CORS. The brain itself is never modified.
 *
 *   npx expo export --platform web   (or: npm run web:export)
 *   npm run preview                  -> http://localhost:4173
 *
 * NYRA_API_ORIGIN overrides the brain (default: the production deployment).
 */

import { createServer } from "node:http";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const PORT = Number(process.env.PORT || 4173);
const API_ORIGIN = (process.env.NYRA_API_ORIGIN || "https://nyra-brain.vercel.app").replace(/\/+$/, "");
const DIST = new URL("../dist/", import.meta.url).pathname;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".map": "application/json",
  ".txt": "text/plain; charset=utf-8",
};

function proxyApi(req, res) {
  const target = new URL(req.url, API_ORIGIN);
  const send = target.protocol === "https:" ? httpsRequest : httpRequest;
  const upstream = send(
    {
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port || (target.protocol === "https:" ? 443 : 80),
      path: target.pathname + target.search,
      method: req.method,
      headers: { ...req.headers, host: target.host },
    },
    (up) => {
      res.writeHead(up.statusCode ?? 502, up.headers);
      up.pipe(res);
    },
  );
  upstream.on("error", () => {
    res.writeHead(502, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Cannot reach Nyra right now" }));
  });
  req.pipe(upstream);
}

const server = createServer(async (req, res) => {
  if (req.url?.startsWith("/api/")) {
    proxyApi(req, res);
    return;
  }
  const safe = normalize(decodeURIComponent(req.url ?? "/")).replace(/^(\.\.[/\\])+/, "");
  let filePath = join(DIST, safe === "/" ? "index.html" : safe);
  if (!filePath.startsWith(DIST)) filePath = join(DIST, "index.html");
  try {
    const data = await readFile(filePath);
    res.writeHead(200, { "Content-Type": MIME[extname(filePath)] ?? "application/octet-stream" });
    res.end(data);
  } catch {
    try {
      const fallback = await readFile(join(DIST, "index.html"));
      res.writeHead(200, { "Content-Type": MIME[".html"] });
      res.end(fallback);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("No web build found. Run: npm run web:export");
    }
  }
});

server.listen(PORT, () => {
  console.log(`Nyra Companion preview:  http://localhost:${PORT}`);
  console.log(`Proxying /api requests to: ${API_ORIGIN}`);
});
