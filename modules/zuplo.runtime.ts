import type { RuntimeExtensions } from "@zuplo/runtime";

export function runtimeInit(runtime: RuntimeExtensions) {
  // Try to hide the platform's Server header. Default: delete it.
  // ?server=override sets a neutral value instead (to test whether the edge keeps it).
  runtime.addResponseSendingHook((response, request) => {
    const headers = new Headers(response.headers);
    if (new URL(request.url).searchParams.get("server") === "override") {
      headers.set("server", "gateway");
    } else {
      headers.delete("server");
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  });
}
