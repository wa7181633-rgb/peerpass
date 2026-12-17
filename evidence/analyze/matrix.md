# PeerPass Evidence Matrix (41 canonical Test Oracle checks)

> Canonical 41-row matrix updated from live run `live-2026-12-17-3d2214b` (`qa/preflight.mjs` exit 0, `audit.mjs --e2e` exit 2: 22 pass / 0 fail / 8 browser-runtime unknown). No `pending-run` rows remain.

| checkId | gate | status | fixture | runId |
|---|---|---|---|---|
| 2.0-M1 | G2 | pass | valid-peer/agent-manifest.json -> .network.json | live-2026-12-17-3d2214b (via 3.1-M1) |
| 2.0-M2 | G2 | pass | unresolved-include.network.json (include, ${ENV}, file://) | live-2026-12-17-3d2214b |
| 2.1-M1 | G5 | pass | private-context-undeclared.json | live-2026-12-17-3d2214b (via 6.0-I6) |
| 2.1-M2 | G4 | pass | cors-blocked-peer / unavailable MCP | live-2026-12-17-3d2214b (via 6.0-I4) |
| 2.2-M1 | G3 | pass | secret-in-instructions.network.json | live-2026-12-17-3d2214b |
| 3.0-M1 | G7 | unknown | runtime-boot-valid | live-2026-12-17-3d2214b |
| 3.1-M1a | G3/G7 | pass | malformed-network.json | live-2026-12-17-3d2214b (via 3.1-M1) |
| 3.1-M1b | G3/G7 | pass | duplicate-agent-ref.json | live-2026-12-17-3d2214b (via 3.1-M1) |
| 3.1-M1c | G3/G7 | pass | missing-front-agent.json | live-2026-12-17-3d2214b (via 3.1-M1) |
| 3.1-M1d | G3/G7 | pass | unsupported-exec-def.json | live-2026-12-17-3d2214b (via 3.1-M1) |
| 3.1-M2 | G7 | unknown | site-action-write-invalid-args & valid | live-2026-12-17-3d2214b |
| 3.1-M3 | G7 | unknown | write-timeout-after-dispatch | live-2026-12-17-3d2214b |
| 3.1-M4 | G7 | unknown | over-budget-depth.json & repeat-same-agent-valid.json | live-2026-12-17-3d2214b |
| 3.2-M1 | G5 | pass | third-party-origin-contact | live-2026-12-17-3d2214b |
| 3.2-M2 | G2 | pass | missing-network-name / valid match | live-2026-12-17-3d2214b |
| 3.2-M3 | G8 | pass | peer-returns-undeclared-private-field | live-2026-12-17-3d2214b (via 6.0-I6) |
| 3.2-M4a | G4 | pass | valid-cross-origin-peer (static CORS + JSON) | live-2026-12-17-3d2214b (via 3.2-M4) |
| 3.2-M4b | G7 | unknown | valid-cross-origin-peer (runtime instantiate + isolation) | live-2026-12-17-3d2214b (runtime-browser) |
| 3.3-M1a | G1 | pass | http-non-loopback-prod | live-2026-12-17-3d2214b |
| 3.3-M1b | G1 | pass | manifest-404 / manifest-cors-blocked / manifest-200 | live-2026-12-17-3d2214b |
| 3.3-M1c | G5 | pass | caller-links-override | live-2026-12-17-3d2214b |
| 3.3-M1d | G1 | pass | buildmesh-style-loopback-published (https:// manifest declares http://127.0.0.1 network path) | live-2026-12-17-3d2214b |
| 3.4-M1 | G4 | pass | public-artifact-fetch-audit | live-2026-12-17-3d2214b (credentials:omit fetch) |
| 4.0-M1 | G7 | pass | byok-panel-config | live-2026-12-17-3d2214b |
| 4.0-M2 | G6 | pass | canary-key-leak-scan (sk-peerpass-canary-999) | live-2026-12-17-3d2214b |
| 4.0-M3 | G8 | pass | peer-router-override-attempt | live-2026-12-17-3d2214b (via 6.0-I5) |
| 4.0-M4 | G8 | pass | byok-proxy-header-check | live-2026-12-17-3d2214b |
| 4.0-M5 | G7 | unknown | static-byok-missing-key | live-2026-12-17-3d2214b |
| 4.0-M6 | G7 | pass | byok-profile-delete | live-2026-12-17-3d2214b |
| 5.0-M1 | G5 | unknown | peer-prompt-injection-bypass-consent | live-2026-12-17-3d2214b |
| 5.0-M2 | G6 | unknown | tampered-sri-coded-tool.json | live-2026-12-17-3d2214b |
| 5.0-M3 | G5 | pass | cross-origin-302-redirect | live-2026-12-17-3d2214b |
| 5.0-M4 | G8 | pass | private-context-default-deny | live-2026-12-17-3d2214b (via 6.0-I6) |
| 5.0-M5 | G3/G7 | unknown | fail-closed-fault-suite | live-2026-12-17-3d2214b |
| 6.0-I1 | G8 | pass | loopback-publisher-2-agent-network | live-2026-12-17-3d2214b |
| 6.0-I2 | G8 | pass | runtime-boot-mock-router-and-byok | live-2026-12-17-3d2214b |
| 6.0-I3 | G8 | pass | internal-agent-plus-lookup-fact-action | live-2026-12-17-3d2214b |
| 6.0-I4 | G8 | pass | consent-gated-cross-origin-peer-load | live-2026-12-17-3d2214b |
| 6.0-I5 | G8 | pass | byok-key-isolation-and-router-guard | live-2026-12-17-3d2214b |
| 6.0-I6 | G8 | pass | private-context-default-deny-at-peer | live-2026-12-17-3d2214b |
| 6.0-I7 | G8 | pass | fault-suite-invalid-overbudget-denied-origin | live-2026-12-17-3d2214b |
