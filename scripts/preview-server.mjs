/**
 * Nyra preview server — serves the exported Expo web build (dist/) AND
 * proxies /api/* to the nyra-brain backend, same origin, so the browser build
 * works with zero CORS configuration (the backend is untouched).
 *
 *   node scripts/preview-server.mjs          # PORT=3000 NYRA_API_ORIGIN=https://nyra-brain.vercel.app
 */

import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(HERE, "..", "dist");
const API_ORIGIN = process.env.NYRA_API_ORIGIN || "https://nyra-brain.vercel.app";
const PORT = Number(process.env.PORT || 3000);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".map": "application/json",
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://local");

    // ---- same-origin API proxy ----
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      const target = `${API_ORIGIN}${url.pathname}${url.search}`;
      const chunks = [];
      for await (const ch of req) chunks.push(ch);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const upstream = await fetch(target, {
        method: req.method,
        headers: { "content-type": "application/json" },
        body: ["GET", "HEAD"].includes(req.method) ? undefined : body,
      });
      const text = await upstream.text();
      res.writeHead(upstream.status, {
        "content-type": upstream.headers.get("content-type") || "application/json",
      });
      res.end(text);
      return;
    }

    // ---- static files with SPA fallback ----
    let p = decodeURIComponent(url.pathname);
    if (p === "/") p = "/index.html";
    const file = path.join(DIST, p);
    if (!file.startsWith(DIST)) {
      res.writeHead(403);
      res.end("forbidden");
      return;
    }
    try {
      const data = await readFile(file);
      res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    } catch {
      const index = await readFile(path.join(DIST, "index.html"));
      res.writeHead(200, { "content-type": MIME[".html"] });
      res.end(index);
    }
  } catch (e) {
    res.writeHead(500, { "content-type": "text/plain" });
    res.end(`preview server error: ${e && e.message}`);
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Nyra preview: http://0.0.0.0:${PORT}  (API proxy → ${API_ORIGIN})`);
});
