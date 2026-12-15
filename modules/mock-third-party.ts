import { ZuploContext, ZuploRequest } from "@zuplo/runtime";

// The EICAR antivirus test string: harmless, but every scanner flags it.
// Built from parts so this source file itself isn't flagged by local antivirus.
const EICAR =
  "X5O!P%@AP[4\\PZX54(P^)7CC)7}$" + "EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";

export default async function (request: ZuploRequest, context: ZuploContext) {
  const name = request.params.name;
  if (name === "eicar.txt") return new Response(EICAR, { headers: { "content-type": "text/plain" } });
  if (name === "clean.txt") return new Response("Quarterly report: all good.\n", { headers: { "content-type": "text/plain" } });
  return new Response("not found", { status: 404 });
}
