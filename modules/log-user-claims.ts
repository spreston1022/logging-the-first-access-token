import type { ZuploContext, ZuploRequest } from "@zuplo/runtime";

// Runs after mcp-oauth-inbound on protected routes. The mock IdP's ID token contains
// email, name, groups, roles, tenant_id and department: log which ones reach request.user.
const ID_TOKEN_CLAIMS = ["email", "name", "groups", "roles", "tenant_id", "department"];

export default async function (request: ZuploRequest, context: ZuploContext) {
  const data = (request.user?.data ?? {}) as Record<string, unknown>;
  const claimsOnRequestUser = Object.fromEntries(ID_TOKEN_CLAIMS.map((c) => [c, data[c] ?? "MISSING"]));
  context.log.info({ event: "id_token_claims_on_request_user", sub: request.user?.sub, claimsOnRequestUser });
  context.log.info({ event: "request_user_full", user: request.user });
  return request;
}
