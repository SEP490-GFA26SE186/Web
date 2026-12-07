// Proxy giua worker BE va ai/ (mock) cho E2E. Mac dinh chuyen nguyen request.
// Test bat nhanh loi bang POST /__e2e/force { path, code, times }: lan goi `path` tiep theo duoc chen
// `__force` (co che mock-only cua ai/, spec AI §4.3) -> ai/ tra loi gia (vd SAFETY_BLOCKED, PROVIDER_ERROR).
// Khong sua code ai/ hay worker: chi doi AI_SERVICE_URL cua worker sang proxy nay.
import http from "node:http";
import { E2E } from "./config.mjs";

const target = new URL(E2E.aiUrl);
let rules = []; // { path, code, times }

const readRaw = (req) =>
  new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
  });

const server = http.createServer(async (req, res) => {
  const body = await readRaw(req);
  if (req.url === "/__e2e/force" && req.method === "POST") {
    const rule = JSON.parse(body.toString() || "{}");
    rules.push({ times: 1, ...rule });
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ rules }));
  }
  if (req.url === "/__e2e/reset" && req.method === "POST") {
    rules = [];
    res.writeHead(200);
    return res.end("{}");
  }

  let payload = body;
  const rule = req.method === "POST" && rules.find((r) => r.times > 0 && req.url.startsWith(r.path));
  if (rule) {
    rule.times -= 1;
    const json = JSON.parse(body.toString());
    json.__force = rule.code;
    payload = Buffer.from(JSON.stringify(json));
    console.log(`[ai-proxy] ${req.url} <- __force=${rule.code}`);
  }

  const headers = { ...req.headers, host: target.host, "content-length": String(payload.length) };
  const up = http.request(
    { hostname: target.hostname, port: target.port, path: req.url, method: req.method, headers },
    (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    },
  );
  up.on("error", (e) => {
    res.writeHead(502, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: { code: "PROVIDER_ERROR", message: `ai-proxy: ${e.message}` } }));
  });
  up.end(payload);
});

server.listen(E2E.aiProxyPort, () => console.log(`[ai-proxy] :${E2E.aiProxyPort} -> ${E2E.aiUrl}`));
