// Minimal OIDC IdP for local testing. Issues RS256-signed ID tokens with custom claims
// so we can see which claims the Zuplo MCP gateway exposes to user code.
import http from "node:http";
import crypto from "node:crypto";
import { generateKeyPair, exportJWK, SignJWT } from "jose";

const PORT = Number(process.env.IDP_PORT ?? 9411);
const ISSUER = `http://127.0.0.1:${PORT}`;
const { publicKey, privateKey } = await generateKeyPair("RS256");
const jwk = { ...(await exportJWK(publicKey)), kid: "test-key", alg: "RS256", use: "sig" };
const codes = new Map();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, ISSUER);
  console.log(`[idp] ${req.method} ${url.pathname}`);
  if (url.pathname === "/.well-known/openid-configuration") {
    return json(res, { issuer: ISSUER, authorization_endpoint: `${ISSUER}/authorize`, token_endpoint: `${ISSUER}/token`, jwks_uri: `${ISSUER}/jwks` });
  }
  if (url.pathname === "/jwks") return json(res, { keys: [jwk] });
  if (url.pathname === "/authorize") {
    const code = crypto.randomUUID();
    codes.set(code, { nonce: url.searchParams.get("nonce"), clientId: url.searchParams.get("client_id") });
    const back = new URL(url.searchParams.get("redirect_uri"));
    back.searchParams.set("code", code);
    back.searchParams.set("state", url.searchParams.get("state"));
    res.writeHead(302, { location: back.toString() });
    return res.end();
  }
  if (url.pathname === "/token" && req.method === "POST") {
    let body = "";
    for await (const c of req) body += c;
    const p = new URLSearchParams(body);
    const entry = codes.get(p.get("code"));
    if (!entry) return json(res, { error: "invalid_grant" }, 400);
    codes.delete(p.get("code"));
    const claims = {
      nonce: entry.nonce ?? undefined,
      email: "jane.doe@example.com",
      name: "Jane Doe",
      groups: ["engineering", "mcp-users"],
      roles: ["admin"],
      tenant_id: "tenant-123",
      department: "platform",
    };
    console.log("[idp] issuing id_token for sub=user-jane-001 with claims:", JSON.stringify({ ...claims, nonce: undefined }));
    const idToken = await new SignJWT(claims)
      .setProtectedHeader({ alg: "RS256", kid: "test-key" })
      .setIssuer(ISSUER)
      .setSubject("user-jane-001")
      .setAudience(entry.clientId ?? "zuplo-gateway")
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(privateKey);
    return json(res, { id_token: idToken, access_token: "idp-access-token", token_type: "Bearer", expires_in: 3600 });
  }
  json(res, { error: "not_found" }, 404);
});

function json(res, obj, status = 200) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(obj));
}
server.listen(PORT, "127.0.0.1", () => console.log(`[idp] listening on ${ISSUER}`));
