import type { ZuploContext, ZuploRequest } from "@zuplo/runtime";

// Runs after mcp-oauth-inbound on protected routes: logs whatever identity the gateway exposes.
export default async function (request: ZuploRequest, context: ZuploContext) {
  context.log.info({ event: "claims_on_request_user", user: request.user });
  return request;
}
