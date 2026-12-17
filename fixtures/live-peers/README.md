# Live Peer Fixtures

Nine public peer manifests and their declared network definitions were retrieved server-side on 2026-12-17.

**Audit perspective:** server-side (Node fetch, no CORS enforcement). Retrieval success does not prove browser interoperability. `corsStatus: not_verified` remains unknown until a real browser-origin GET is tested.

- BuildMesh: `ssrf_loopback_published: true` — published loopback peer references are an SSRF / unsafe-target test case. Never fetch the loopback URLs.
- World Wide Agentic Web: `cors_failure_observed: true` records a previously reported failure by Agent Site Inspector. This is historical evidence, not a fresh browser CORS measurement.
- All other peers remain CORS-unverified.

See summary.json for exact URLs and evidence notes.
