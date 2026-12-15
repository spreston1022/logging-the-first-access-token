## Zuplo API

This is a Zuplo API that was created with
[`create-zuplo-api`](https://zuplo.com/docs).

## Experiment: logging IdP claims at token issuance (MCP OAuth policy)

**Question:** With `McpOAuthInboundPolicy`, where the gateway handles login with our IdP and issues its own token, can we log the user's claims when that token is issued?

**Answer:** No. The gateway gets the claims from the IdP inside its own login code, and no policy or hook can reach them. Afterwards `request.user.data` keeps only the subject ID plus one merged roles/groups list; email, name and custom claims are dropped.

### What's in this repo

- `scripts/mock-idp.mjs`: local OIDC IdP (port 9411) that issues signed ID tokens with custom claims (email, groups, roles, tenant_id).
- `scripts/run-oauth-flow.mjs`: drives the MCP client's side of the login (register, authorize, IdP, callback, token, `/mcp`).
- `modules/zuplo.runtime.ts`: hooks that log every `/oauth*`, `/.well-known*` and `/mcp` request and dump the `/oauth/token` response.
- `modules/log-user-claims.ts`: policy that logs `request.user` on the protected `/mcp` route.

### Run it

```bash
cp .env.example .env
node scripts/mock-idp.mjs     # terminal 1
npm run dev                   # terminal 2
```

Then, in a third terminal:

```bash
# Hooks fire on normal routes:
curl -X POST http://127.0.0.1:9000/mcp
# OAuth token route (look for "hook":"onRequest" / "onResponseSendingFinal" in the gateway logs):
curl -X POST http://127.0.0.1:9000/oauth/token -d grant_type=authorization_code
```

`zuplo.runtime.ts` sets `new McpGatewayPlugin({ basePath: "/" })`, which mounts the OAuth routes at `/oauth/*` so the hooks run on them. Remove the option to see the default (`/__zuplo/oauth/*`), where the hooks never fire.

The token response has no claims: only an opaque access token, expiry, scope and a refresh token.

### Full login

The gateway keeps OAuth state in a Zuplo storage bucket, so link the repo to a Zuplo project first:

```bash
npx zuplo login
npx zuplo link --account <account> --project logging-the-first-access-token --environment <deployment-name>
```

`.env.example` sets `__TEST_ONLY_MCP_GATEWAY_ALLOW_HTTP_LOOPBACK_IDP=1`, a test-only runtime flag that lets the gateway call the loopback mock IdP. Without it the gateway requires a public https IdP. It only relaxes that host check.

Then, with the mock IdP and `npm run dev` running:

```bash
node scripts/run-oauth-flow.mjs
```

What the logs show:

```
[idp] issuing id_token for sub=user-jane-001 with claims: {"email":"jane.doe@example.com","name":"Jane Doe","groups":["engineering","mcp-users"],"roles":["admin"],"tenant_id":"tenant-123","department":"platform"}

[POST /oauth/token] {"hook":"onResponseSendingFinal","status":200,"tokenResponse":{"access_token":"lCNBLwq4bJLO...","token_type":"Bearer","expires_in":900,"refresh_token":"<redacted>","scope":"mcp:tools","resource":"..."},"accessTokenLooksLikeJwt":false}

[POST /mcp] {"event":"id_token_claims_on_request_user","sub":"http://127.0.0.1:9411|user-jane-001","claimsOnRequestUser":{"email":"MISSING","name":"MISSING","groups":"MISSING","roles":["admin","engineering","mcp-users"],"tenant_id":"MISSING","department":"MISSING"}}
```

- The IdP issues an ID token with `email` and custom claims (`tenant_id`, `department`).
- The `/oauth/token` response the hook sees has no claims, only an opaque access token.
- On the first MCP request, `request.user` has `sub` and `roles` (the IdP's `roles` and `groups` merged). `email`, `name` and the custom claims are missing.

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
