#!/usr/bin/env node
// qa/preflight.mjs — Week 4 automated pre-submit QA / release dry-run
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const a = { url: null, video: null, repo: ROOT, format: 'md', save: null };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--url') a.url = argv[++i];
    else if (k === '--video') a.video = argv[++i];
    else if (k === '--repo') a.repo = argv[++i];
    else if (k === '--format') a.format = argv[++i];
    else if (k === '--save') a.save = argv[++i];
  }
  return a;
}

const mk = (id, status, evidence = {}, fix = undefined) => ({ id, status, evidence, fix });

async function checkLiveSite(url) {
  const results = [];
  if (!url) return [mk('live-url', 'unknown', { reason: 'no-url-provided' }, 'Pass --url <public-url>')];
  let u;
  try { u = new URL(url); } catch { return [mk('live-url', 'fail', { url, error: 'invalid-url' })]; }
  const isLoopback = /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(u.hostname);
  const protoOk = u.protocol === 'https:' || isLoopback;
  results.push(mk('live-https', protoOk ? 'pass' : 'fail', { protocol: u.protocol, isLoopback }));
  const manifestUrl = new URL('agent-manifest.json', u.href).href;
  let manifest = null;
  try {
    const res = await fetch(manifestUrl);
    const ct = res.headers.get('content-type') || '';
    const acao = res.headers.get('access-control-allow-origin') || null;
    if (res.ok) { try { manifest = await res.json(); } catch {} }
    results.push(mk('manifest-200-json-cors', res.ok && /json/i.test(ct) && acao ? 'pass' : 'fail', { status: res.status, contentType: ct, acao, hasManifest: Boolean(manifest) }));
  } catch (e) {
    results.push(mk('manifest-200-json-cors', 'fail', { error: String(e.message).slice(0, 200) }));
  }
  return results;
}

async function runE2E(root) {
  try {
    const out = execFileSync('node', [path.join(root, 'e2e/interop.mjs')], { cwd: root, encoding: 'utf8', timeout: 60_000 });
    const report = JSON.parse(out);
    const { pass, fail, unknown } = report.summary;
    return mk('e2e-interop', fail === 0 && unknown === 0 && pass === 7 ? 'pass' : 'fail', { pass, fail, unknown });
  } catch (e) {
    return mk('e2e-interop', 'fail', { error: String(e.message).slice(0, 200) });
  }
}

function checkLicense(root) {
  const p = path.join(root, 'LICENSE');
  if (!fs.existsSync(p)) return mk('license-mit', 'fail', { exists: false }, 'Add MIT LICENSE');
  const isMit = /MIT License|Permission is hereby granted/i.test(fs.readFileSync(p, 'utf8'));
  return mk('license-mit', isMit ? 'pass' : 'warn', { isMit });
}

function checkNoRealKeys(root) {
  const patterns = [
    { name: 'openai', re: /\bsk-[A-Za-z0-9]{20,}\b/g },
    { name: 'google', re: /\bAIza[0-9A-Za-z_-]{20,}\b/g },
    { name: 'aws', re: /\bAKIA[0-9A-Z]{16}\b/g },
    { name: 'github', re: /\bghp_[A-Za-z0-9]{30,}\b/g },
  ];
  const allowlist = ['sk-peerpass-canary-999', 'sk-test-1234567890'];
  const hits = [];
  const walk = (dir, d = 0) => {
    if (d > 4) return;
    for (const f of fs.readdirSync(dir)) {
      if (['.git', 'node_modules', 'screenshots'].includes(f)) continue;
      const p = path.join(dir, f);
      const st = fs.statSync(p);
      if (st.isDirectory()) walk(p, d + 1);
      else if (/\.(md|js|mjs|json|html|txt|yml|yaml)$/i.test(f) && st.size < 512 * 1024) {
        const text = fs.readFileSync(p, 'utf8');
        for (const pat of patterns) {
          for (const h of text.match(pat.re) || []) {
            if (!allowlist.some(a => h === a || h.includes(a))) hits.push({ file: path.relative(root, p), kind: pat.name });
          }
        }
      }
    }
  };
  walk(root);
  return mk('no-real-keys', hits.length === 0 ? 'pass' : 'fail', { count: hits.length, hits: hits.slice(0, 10) });
}

async function checkVideo(videoUrl) {
  if (!videoUrl) return mk('video-public', 'unknown', { reason: 'no-url-provided' }, 'Pass --video <youtube-url>');
  try {
    const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(videoUrl)}&format=json`);
    if (!res.ok) return mk('video-public', 'fail', { oembedStatus: res.status }, 'Set YouTube video to Public');
    const j = await res.json();
    return mk('video-public', 'pass', { title: j.title, authorName: j.author_name });
  } catch (e) {
    return mk('video-public', 'unknown', { error: String(e.message).slice(0, 200) });
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const checks = [
    ...(await checkLiveSite(args.url)),
    await runE2E(args.repo),
    checkLicense(args.repo),
    checkNoRealKeys(args.repo),
    await checkVideo(args.video),
  ];
  const summary = checks.reduce((s, c) => ((s[c.status] = (s[c.status] || 0) + 1), s), { pass: 0, fail: 0, warn: 0, unknown: 0 });
  const report = { tool: 'peerpass-preflight', timestamp: new Date().toISOString(), url: args.url, video: args.video, summary, checks };
  const output = args.format === 'json' ? JSON.stringify(report, null, 2) : checks.map(c => `- [${c.status.toUpperCase()}] ${c.id}: ${JSON.stringify(c.evidence)}`).join('\n');
  console.log(output);
  if (args.save) { fs.mkdirSync(path.dirname(args.save), { recursive: true }); fs.writeFileSync(args.save, output); }
  process.exit(summary.fail > 0 ? 1 : 0);
}

main().catch(err => { console.error('Fatal:', err.message); process.exit(64); });
