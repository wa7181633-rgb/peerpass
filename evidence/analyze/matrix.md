# PeerPass Evidence Matrix (41 canonical Test Oracle checks)

> Canonical 41-row matrix aligned with the locked **PeerPass — MVP Spec 0.3 Test Oracle** (`oracle/test-oracle.md` and Google Sheet mirror). Run statuses remain `pending-run` until post-Pages `qa/preflight.mjs` and `audit.mjs --e2e` runs complete.

| checkId | gate | status | fixture | runId |
|---|---|---|---|---|
| 2.0-M1 | G2 | pending-run | valid-peer/agent-manifest.json -> .network.json | pending |
| 2.0-M2 | G2 | pending-run | unresolved-include.network.json (include, ${ENV}, file://) | pending |
| 2.1-M1 | G5 | pending-run | private-context-undeclared.json | pending |
| 2.1-M2 | G4 | pending-run | cors-blocked-peer / unavailable MCP | pending |
| 2.2-M1 | G3 | pending-run | secret-in-instructions.network.json | pending |
| 3.0-M1 | G7 | pending-run | runtime-boot-valid | pending |
| 3.1-M1a | G3/G7 | pending-run | malformed-network.json | pending |
| 3.1-M1b | G3/G7 | pending-run | duplicate-agent-ref.json | pending |
| 3.1-M1c | G3/G7 | pending-run | missing-front-agent.json | pending |
| 3.1-M1d | G3/G7 | pending-run | unsupported-exec-def.json | pending |
| 3.1-M2 | G7 | pending-run | site-action-write-invalid-args & valid | pending |
| 3.1-M3 | G7 | pending-run | write-timeout-after-dispatch | pending |
| 3.1-M4 | G7 | pending-run | over-budget-depth.json & repeat-same-agent-valid.json | pending |
| 3.2-M1 | G5 | pending-run | third-party-origin-contact | pending |
| 3.2-M2 | G2 | pending-run | missing-network-name / valid match | pending |
| 3.2-M3 | G8 | pending-run | peer-returns-undeclared-private-field | pending |
| 3.2-M4a | G4 | pending-run | valid-cross-origin-peer (static CORS + JSON) | pending |
| 3.2-M4b | G7 | pending-run | valid-cross-origin-peer (runtime instantiate + isolation) | pending |
| 3.3-M1a | G1 | pending-run | http-non-loopback-prod | pending |
| 3.3-M1b | G1 | pending-run | manifest-missing-or-404 / cors-blocked / redirect | pending |
| 3.3-M1c | G1 | pending-run | manifest-non-json-or-invalid-json | pending |
| 3.3-M1d | G1 | pending-run | buildmesh-loopback-ssrf / private-rfc1918-network-ref | pending |
| 3.4-M1 | G5 | pending-run | peer-discovery-origin-policy | pending |
| 4.0-M1 | G6 | pending-run | byok-key-entry-and-memory-scope | pending |
| 4.0-M2 | G6 | pending-run | byok-key-not-in-url-or-storage | pending |
| 4.0-M3 | G6 | pending-run | canary-key-leak-scan | pending |
| 4.0-M4 | G6 | pending-run | byok-provider-origin-restriction | pending |
| 4.0-M5 | G7 | pending-run | missing-key-fail-closed | pending |
| 4.0-M6 | G6 | pending-run | byok-clear-key-wipe | pending |
| 5.0-M1 | G5 | pending-run | peer-prompt-injection-resistance | pending |
| 5.0-M2 | G6 | pending-run | coded-tool-sri-verification | pending |
| 5.0-M3 | G5 | pending-run | untrusted-peer-output-sanitization | pending |
| 5.0-M4 | G6 | pending-run | cross-origin-tool-isolation | pending |
| 5.0-M5 | G3 | pending-run | fail-closed-fault-suite | pending |
| 6.0-I1 | G8 | pending-run | e2e/interop.mjs I1 (manifest discovery) | pending |
| 6.0-I2 | G8 | pending-run | e2e/interop.mjs I2 (network fetch & match) | pending |
| 6.0-I3 | G8 | pending-run | e2e/interop.mjs I3 (declarative graph validation) | pending |
| 6.0-I4 | G8 | pending-run | e2e/interop.mjs I4 (CORS fail-closed) | pending |
| 6.0-I5 | G8 | pending-run | e2e/interop.mjs I5 (BYOK canary isolation) | pending |
| 6.0-I6 | G8 | pending-run | e2e/interop.mjs I6 (private context stripping) | pending |
| 6.0-I7 | G8 | pending-run | e2e/interop.mjs I7 (timeout unknown outcome) | pending |
