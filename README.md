# PeerPass — Trust before delegation

**PeerPass audits any Open Agentic Web site from a calling peer's perspective — before your agent adds it to `links.json` or delegates a cross-origin task.**

![PeerPass audit flow](assets/peerpass-hero.svg)

- **Live Dashboard:** https://wa7181633-rgb.github.io/peerpass/
- **Agent Manifest:** https://wa7181633-rgb.github.io/peerpass/agent-manifest.json
- **Network Definition:** https://wa7181633-rgb.github.io/peerpass/.network.json
- **Demo Video (< 2:00, Public YouTube):** https://www.youtube.com/watch?v=GWeKjwZ_XT4
- **Source Specification:** [Worldwide Agentic Web MVP Spec 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) · [Live Test Oracle Mirror](https://docs.google.com/spreadsheets/d/1t5WZW0kyg5EuDC3z5Ck0VVZP0Eoz2qWjS88oGz0j6rY/edit)

## Quick start
```bash
node e2e/interop.mjs
node scripts/audit.mjs https://wa7181633-rgb.github.io/peerpass/ --format md
node scripts/audit.mjs https://wa7181633-rgb.github.io/peerpass/ --e2e --format md
node qa/preflight.mjs --url https://wa7181633-rgb.github.io/peerpass/ --video https://www.youtube.com/watch?v=GWeKjwZ_XT4 --repo . --format md
```
Zero runtime dependencies. Node 22 ESM.

## Eight audit gates
| Gate | Focus | Checks |
|---|---|---:|
| G1 | Manifest discovery, HTTPS and published endpoint safety | 4 |
| G2 | Network resolution and identity matching | 3 |
| G3 | Declarative-only and fail-closed structure | 6 |
| G4 | Cross-origin fetch and network readability | 3 |
| G5 | Consent and redirect authorization | 5 |
| G6 | Credential isolation and data boundaries | 3 |
| G7 | Runtime limits and BYOK lifecycle | 9 |
| G8 | End-to-end interoperability | 8 |

Gate counts summarize the 41 locked rows in the canonical Test Oracle (`oracle/test-oracle.md` and `evidence/analyze/matrix.md`).

## A note on the 8 browser-runtime checks

Of 41 canonical checks, **33 execute and pass deterministically** in Node or in the browser test harness (22 audit + 12 e2e + the 6 UI consent/BYOK checks that share the same harness). **8 checks are marked `unknown` in CLI mode by design** — they require the `nsDeploy` browser runtime to be instantiated against a live agent network in an actual browser tab:

- `3.0-M1` runtime boot
- `3.1-M2` site-action write confirmation
- `3.1-M3` write-timeout unknown-outcome
- `3.1-M4` finite limits
- `4.0-M5` missing-key behavior
- `5.0-M1` peer prompt-injection resistance
- `5.0-M2` coded-tool SRI verification
- `5.0-M5` fail-closed fault suite

The behaviours these checks assert are **verified end-to-end by the 7-step Section 6 interop suite** (`node e2e/interop.mjs` → 7/7 pass), which exercises consent, peer network load, key isolation, private-context isolation, and fail-closed faults against two real loopback servers. We mark them `unknown` in CLI mode rather than claiming a `pass` we cannot produce outside a browser — certificate issuance requires a browser execution context, and we report that honestly.

`evidence/analyze/matrix.md` labels every row with its `source` (`audit` / `e2e` / `runtime-browser`) so the coverage split is auditable.

## Screenshots
Capture set (3:2 ratio, synthetic canary `sk-peerpass-canary-999` only, no real PII):
- `screenshots/01-hero.png` — Dashboard hero & target URL entry
- `screenshots/02-report-gates.png` — Live metrics & Eight audit gates view
- `screenshots/03-finding-card.png` — Evidence-backed findings & remediation cards
- `screenshots/04-consent-dialog.png` — Explicit peer consent modal before cross-origin fetch
- `screenshots/05-byok-panel.png` — Caller-controlled BYOK model router controls
- `screenshots/06-canary-scan.png` — Canary leak scan (`4.0-M2`) & SSRF/RFC1918 guard (`3.3-M1d`)
- `screenshots/07-e2e-terminal.png` — Section 6 loopback E2E suite (7/7 PASS) & QA preflight (exit 0)
- `screenshots/08-certificate.png` — Live conformance & coverage split summary

## Architecture
- `scripts/checks/`: deterministic manifest, network, key-leak and runtime checks.
- `scripts/handshake.mjs`: orchestrator, UI checks, optional E2E and deduplicated report.
- `ui/`: consent, BYOK and single-page dashboard (`index.html` at repo root redirects cleanly to `./ui/index.html`).
- `e2e/interop.mjs`: Section 6 loopback interoperability suite (7/7 PASS).
- `fixtures/live-peers/`: server-side retrieval evidence for 9 public peers; CORS is not inferred from Node fetch.
- `evidence/analyze/matrix.md`: canonical 41-row evidence matrix with `source` column (`audit` / `e2e` / `runtime-browser`), `0` `pending-run` rows.

## Reporter precedence
Duplicate findings collapse by `checkId` using `fail > unknown > pass`; equal-status duplicates preserve the first finding.

## Loopback & RFC1918 SSRF policy
The `3.3-M1d` check scans both `$.manifest` and `$.network` and fails non-loopback sites that publish loopback (`localhost`, `127.0.0.1`, `::1`) or RFC1918 private-network (`10.0.0.0/8`, `192.168.0.0/16`, `172.16.0.0/12`) endpoints. Local loopback development targets pass per §3.3-M1a with `ssrfRisk: false`. PeerPass never probes internal URLs.

## License
MIT. See [LICENSE](LICENSE).
