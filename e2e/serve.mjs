// The page in a browser, with the made-up year: `npm run dev`, then http://localhost:5178.
// It gets the same rules as in the app: load what is here, and nothing else.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const POLICY = readFileSync(join(ROOT, "mac/main.swift"), "utf8").match(/static let policy =\s*"([^"]+)"/)[1];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg" };

export function serve(port = 5178) {
  const server = http.createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, "http://localhost").pathname));
    const file = path === "/" ? "/index.html" : path;
    if (file !== "/index.html" && !file.startsWith("/src/")) return res.writeHead(404).end();
    try {
      const body = await readFile(join(ROOT, file));
      res
        .writeHead(200, { "Content-Security-Policy": POLICY, "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" })
        .end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((done) => server.listen(port, "127.0.0.1", () => done(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { port } = (await serve(Number(process.env.PORT) || 5178)).address();
  console.log(`http://localhost:${port}`);
}
