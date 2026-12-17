import { runHandshake } from '../scripts/handshake.mjs';
import { ConsentController } from './consent.mjs';
import { ByokStore, renderByokPanel } from './byok.mjs';
import { createHeadlessDeps } from './deps.mjs';

const $=s=>document.querySelector(s);
const form=$('#audit-form'),input=$('#target-url'),state=$('#audit-state');
const consentDialog=$('#consent-dialog'),consentButton=$('#consent-open');
const uiDeps={document,localStorage,sessionStorage};
const consent=new ConsentController(uiDeps);
const byok=new ByokStore({localStorage});
renderByokPanel($('#byok-panel'),byok,{document});
let activeReport=null;
function dedupe(items){const rank={pass:1,unknown:2,fail:3},m=new Map();for(const x of items||[]){const id=x.checkId||x.id;if(!id)continue;const s=rank[x.status]?x.status:'unknown';if(!m.has(id)||rank[s]>rank[m.get(id).status])m.set(id,{...x,status:s});}return [...m.values()];}
function render(report){
 activeReport=report;const checks=dedupe(report.checks);$('#verdict').textContent=report.summary.certificateIssued?'CERTIFIED':report.summary.fail?'FAILED':'INCOMPLETE';
 $('#check-count').textContent=String(checks.length);$('#finding-count').textContent=String(checks.filter(x=>x.status!=='pass').length);$('#run-id').textContent=report.timestamp||'—';
 const gates=[...document.querySelectorAll('#gates li')];const gateStatus=new Map();for(const c of checks){const g=c.gate;if(g&&!gateStatus.has(g))gateStatus.set(g,'pass');if(g&&c.status==='fail')gateStatus.set(g,'fail');else if(g&&c.status==='unknown'&&gateStatus.get(g)!=='fail')gateStatus.set(g,'unknown');}
 gates.forEach(li=>{const g=li.textContent.slice(0,2);const s=gateStatus.get(g);li.dataset.status=s||'unknown';});
 const host=$('#findings');host.replaceChildren();
 const findings=checks.filter(x=>x.status!=='pass');
 if(!findings.length){host.textContent='No non-passing findings. Review the full JSON report for passed checks.';return;}
 for(const f of findings){const card=document.createElement('article');card.className='finding';const top=document.createElement('header');const id=document.createElement('code');id.textContent=f.checkId;const badge=document.createElement('span');badge.className='badge '+f.status;badge.textContent=f.status.toUpperCase();top.append(id,badge);const title=document.createElement('h3');title.textContent=f.title||f.checkId;const detail=document.createElement('p');detail.textContent=f.detail||JSON.stringify(f.evidence||{});const spec=document.createElement('p');spec.textContent='Spec: '+(f.specRef||'not supplied');const fix=document.createElement('p');fix.className='fix';const b=document.createElement('b');b.textContent='Fix: ';fix.append(b,document.createTextNode(f.fix||'No remediation supplied by this check.'));card.append(top,title,detail,spec,fix);host.append(card);}
 const origin=report.targetOrigin;consentButton.disabled=!origin;consentButton.dataset.origin=origin||'';$('#consent-origin').textContent=origin||'No peer origin available';
}
form.addEventListener('submit',async e=>{e.preventDefault();const url=input.value.trim();if(!url)return;state.textContent='Running deterministic, consent and BYOK checks…';$('#findings').textContent='Audit in progress…';try{const report=await runHandshake(url,{uiDeps});render(report);state.textContent='Audit complete · '+report.summary.pass+' pass / '+report.summary.fail+' fail / '+report.summary.unknown+' unknown';}catch(err){state.textContent='Audit error: '+err.message;$('#findings').textContent=err.stack||err.message;}});
consentButton.addEventListener('click',()=>{const origin=consentButton.dataset.origin;if(!origin)return;consentDialog.showModal();});
$('#consent-approve').addEventListener('click',async e=>{e.preventDefault();consentDialog.close();const origin=consentButton.dataset.origin;try{await consent.requestConsent({origin,purpose:'Inspect public agent manifest and declared network metadata',kind:'fetch'});state.textContent='Consent recorded for '+origin;}catch(err){state.textContent='Consent error: '+err.message;}});
window.addEventListener('peerpass:report',e=>render(e.detail));
