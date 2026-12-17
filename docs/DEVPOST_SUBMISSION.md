# PeerPass — Devpost Submission Draft (Ready to Paste)

> **Important:** Review and personalize in your own voice before pressing **Submit** on https://cognizant-agenticweb.devpost.com/. Replace `<YOUTUBE_PUBLIC_URL>` after uploading your `< 2:00` human-narrated video and verifying `node qa/preflight.mjs --url https://wa7181633-rgb.github.io/peerpass/ --video <YOUTUBE_PUBLIC_URL> --repo .` returns **exit 0** with `video-public: PASS`.

---

## Project Name
**PeerPass — Agent Handshake Auditor**

## Tagline (max 140 chars)
Trust before delegation: audits any Open Agentic Web site from a calling peer's perspective against MVP Spec 0.3 with zero runtime dependencies.

## Links
- **Live Website / Demo URL:** `https://wa7181633-rgb.github.io/peerpass/`
- **GitHub Repository URL:** `https://github.com/wa7181633-rgb/peerpass`
- **Demo Video URL:** `<YOUTUBE_PUBLIC_URL>` *(Public, < 2:00, entrant's own human voice, no AI narration)*

## Built With (Tags)
`javascript`, `nodejs`, `html5`, `css3`, `github-pages`, `open-agentic-web`, `esm`, `security`, `byok`

---

## Project Story (Copy-Paste into Devpost Description)

### Inspiration
On the Open Agentic Web, an agent site discovers a peer via `agent-manifest.json`, fetches its `.network.json`, and delegates tasks across origins. But today a calling site has no automated way to verify whether a remote peer is actually safe and spec-conforming *before* trusting it—whether it leaks loopback/RFC1918 SSRF targets, breaks CORS, smuggles forbidden `include` / `${ENV}` / `file://` tokens, or attempts to override the caller's BYOK router. We built **PeerPass** to give every calling peer a deterministic, evidence-backed pre-trust gate: **trust before delegation**.

### What it does
PeerPass is both a **conforming Open Agentic Website** (publishing `agent-manifest.json`, `.network.json`, and `runtime/index.mjs` on GitHub Pages with `Access-Control-Allow-Origin: *`) and a **reusable zero-dependency auditor** (`peerpass-auditor`, CLI + browser dashboard) mapped to **41 canonical checks** from **Worldwide Agentic Web MVP Spec 0.3** across 8 gates (G1–G8):

- **33 deterministic checks pass** across our CLI/browser harness, including **7/7 Section 6 loopback E2E interop** checks (`e2e/interop.mjs`) and **6/6 UI consent and BYOK boundary** checks (`ui/consent.mjs`, `ui/byok.mjs`), with **0 failures anywhere**.
- **8 browser-runtime-only checks** (`3.0-M1`, `3.1-M2`, `3.1-M3`, `3.1-M4`, `4.0-M5`, `5.0-M1`, `5.0-M2`, `5.0-M5`) are honestly marked `unknown` in CLI mode by design because they require the live `nsDeploy` browser runtime—while the behaviours they assert are verified end-to-end by our 7/7 Section 6 suite.
- **Published SSRF & RFC1918 protection (`3.3-M1d`):** Scans both `$.manifest` and `$.network` for loopback (`localhost`, `127.0.0.1`, `::1`) and RFC1918 private-network (`10.0.0.0/8`, `192.168.0.0/16`, `172.16.0.0/12`) endpoints without ever probing them, while permitting local loopback development targets per §3.3-M1a.
- **Explicit peer consent & caller-controlled BYOK:** Cross-origin inspection blocks until the user explicitly approves in a native `<dialog>`, and BYOK keys (tested with synthetic canary `sk-peerpass-canary-999`) are verified absent from URLs, storage after delete, and peer-bound requests.

### How we built it
- **Zero runtime dependencies (Node 22 ESM + vanilla HTML/CSS/JS):** Everything runs cleanly in Node or a browser with no build step or third-party supply-chain bloat.
- **Deterministic check modules (`scripts/checks/`):** Modular validators for HTTPS/manifest/SSRF (`manifest.mjs`), network fetch/CORS/structure/forbidden tokens (`network.mjs`), canary key-leak scanning (`keyLeak.mjs`), and browser-perspective fetch diagnostics (`fetch.mjs`).
- **Real two-server loopback E2E suite (`e2e/interop.mjs`):** Spins up real HTTP loopback servers to verify Section 6 interoperability (I1–I7): manifest discovery, zero-model-call boot, internal grounded action, consent-gated cross-origin load, BYOK router guard, private-context default-deny stripping, and fail-closed fault handling.
- **Auditable Evidence Matrix (`evidence/analyze/matrix.md`):** All 41 canonical rows linked to live run `live-2026-12-17-3d2214b` with a transparent `source` column (`audit` / `e2e` / `runtime-browser`) and zero `pending-run` rows.

### Challenges we ran into
- **Node fetch vs. browser CORS:** Node's `fetch` does not enforce browser CORS, so we built `fetchWithDiag()` to inspect `Access-Control-Allow-Origin` headers explicitly and never misreport server-side fetches as browser-safe.
- **Loopback SSRF in real-world peers:** Auditing 9 live public Open Agentic Web peers (`fixtures/live-peers/summary.json`) surfaced real-world issues—including a live peer publishing loopback targets—which motivated our `3.3-M1d` manifest + network recursive scanner with RFC1918 detection.
- **Honest CLI vs. browser-runtime reporting:** Rather than faking `pass` on checks that require a live browser `nsDeploy` runtime, we kept them honestly `unknown` in CLI mode and documented the exact coverage split in `evidence/analyze/matrix.md`.

### Accomplishments that we're proud of
- Live, CORS-enabled Open Agentic Website on GitHub Pages with 5/5 endpoints returning `HTTP/2 200` and `ACAO: *`.
- `qa/preflight.mjs` passing with exit 0 (7/7 E2E interop, MIT license, 0 real keys).
- Zero-dependency architecture that any agent developer can run in seconds with `node scripts/audit.mjs <URL> --e2e`.

### What we learned
- Honest evidence beats inflated pass counts: separating deterministic checks, Section 6 E2E proofs, and browser-runtime checks makes conformance audits trustworthy for both developers and calling agents.
- Cross-origin agent trust starts *before* the first model call: validating structure, consent, CORS, and SSRF boundaries deterministically eliminates entire classes of failures at zero token cost.

### What's next for PeerPass
- Full Playwright browser-runtime harness to execute the remaining 8 `nsDeploy` live-tab checks automatically in CI.
- Signed conformance badges and continuous scheduled monitoring for public Open Agentic Web directories.

---

## 1:52 Human-Voice Demo Video Shot List (Record in Your Own Voice)
1. **0:00–0:15:** Open `https://wa7181633-rgb.github.io/peerpass/` — introduce PeerPass ("Trust before delegation") and show the live dashboard.
2. **0:15–0:35:** Enter `https://wa7181633-rgb.github.io/peerpass/` and click **Run audit** → highlight the **Approve peer inspection?** consent modal (`3.2-M1`), then click **Allow once**.
3. **0:35–0:55:** Show the live audit results, 8 audit gates, and findings cards. Scroll to **BYOK** panel showing synthetic canary `sk-peerpass-canary-999` and zero key sharing with peers.
4. **0:55–1:20:** Switch to terminal: run `node e2e/interop.mjs` (7/7 PASS) and `node qa/preflight.mjs --url https://wa7181633-rgb.github.io/peerpass/ --repo .` (exit 0).
5. **1:20–1:40:** Open `evidence/analyze/matrix.md` on GitHub — briefly explain the honest 41-row split (33 deterministic + 7/7 E2E + 6/6 UI, 8 browser-runtime checks honestly marked `unknown`, 0 fails).
6. **1:40–1:52:** Close on the live PeerPass URL and GitHub repo (`MIT`, zero dependencies).
