---
name: peerpass-auditor
description: Audits external Open Agentic Web sites from a calling peer's perspective against Worldwide Agentic Web MVP Spec 0.3 (Gates G1–G8) before adding peers to links.json or delegating cross-origin calls.
---

# PeerPass Auditor Skill

## Trigger
Run `peerpass-auditor` whenever an agent or developer:
- Adds a new external peer URL to `links.json`
- Delegates a cross-origin task to an external Open Agentic Website
- Verifies conformance of a site before Devpost submission or production deployment

## Inputs
- `targetUrl` (required): Site base URL (e.g., `https://example.org/`) or direct `agent-manifest.json` URL
- `--network <name>` (optional): Specific published network name to resolve
- `--format <json|md>` (optional, default `json`): Output report format

## CLI Usage
```bash
node scripts/audit.mjs <targetUrl> [--network <name>] [--format json|md]
```

## Exit Codes
- `0`: All executed conformance gates passed
- `1`: One or more mandatory MVP Spec 0.3 conformance failures detected
- `2`: Unknown / inconclusive outcome (e.g., CORS-blocked, network timeout, or dead host)

## Output Schema (JSON)
```json
{
  "tool": "peerpass-auditor",
  "specVersion": "MVP Profile 0.3",
  "targetOrigin": "https://example.org",
  "timestamp": "2026-12-17T00:00:00Z",
  "summary": { "pass": 0, "fail": 0, "unknown": 0, "certificateIssued": false },
  "checks": [
    {
      "checkId": "3.3-M1b",
      "specRef": "Section 3.3",
      "gate": "G1",
      "status": "pass | fail | unknown",
      "evidence": {},
      "fix": "Exact remediation patch or header instruction"
    }
  ]
}
```

## Optional MCP Tools
- `audit_site(targetUrl, networkName?)`: Runs deterministic Gates G1–G8 and returns the JSON conformance report + interoperability evidence.
- `explain_finding(checkId, evidence)`: Explains a failed or unknown check with its MVP Spec 0.3 clause reference.
- `generate_fix(checkId, evidence)`: Emits a copy-paste patch for `agent-manifest.json`, `.network.json`, `links.json`, or `_headers`.
