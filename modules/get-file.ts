import { environment, ZuploContext, ZuploRequest } from "@zuplo/runtime";

// Steps 2-3: fetch the file from the 3rd-party API. Defaults to this gateway's
// own mock route so the demo works without any env vars.
export default async function (request: ZuploRequest, context: ZuploContext) {
  const base =
    environment.THIRD_PARTY_BASE_URL || `${new URL(request.url).origin}/mock-third-party`;
  return fetch(`${base}/files/${encodeURIComponent(request.params.name)}`);
}
