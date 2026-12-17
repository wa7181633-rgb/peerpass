#!/usr/bin/env node
// CLI entry: node scripts/audit.mjs <targetUrl> [--network <name>] [--format json|md]

import { runHandshake, exitCodeFor, renderMarkdown } from './handshake.mjs';

function parseArgs(argv) {
  const args = { targetUrl: null, network: null, format: 'json' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--network') { args.network = argv[++i]; }
    else if (a === '--format') { args.format = argv[++i]; }
    else if (!a.startsWith('--') && !args.targetUrl) { args.targetUrl = a; }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.targetUrl) {
    console.error('Usage: node scripts/audit.mjs <targetUrl> [--network <name>] [--format json|md]');
    process.exit(64);
  }
  let report;
  try {
    report = await runHandshake(args.targetUrl, { networkName: args.network });
  } catch (err) {
    console.error(`Fatal: ${err.message}`);
    process.exit(64);
  }

  if (args.format === 'md') console.log(renderMarkdown(report));
  else console.log(JSON.stringify(report, null, 2));

  process.exit(exitCodeFor(report.summary));
}

main();
