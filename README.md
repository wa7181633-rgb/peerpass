# PeerPass — Trust before delegation for the open agentic web

**PeerPass audits any Open Agentic Web site from a calling peer's perspective — before your agent adds it to `links.json` or delegates a cross-origin task.**

Source specification: [Worldwide Agentic Web MVP Spec 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) · Live Oracle Mirror: [Google Sheet](https://docs.google.com/spreadsheets/d/1t5WZW0kyg5EuDC3z5Ck0VVZP0Eoz2qWjS88oGz0j6rY/edit)

## Quick start

```bash
node e2e/interop.mjs                      # 7-step Section 6 interop suite (real loopback servers)
node scripts/audit.mjs <TARGET_URL> --format md
node qa/preflight.mjs --repo . --format md
```

Zero dependencies. Node 22 ESM. Isomorphic between browser and CLI.

## Architecture

- `agent-manifest.json` & `.network.json`: Conforming 3-agent network (`gate_coordinator`, `protocol_auditor`, `fix_architect`)
- `runtime/`: Browser bootstrapper (`index.mjs`) and credential-bounded `BYOKRouter` (`router.mjs`)
- `scripts/checks/`: Deterministic gates (`fetch.mjs`, `manifest.mjs`, `network.mjs`, `keyLeak.mjs`, `runtime.mjs`)
- `ui/`: Consent boundary (`consent.mjs`), BYOK store (`byok.mjs`), headless deps (`deps.mjs`)
- `e2e/interop.mjs`: Real loopback publisher/caller Section 6 E2E suite (`6.0-I1..I7`)
- `qa/preflight.mjs`: Automated pre-submit release checklist
- `skills/peerpass-auditor/SKILL.md`: Reusable agent skill definition

## License

MIT. See `LICENSE`.
