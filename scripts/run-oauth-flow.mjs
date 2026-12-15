// Drives the MCP client side of the gateway OAuth flow end to end (DCR -> authorize -> IdP -> callback -> token -> /mcp).
import crypto from "node:crypto";
const GW = process.env.GW ?? "http://127.0.0.1:9000";
const REDIRECT = "http://127.0.0.1:33418/callback";
const jar = new Map();
const b64u = (b) => Buffer.from(b).toString("base64url");

async function req(url, init = {}) {
  const headers = new Headers(init.headers);
  const u = new URL(url);
  if (u.origin === new URL(GW).origin && jar.size) headers.set("cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
  const res = await fetch(url, { ...init, headers, redirect: "manual" });
  for (const c of res.headers.getSetCookie?.() ?? []) { const [kv] = c.split(";"); const i = kv.indexOf("="); jar.set(kv.slice(0, i), kv.slice(i + 1)); }
  console.log(`${init.method ?? "GET"} ${u.pathname} -> ${res.status}${res.headers.get("location") ? " -> " + res.headers.get("location").slice(0, 120) : ""}`);
  return res;
}

// Discover the gateway's OAuth endpoints (works with any McpGatewayPlugin basePath).
const meta = await (await fetch(`${GW}/.well-known/oauth-authorization-server`)).json();
const reg = await (await req(meta.registration_endpoint, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ client_name: "claims-test", redirect_uris: [REDIRECT], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" }) })).json();
const clientId = reg.client_id;
const verifier = b64u(crypto.randomBytes(32));
const challenge = b64u(crypto.createHash("sha256").update(verifier).digest());
const resource = `${GW}/mcp`;
const auth = new URL(meta.authorization_endpoint);
Object.entries({ response_type: "code", client_id: clientId, redirect_uri: REDIRECT, code_challenge: challenge, code_challenge_method: "S256", state: "xyz", scope: "mcp:tools", resource }).forEach(([k, v]) => auth.searchParams.set(k, v));

let url = auth.toString(), res, code;
for (let i = 0; i < 10; i++) {
  if (url.startsWith(REDIRECT)) { code = new URL(url).searchParams.get("code"); break; }
  res = await req(url);
  const loc = res.headers.get("location");
  if (loc) { url = new URL(loc, url).toString(); continue; }
  const html = await res.text();
  // Consent / setup page: submit its form if there is one.
  const form = html.match(/<form[^>]*action="([^"]*)"[^>]*>([\s\S]*?)<\/form>/i);
  if (!form) { console.log(html.slice(0, 1500)); throw new Error("stuck: no redirect and no form"); }
  const fields = new URLSearchParams();
  for (const m of form[2].matchAll(/<(?:input|button)[^>]*name="([^"]+)"[^>]*value="([^"]*)"/gi)) fields.append(m[1], m[2].replaceAll("&amp;", "&"));
  console.log("  submitting form fields:", [...fields.keys()]);
  res = await req(new URL(form[1].replaceAll("&amp;", "&"), url).toString(), { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: fields.toString() });
  const l2 = res.headers.get("location");
  if (!l2) { console.log((await res.text()).slice(0, 1500)); throw new Error("form post did not redirect"); }
  url = new URL(l2, url).toString();
}
if (!code) throw new Error("no code");
const tok = await (await req(meta.token_endpoint, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: REDIRECT, client_id: clientId, code_verifier: verifier, resource }).toString() })).json();
console.log("\n[client] gateway token response:", JSON.stringify(tok));
console.log("[client] access_token is a JWT?", String(tok.access_token).split(".").length === 3);
const mcp = await req(`${GW}/mcp`, { method: "POST", headers: { authorization: `Bearer ${tok.access_token}`, "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }) });
console.log("[client] /mcp status:", mcp.status);
