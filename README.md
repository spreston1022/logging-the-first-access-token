# Zuplo + Akamai Malware Protection (synchronous pre-scan)

Client GET -> Zuplo -> 3rd-party API -> **Zuplo POSTs the response body to Akamai** -> verdict -> Zuplo returns the file or blocks it.

Akamai's **pre-scanning workflow** policy scans the upload at the edge and returns a JSON verdict
immediately, without forwarding the file to the origin, so no fake origin is needed:

```json
[{"CATEGORY":"Malware","CLASSIFICATION":"EICAR-AV-Test","DETECTED_FILE_TYPE":"text/plain","FILE_HASH":"275a..."}]
[{"CATEGORY":"Benign","CLASSIFICATION":"clean","DETECTED_FILE_TYPE":"text/plain","FILE_HASH":"8f4d..."}]
```

## Akamai setup (mourinho-2028, config 128295, v2)
- Shared Resources > Malware Protection > policy `zuplo-prescan` (ID 20042)
  - Support pre-scanning workflows: ON
  - Hostname: `shield.mourinho-2028.com`, path `/prescan` (no wildcards allowed)
- Security policy mourinho-2028 > Malware Protection > zuplo-prescan: On
- v2 active on **staging** (production still v1)

## Zuplo
- `modules/akamai-malware-scan.ts`: outbound policy. Builds multipart with an exact Content-Length
  (Akamai skips chunked/no-length bodies), POSTs to `AKAMAI_PRESCAN_URL`, blocks `Malware` with 403,
  and blocks anything not clearly `Benign` with 502 when `blockUnscanned: true` (fail closed).
- `modules/mock-third-party.ts`: stand-in 3rd-party API serving `clean.txt` and `eicar.txt` (harmless AV test string).

## Run locally
```
cp .env.example .env    # set AKAMAI_PRESCAN_URL=http://127.0.0.1:9413/prescan while v2 is staging-only
node scripts/akamai-staging-relay.mjs   # local-only: routes to Akamai staging edge (workerd can't override DNS)
npm run dev
curl localhost:9000/files/clean.txt     # 200, file returned
curl localhost:9000/files/eicar.txt     # 403, blocked by Akamai verdict
```
Once v2 is activated on production, point `AKAMAI_PRESCAN_URL` at `https://shield.mourinho-2028.com/prescan` and drop the relay.

## Limits (Akamai docs)
50 MB per file; multipart max 10 files / 100 MB; no scan for chunked bodies or missing Content-Length; static scan only.
