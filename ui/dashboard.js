import { runHandshake } from '../scripts/handshake.mjs';
import { ConsentController } from './consent.mjs';
import { ByokStore, renderByokPanel } from './byok.mjs';
const $=s=>document.querySelector(s),form=$('#audit-form'),input=$('#target-url'),state=$('#audit-state'),dlg=$('#consent-dialog');
let consentResolve=null;
const consent=new ConsentController({document,localStorage,sessionStorage,confirmFn:({origin,purpose})=>new Promise(resolve=>{
 $('#consent-origin').textContent=origin+' — '+purpose;consentResolve=resolve;dlg.showModal();
})});
const byok=new ByokStore({localStorage});renderByokPanel($('#byok-panel'),byok,{document});
function render(report){
 const checks=report.checks||[],rank={pass:1,unknown:2,fail:3},unique=new Map();
 for(const c of checks){const id=c.checkId||c.id;if(!id)continue;const s=rank[c.status]?c.status:'unknown';if(!unique.has(id)||rank[s]>rank[unique.get(id).status])unique.set(id,{...c,status:s});}
 const rows=[...unique.values()];$('#verdict').textContent=report.summary.certificateIssued?'CERTIFIED':report.summary.fail?'FAILED':'INCOMPLETE';
 $('#check-count').textContent=String(rows.length);$('#finding-count').textContent=String(rows.filter(c=>c.status!=='pass').length);$('#run-id').textContent=report.timestamp||'—';
 const gates=[...document.querySelectorAll('#gates li')],gs=new Map();
 for(const c of rows){if(!c.gate)continue;if(!gs.has(c.gate))gs.set(c.gate,'pass');if(c.status==='fail')gs.set(c.gate,'fail');else if(c.status==='unknown'&&gs.get(c.gate)!=='fail')gs.set(c.gate,'unknown');}
 gates.forEach(li=>{li.dataset.status=gs.get(li.textContent.slice(0,2))||'unknown';});
 const host=$('#findings');host.replaceChildren();const findings=rows.filter(c=>c.status!=='pass');
 if(!findings.length){host.textContent='No non-passing findings. Inspect the full report for passed checks.';return;}
 for(const f of findings){const card=document.createElement('article');card.className='finding';const top=document.createElement('header'),id=document.createElement('code'),badge=document.createElement('span');id.textContent=f.checkId;badge.className='badge '+f.status;badge.textContent=f.status.toUpperCase();top.append(id,badge);const h=document.createElement('h3');h.textContent=f.title||f.checkId;const detail=document.createElement('p');detail.textContent=f.detail||JSON.stringify(f.evidence||{});const spec=document.createElement('p');spec.textContent='Spec: '+(f.specRef||'not supplied');const fix=document.createElement('p');fix.className='fix';const b=document.createElement('b');b.textContent='Fix: ';fix.append(b,document.createTextNode(f.fix||'No remediation supplied.'));card.append(top,h,detail,spec,fix);host.append(card);}
}
form.addEventListener('submit',async e=>{
 e.preventDefault();let url;try{url=new URL(input.value.trim());if(!['https:','http:'].includes(url.protocol))throw Error('Only HTTP(S) targets are supported.');}catch(err){state.textContent='Invalid target URL: '+err.message;return;}
 state.textContent='Waiting for explicit peer consent…';
 try{const approval=await consent.requestConsent({origin:url.origin,purpose:'Inspect the public agent manifest and declared network metadata',kind:'fetch'});if(!approval.approved){state.textContent='Inspection cancelled — peer consent denied.';return;}
 state.textContent='Consent granted. Running PeerPass checks…';const report=await runHandshake(url.href,{uiDeps:{document,localStorage,sessionStorage}});render(report);state.textContent='Audit complete · '+report.summary.pass+' pass / '+report.summary.fail+' fail / '+report.summary.unknown+' unknown';
 }catch(err){state.textContent='Audit error: '+err.message;$('#findings').textContent=err.stack||err.message;}
});
dlg.addEventListener('close',()=>{if(consentResolve){const approved=dlg.returnValue==='approve';const resolve=consentResolve;consentResolve=null;resolve({approved,remember:false});}});
window.addEventListener('pagehide',()=>{byok.getActive()&&byok.getCredential(byok.getActive().id);});
