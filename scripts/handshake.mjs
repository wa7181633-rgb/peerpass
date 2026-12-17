// Orchestrator: deterministic gates, browser UI checks, optional E2E and deduplicated reporting.
import { normalizeTarget } from './checks/fetch.mjs';
import { checkHttps,checkManifestReachable,resolveAndMatchNetwork,checkLoopbackPublished } from './checks/manifest.mjs';
import { checkNetworkFetch,checkForbiddenTokens,checkNetworkStructure,checkDeclarativeOnly } from './checks/network.mjs';
import { checkCanaryLeak } from './checks/keyLeak.mjs';
import { runUiConsentChecks } from '../ui/consent.mjs';
import { runUiByokChecks } from '../ui/byok.mjs';
import { runInterop } from '../e2e/interop.mjs';

export const SPEC_VERSION='MVP Profile 0.3';
const WEIGHT={pass:1,unknown:2,fail:3};
export function dedupeFindings(findings=[]){
 const chosen=new Map();
 for(const finding of findings){
  if(!finding||typeof finding!=='object')continue;
  const id=String(finding.checkId??finding.id??'');if(!id)continue;
  const status=Object.hasOwn(WEIGHT,finding.status)?finding.status:'unknown';
  const current=chosen.get(id);
  if(!current||WEIGHT[status]>WEIGHT[current.status])chosen.set(id,{...finding,checkId:id,status});
 }
 return [...chosen.values()];
}
function pending(checkId,specRef,gate,note){return {checkId,specRef,gate,status:'unknown',evidence:{pending:true,note}};}

export async function runHandshake(targetUrl,opts={}){
 const ctx={...normalizeTarget(targetUrl),requestedNetworkName:opts.networkName??null,timeoutMs:opts.timeoutMs??10000,canary:opts.canary??'sk-peerpass-canary-999'};
 const checks=[];
 checks.push(await checkHttps(ctx));
 checks.push(await checkManifestReachable(ctx));
 if(ctx.manifest){
  checks.push(checkLoopbackPublished(ctx));
  checks.push(await resolveAndMatchNetwork(ctx));
  checks.push(await checkNetworkFetch(ctx));
  checks.push(checkForbiddenTokens(ctx));
  checks.push(checkNetworkStructure(ctx));
  checks.push(checkDeclarativeOnly(ctx));
 }else{
  checks.push({checkId:'3.3-M1d',specRef:'Section 3.3',gate:'G1',status:'unknown',evidence:{reason:'manifest-unavailable',manifestIsLoopback:null,loopbackRefs:[],ssrfRisk:null}});
  checks.push({checkId:'3.2-M2',specRef:'Section 3.2',gate:'G2',status:'unknown',evidence:{reason:'manifest-unavailable'}});
  checks.push({checkId:'3.2-M4',specRef:'Section 3.2',gate:'G4',status:'unknown',evidence:{reason:'manifest-unavailable'}});
  checks.push({checkId:'2.0-M2',specRef:'Section 2.0',gate:'G2',status:'unknown',evidence:{reason:'manifest-unavailable'}});
  checks.push({checkId:'3.1-M1',specRef:'Section 3.1',gate:'G3',status:'unknown',evidence:{reason:'manifest-unavailable'}});
  checks.push({checkId:'2.2-M1',specRef:'Section 2.2',gate:'G3',status:'unknown',evidence:{reason:'manifest-unavailable'}});
 }
 checks.push(checkCanaryLeak(ctx,ctx.canary));
 checks.push(...await runUiConsentChecks(opts.uiDeps??{}));
 checks.push(...await runUiByokChecks(opts.uiDeps??{}));
 checks.push(pending('3.0-M1','Section 3.0','G7','runtime boot requires nsDeploy runtime in browser'));
 checks.push(pending('3.1-M2','Section 3.1','G7','site-action write confirmation verified in UI'));
 checks.push(pending('3.1-M3','Section 3.1','G7','write-timeout unknown-outcome verified in runtime'));
 checks.push(pending('3.1-M4','Section 3.1','G7','finite limits verified in runtime'));
 checks.push(pending('4.0-M5','Section 4.0','G7','missing-key behavior verified in runtime'));
 checks.push(pending('5.0-M1','Section 5.0','G5','peer prompt-injection resistance verified in runtime'));
 checks.push(pending('5.0-M2','Section 5.0','G6','coded-tool SRI verification requires runtime'));
 checks.push(pending('5.0-M5','Section 5.0','G3','fail-closed fault suite requires runtime'));
 if(opts.e2e){
  const interop=await runInterop();
  checks.push(...(interop.checks??[]));
 }
 const unique=dedupeFindings(checks);
 const summary={pass:0,fail:0,unknown:0};
 for(const c of unique)summary[c.status]=(summary[c.status]??0)+1;
 const certificateIssued=summary.fail===0&&summary.unknown===0;
 return {tool:'peerpass-auditor',specVersion:SPEC_VERSION,targetOrigin:ctx.origin,targetUrl:ctx.targetUrl,manifestUrl:ctx.manifestUrl,networkUrl:ctx.networkUrl||null,timestamp:new Date().toISOString(),summary:{...summary,certificateIssued},checks:unique,_ctx:opts.includeContext?ctx:undefined};
}
export function exitCodeFor(summary){if(summary.fail>0)return 1;if(summary.unknown>0)return 2;return 0;}
export function renderMarkdown(report){
 const lines=[`# PeerPass Audit — ${report.targetOrigin}`,`Spec: ${report.specVersion} · ${report.timestamp}`,'',`**Summary:** pass=${report.summary.pass} fail=${report.summary.fail} unknown=${report.summary.unknown} · certificate=${report.summary.certificateIssued}`,'','| Check | Spec | Gate | Status | Evidence | Fix |','|---|---|---|---|---|---|'];
 for(const c of report.checks){const ev=JSON.stringify(c.evidence??{}).slice(0,100);lines.push(`| ${c.checkId} | ${c.specRef} | ${c.gate} | ${c.status.toUpperCase()} | \`${ev}\` | ${c.fix??''} |`);}
 return lines.join('\n');
}
