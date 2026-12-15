import type { ZuploContext, ZuploRequest } from "@zuplo/runtime";

/**
 * Runs on the protected /mcp route, right after the MCP OAuth policy.
 *
 * The IdP's ID token contains: sub, email, name, roles, groups, tenant_id, department.
 * This policy logs which of those claims reach our code (request.user) and which
 * the gateway dropped when it swapped the ID token for its own access token.
 */
const DROPPED_CANDIDATES = ["email", "name", "tenant_id", "department"];

export default async function (request: ZuploRequest, context: ZuploContext) {
  const data = (request.user?.data ?? {}) as Record<string, unknown>;

  const canLog = {
    sub: request.user?.sub,
    // The gateway merges the IdP's roles, role, groups, permissions and
    // https://zuplo.com/roles claims into this one list.
    rolesAndGroups: data.roles,
  };

  const cannotLog = Object.fromEntries(
    DROPPED_CANDIDATES.map((claim) => [claim, claim in data ? data[claim] : "NOT AVAILABLE (dropped by gateway)"]),
  );

  context.log.info({ event: "mcp_identity_claims", canLog, cannotLog });
  return request;
}
