// LOCAL TEST ONLY. Akamai config v2 (with the pre-scan policy) is active on the
// Akamai STAGING network. Real clients reach staging by pointing DNS at the
// staging edge; workerd can't override DNS, so this relay does it instead:
//   http://127.0.0.1:9413/<path>  ->  https://shield.mourinho-2028.com/<path> via staging edge IP
// In production, set AKAMAI_PRESCAN_URL to https://shield.mourinho-2028.com/prescan directly.
import http from "node:http";
import https from "node:https";

const HOST = "shield.mourinho-2028.com";
const STAGING_IP = process.env.AKAMAI_STAGING_IP || "23.50.49.11";

http
  .createServer((req, res) => {
    const up = https.request(
      { host: STAGING_IP, servername: HOST, port: 443, method: req.method, path: req.url,
        headers: { ...req.headers, host: HOST } },
      (upRes) => {
        console.log(`[relay] ${req.method} ${req.url} -> akamai staging ${upRes.statusCode} (x-akamai-staging: ${upRes.headers["x-akamai-staging"] ?? "-"})`);
        res.writeHead(upRes.statusCode, upRes.headers);
        upRes.pipe(res);
      },
    );
    up.on("error", (e) => { res.writeHead(502); res.end(String(e)); });
    req.pipe(up);
  })
  .listen(9413, "127.0.0.1", () => console.log("[relay] listening on http://127.0.0.1:9413 ->", STAGING_IP));
