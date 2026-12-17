# PeerPass — Trust before delegation

**PeerPass audits any Open Agentic Web site from a calling peer's perspective — before your agent adds it to links.json or delegates a cross-origin task.**

![PeerPass audit flow](assets/peerpass-hero.png)

Source specification: [Worldwide Agentic Web MVP Spec 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) · [Live Oracle Mirror](https://docs.google.com/spreadsheets/d/1t5WZW0kyg5EuDC3z5Ck0VVZP0Eoz2qWjS88oGz0j6rY/edit)

## Quick start

```bash
node e2e/interop.mjs
node scripts/audit.mjs <TARGET_URL> --format md
node scripts/audit.mjs <TARGET_URL> --e2e --format md
node qa/preflight.mjs --repo . --format md
```

Zero runtime dependencies. Node 22 ESM.

## Eight audit gates

| Gate | Focus | Checks |
|---|---|---:|
| G1 | Manifest discovery, HTTPS and published endpoint safety | 4 |
| G2 | Network resolution and identity matching | 1 |
| G3 | Declarative-only and fail-closed structure | 4 |
| G4 | Cross-origin fetch and network readability | 2 |
| G5 | Consent and redirect authorization | 4 |
| G6 | Credential isolation and data boundaries | 4 |
| G7 | Runtime limits and BYOK lifecycle | 8 |
| G8 | End-to-end interoperability | 7 |

Gate totals describe the grouped checks in the current implementation and may overlap with section-specific checks; the canonical Test Oracle remains authoritative.

## Architecture

- `scripts/checks/`: deterministic manifest, network, key-leak and runtime checks.
- `scripts/handshake.mjs`: orchestrator, UI checks, optional E2E and deduplicated report.
- `ui/`: consent, BYOK and dashboard.
- `e2e/interop.mjs`: Section 6 loopback interoperability suite.
- `fixtures/live-peers/`: public peer retrieval evidence; CORS is not inferred from Node fetch.
- `evidence/analyze/matrix.md`: 40-row analysis template.

## Reporter precedence

Duplicate findings are collapsed by `checkId` using `fail > unknown > pass`. Equal-status duplicates preserve the first finding.

## Loopback / SSRF policy

The `3.3-M1d` check fails manifests that publish loopback targets such as localhost, 127.0.0.1 or ::1. PeerPass must never probe those URLs.

## License

MIT. See [LICENSE](LICENSE).
