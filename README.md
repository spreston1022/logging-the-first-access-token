## Zuplo API

This is a Zuplo API that was created with
[`create-zuplo-api`](https://zuplo.com/docs).

## Experiment: which IdP claims can we log with the MCP OAuth policy?

**Question:** With `McpOAuthInboundPolicy`, the gateway handles login with our IdP and issues its own token to MCP clients. Can we log the user's claims from the IdP's ID token (email, name, custom claims)?

**Answer:** Only some of them. The gateway reads the ID token internally and keeps just `sub` plus one merged roles/groups list. Everything else (email, name, custom claims) is dropped before any policy runs, so it can't be logged or used for access control.

| ID token claim | Reaches `request.user`? |
| --- | --- |
| `sub` | Yes, as `request.user.sub` (`<issuer>\|<sub>`) |
| `roles`, `role`, `groups`, `permissions`, `https://zuplo.com/roles` | Yes, merged into `request.user.data.roles` |
| `email`, `name`, any custom claim | No, dropped by the gateway |

### The story, in three log lines

**1. The IdP issues an ID token with email and custom claims** (mock IdP terminal):

```
[idp] issuing id_token for sub=user-jane-001 with claims: {"email":"jane.doe@example.com","name":"Jane Doe","groups":["engineering","mcp-users"],"roles":["admin"],"tenant_id":"tenant-123","department":"platform"}
```

This ID token goes to the gateway only. The gateway calls the IdP itself, inside its built-in `/oauth/callback` route, so no policy or hook can see it.

**2. The gateway gives the MCP client its own token, with no claims** (client terminal):

```
[client] gateway token response: {"access_token":"P_XIBhUTrxovDhr-JzmcIzZA5ALIfNjzFXhvhbPOC2Y","token_type":"Bearer","expires_in":900,"refresh_token":"...","scope":"mcp:tools","resource":"http://127.0.0.1:9000/mcp"}
[client] access_token is a JWT? false
```

**3. Our policy on the MCP route logs what survived** (gateway terminal, from `modules/log-user-claims.ts`):

```
[POST /mcp] {"event":"mcp_identity_claims","canLog":{"sub":"http://127.0.0.1:9411|user-jane-001","rolesAndGroups":["admin","engineering","mcp-users"]},"cannotLog":{"email":"NOT AVAILABLE (dropped by gateway)","name":"NOT AVAILABLE (dropped by gateway)","tenant_id":"NOT AVAILABLE (dropped by gateway)","department":"NOT AVAILABLE (dropped by gateway)"}}
```

`rolesAndGroups` holds `admin` (from `roles`) and `engineering`, `mcp-users` (from `groups`). For RBAC on groups, set `accessControl.groupClaim: "roles"`, because there's no separate `groups` field.

### What's in this repo

- `scripts/mock-idp.mjs`: local OIDC IdP (port 9411) that issues signed ID tokens with email, groups, roles and custom claims.
- `scripts/run-oauth-flow.mjs`: plays the MCP client: registers, logs in through the IdP, gets the gateway token, calls `/mcp`.
- `config/policies.json`: the MCP OAuth policy pointed at the mock IdP, plus the logging policy.
- `modules/log-user-claims.ts`: the policy that logs what can and can't be logged.

### Run it

The gateway keeps OAuth state in a Zuplo storage bucket, so link the repo to a Zuplo project once:

```bash
npx zuplo login
npx zuplo link --account <account> --project logging-the-first-access-token --environment <deployment-name>
cp .env.example .env
```

`.env.example` sets `__TEST_ONLY_MCP_GATEWAY_ALLOW_HTTP_LOOPBACK_IDP=1`, a test-only runtime flag that lets the gateway call the local mock IdP (normally it requires a public https IdP). It only relaxes that host check.

Then, in three terminals:

```bash
node scripts/mock-idp.mjs          # 1. IdP: prints the claims it issues
npm run dev                        # 2. Gateway: prints the mcp_identity_claims line
node scripts/run-oauth-flow.mjs    # 3. Client: prints the gateway token
```

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
```

Open [http://localhost:9000](http://localhost:9000) with your browser to see the
result.

You can start editing the API by modifying `config/routes.oas.json`. The dev
server will automatically reload the API with your changes.

## Debugging

In VS Code, open **Run and Debug**, select **Launch & Attach Zuplo**, and click
the green play button.

For other editors and more details, see the
[debugging guide](https://zuplo.com/docs/articles/local-development-debugging).

## Learn More

To learn more about Zuplo, you can visit the
[Zuplo documentation](https://zuplo.com/docs).

To connect with the community join [Discord](https://discord.zuplo.com).
