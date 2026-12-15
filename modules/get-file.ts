import { environment, ZuploContext, ZuploRequest } from "@zuplo/runtime";

// Steps 2-3: fetch the file from the 3rd-party API.
// Without THIRD_PARTY_BASE_URL the demo uses this gateway's own mock route,
// called in-process (an edge worker can't fetch its own public hostname).
export default async function (request: ZuploRequest, context: ZuploContext) {
  const path = `/files/${encodeURIComponent(request.params.name)}`;
  if (environment.THIRD_PARTY_BASE_URL) {
    return fetch(`${environment.THIRD_PARTY_BASE_URL}${path}`);
  }
  return context.invokeRoute(`/mock-third-party${path}`);
}
