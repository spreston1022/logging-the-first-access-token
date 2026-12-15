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

`node scripts/run-oauth-flow.mjs` runs the whole login, but the gateway's OAuth storage needs `ZUPLO_SERVICE_BUCKET_ID`. Run `npx zuplo login` and `npx zuplo link` against a Zuplo project first; without it, `/oauth/register` returns 500.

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
