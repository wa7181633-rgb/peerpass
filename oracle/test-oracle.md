# PeerPass — MVP Spec 0.3 Test Oracle (41 Locked Checks)

Live Google Sheet mirror: https://docs.google.com/spreadsheets/d/1t5WZW0kyg5EuDC3z5Ck0VVZP0Eoz2qWjS88oGz0j6rY/edit

Source specification: https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md

- Total Checks: **41** (`0` pending)
- Expected Pass: **23** | Expected Fail: **16** | Expected Unknown: **2**
- Includes `3.3-M1d` (BuildMesh loopback + RFC1918 SSRF check in `manifest.mjs`, scans both `$.manifest` and `$.network`). Evidence schema:
  ```json
  { "manifestIsLoopback": false, "loopbackRefs": [], "privateRefs": [], "ssrfRisk": false }
  ```
- Includes `6.0-I1` through `6.0-I7` (Section 6 real loopback E2E interop suite in `e2e/interop.mjs`)
