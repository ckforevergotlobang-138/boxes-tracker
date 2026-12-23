import {T,PAY,DEFAULT_RATES,num,cents,rate,value,count,today,calc,phoneKey,sameNumber} from './shared/boxes.js';
import {api,newId} from './api.js';

const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const usd=v=>{v=cents(v);return (v<0?'-$':'$')+Math.abs(v).toLocaleString('en-SG',{minimumFractionDigits:Number.isInteger(v)?0:2,maximumFractionDigits:2})};
const day=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s||'');return m?new Date(+m[1],m[2]-1,+m[3]):null};
const nice=s=>{const d=day(s);return d?d.toLocaleDateString('en-SG',{day:'numeric',month:'short',year:'numeric'}):'No date'};
const plural=(n,w='box')=>n+' '+w+(n===1?'':w==='box'?'es':'s');

/* carton drawing: k = sn, sr, bn, br; txt = number stencilled on the front */
function carton(k,txt){
  const rec=k[1]==='r',f=rec?'#b27d47':'#e5b67c',s=rec?'#8c5e31':'#c48f54',t=rec?'#cb9760':'#f3cf9f',tp=rec?'#93683b':'#d39c5c',t2=String(txt??'');
  return `<svg viewBox="0 0 120 108" aria-hidden="true"><path d="M4 28 24 6H118L98 28Z" fill="${t}"/><path d="M98 28 118 6V84L98 106Z" fill="${s}"/><path d="M4 28H98V106H4Z" fill="${f}"/><path d="M43 28 63 6H75L55 28Z" fill="${tp}"/><path d="M43 28H55V42l-3-2-3 2-3-2-3 2Z" fill="${tp}"/>${rec?'<g transform="translate(84 92)" fill="none" stroke="#4a2f14" stroke-width="2.4" stroke-linejoin="round"><path d="M-3-4 0-9 4-3M6 0 8 4H1M-3 4H-8L-5-1"/></g>':'<path d="M80 98V85M76 89l4-4 4 4M90 98V85M86 89l4-4 4 4" fill="none" stroke="#6b4319" stroke-width="2.2"/>'}${t2?`<text x="${t2.length>2?47:51}" y="${t2.length>3?80:84}" text-anchor="middle" font-size="${t2.length>3?26:t2.length>2?34:42}" fill="#2e1c0a">${esc(t2)}</text>`:''}</svg>`}

/* ---------- state ---------- */
let ready=false,orders=[],rates={...DEFAULT_RATES},tab='out',shown=60,openId=null,form=null,active=0,hits=[];
const words=q=>T.filter(([k])=>num(q?.[k])).map(([k,s,t])=>`${num(q[k])} ${s.toLowerCase()} ${t.toLowerCase()}`).join(', ');
const boxTable=(o,c)=>`<table class="mini"><thead><tr><th>Boxes</th><th>Sent</th><th>Back</th><th>${o.closed?'Kept':'Out'}</th></tr></thead>${['New','Recycled'].map(g=>{const l=T.filter(([k,,t])=>t===g&&num(o.sent?.[k]));if(!l.length)return '';const sum=q=>l.reduce((a,[k])=>a+num(q[k]),0);
  return `<tbody><tr class="grp"><td>${g}, ${usd(rate(o,l[0][0]))} each</td><td>${sum(o.sent)}</td><td>${sum(c.back)}</td><td>${sum(c.left)}</td></tr>${l.map(([k,s])=>`<tr><td><span class="z${k[0]}">${carton(k)}</span>${s}</td><td>${num(o.sent[k])}</td><td>${c.back[k]}</td><td>${c.left[k]}</td></tr>`).join('')}</tbody>`}).join('')}</table>`;
const addresses=o=>`<div class="addr"><span>Deliver to:</span> ${esc(o.address)}</div>${o.collect?`<div class="addr"><span>Collect from:</span> ${esc(o.collect)}</div>`:''}`;
const by=id=>orders.find(o=>o.id===id);

/* ---------- list ---------- */
const TABS={out:['Boxes out',o=>o.c.nOut>0],due:['To refund',o=>o.c.due>0],done:['Done',o=>!o.c.nOut&&!o.c.due],all:['All',()=>true]};
function render(){
  const tot={},m={held:0,owed:0,due:0};
  for(const o of orders){o.c=calc(o);m.held+=o.c.held;m.owed+=o.c.owed;m.due+=o.c.due;if(!o.c.soon)for(const [k] of T)tot[k]=(tot[k]||0)+num(o.c.out[k])}
  $('boxes').innerHTML=['New','Recycled'].map(g=>{const l=T.filter(x=>x[2]===g);return `<section><h3>${g}${ready?': '+l.reduce((a,[k])=>a+(tot[k]||0),0):''}</h3>${l.map(([k,s])=>`<div>${carton(k,ready?tot[k]||0:'')}${s}</div>`).join('')}</section>`}).join('');
  for(const [id,v] of [['mHeld',m.held],['mOwed',m.owed],['mDue',m.due]])$(id).textContent=ready?usd(v):'–';
  $('tabs').innerHTML=Object.entries(TABS).map(([k,[l,f]])=>`<button type="button" data-tab="${k}" aria-pressed="${k===tab}">${l}${ready?' '+orders.filter(f).length:''}</button>`).join('');
  const rows=orders.filter(TABS[tab][1]);
  const dir=$('sort').value==='old'?1:-1;
  rows.sort((a,b)=>$('sort').value==='move'?String(a.move||'9999').localeCompare(String(b.move||'9999')):dir*(String(a.date).localeCompare(String(b.date))||num(a.at)-num(b.at)));
  $('list').innerHTML=rows.slice(0,shown).map(o=>{const c=o.c;
    return `<li><div><button type="button" class="who" data-open="${esc(o.id)}">${esc(o.name)}</button><div class="big">${esc(o.phone)}</div>${addresses(o)}<div class="sub">${c.soon?'Delivery on':'Delivered'} ${esc(nice(o.date))}</div>${o.move?`<div class="sub">Moving date ${esc(nice(o.move))}</div>`:''}</div>
    <div>${boxTable(o,c)}${c.got?`<div class="dep">Deposit collected <b>${usd(c.total)}</b> (${esc(o.deposit)})</div>`:''}${c.due?`<div class="red">Refund ${usd(c.due)} to pay</div>`:''}${c.owed?`<div class="red">Deposit ${usd(c.owed)} not collected yet</div>`:''}${c.rf?`<div>Refund <b>${usd(c.paid)}</b> paid (${esc(c.rf.paidBy)})</div>`:''}</div>
    <div class="side">${c.nOut?`<button type="button" data-ret="${esc(o.id)}">Collect boxes</button>`:`<button type="button" data-open="${esc(o.id)}">${c.due?'Pay refund':'View'}</button>`}<button type="button" class="txt" data-edit="${esc(o.id)}" aria-label="Edit ${esc(o.name)}">Edit</button><button type="button" class="txt" data-del="${esc(o.id)}" aria-label="Delete ${esc(o.name)}">Delete</button></div></li>`}).join('');
  $('more').hidden=rows.length<=shown;$('csv').hidden=!orders.length;
  const e=$('empty');e.hidden=!ready||rows.length>0;
  if(!e.hidden)e.innerHTML=!orders.length?`${carton('bn')}<h2>No deliveries yet</h2><p>Add one each time boxes go out. When the customer returns them, search their mobile number and tap Collect boxes.</p><button type="button" class="go" data-new>Add first delivery</button>`:`<p>${tab==='due'?'No refunds to pay.':tab==='out'?'No boxes are out with customers.':'Nothing here yet.'}</p>`;
  if(openId){if(by(openId))drawView();else{openId=null;$('vDlg').close()}}
  if($('sDlg').open)search(true);
}

/* ---------- customer record ---------- */
let sure='';
function drawView(){
  const o=by(openId),c=o.c||(o.c=calc(o));$('vH').textContent=o.name;
  const act=document.activeElement?.dataset?.do;
  const ask=(key,label,q,yes)=>sure===key?`<span class="lab" style="flex-basis:100%;margin:0">${q}</span><button type="button" data-do="${key}">${yes}</button><button type="button" data-do="no">Cancel</button>`:`<button type="button" data-do="ask|${key}">${label}</button>`;
  $('vBody').innerHTML=`<div><a href="tel:${esc(String(o.phone).replace(/[^\d+]/g,''))}" style="color:var(--link);font-weight:600">${esc(o.phone)}</a>${addresses(o)}<p class="sub">${c.soon?'Delivery on':'Delivered'} ${esc(nice(o.date))}</p><p class="sub">Moving date ${o.move?esc(nice(o.move)):'not set'}</p>${o.note?`<p class="sub">Note: ${esc(o.note)}</p>`:''}</div>
  ${boxTable(o,c)}
  ${c.got?`<table class="cash"><tbody><tr><td>Deposit collected (${esc(o.deposit)})</td><td>${usd(c.total)}</td></tr><tr><td>For boxes returned${c.nOut?' so far':''}</td><td>${usd(c.backValue)}</td></tr>${count(c.left)?`<tr><td>For boxes ${o.closed?'the customer kept':'still out'}</td><td>${usd(value(o,c.left))}</td></tr>`:''}</tbody></table>`:`<div><p class="red" style="margin-bottom:8px">Deposit ${usd(c.total)} not collected yet</p><p class="lab">Mark as collected by</p><div class="acts">${PAY.map(p=>`<button type="button" data-do="dep|${p}">${p}</button>`).join('')}</div></div>`}
  ${c.rf?`<div><p class="big">Refund ${usd(c.paid)} paid by ${esc(c.rf.paidBy)} on ${esc(nice(c.rf.paidOn))}</p><button type="button" class="txt" data-do="unpay">Mark refund as not paid</button></div>`:c.due?`<div><p class="red" style="margin-bottom:8px">Refund ${usd(c.due)} to pay</p><p class="lab">Mark as paid by</p><div class="acts">${PAY.map(p=>`<button type="button" data-do="pay|${p}">${p}</button>`).join('')}</div></div>`:c.got&&c.nOut?`<p class="sub">Refund is paid one time, after all boxes are back.</p>`:''}
  ${c.nOut?`<div class="acts"><button type="button" class="go" data-do="collect">Collect boxes</button></div>`:''}
  ${c.rets.length?`<h3>Returns</h3>`+c.rets.map(r=>`<div class="ret"><div><b>${esc(nice(r.date))}</b>: ${esc(words(r.qty))}</div>${r.address?`<div class="addr"><span>Collected from:</span> ${esc(r.address)}</div>`:''}<div class="acts">${o.closed?'':`<button type="button" class="txt" data-do="fix|${esc(r.id)}">Edit return</button>`}${c.rf?'':sure==='void|'+r.id?`<span class="lab" style="flex-basis:100%;margin:0">Delete this return? The boxes go back to still out.</span><button type="button" data-do="void|${esc(r.id)}">Delete return</button><button type="button" data-do="no">Cancel</button>`:`<button type="button" class="txt" data-do="ask|void|${esc(r.id)}">Delete return</button>`}</div></div>`).join(''):''}
  <div class="ret"><div class="acts"><button type="button" data-do="edit">Edit details</button>${o.closed?c.rf?'':`<button type="button" data-do="reopen">Reopen</button>`:c.nOut&&!c.soon?ask('close','Customer keeps the rest',`Close this delivery? The customer keeps ${plural(c.nOut)}.${c.got?` You keep ${usd(value(o,c.out))} and refund ${usd(c.backValue)}.`:''}`,'Close delivery'):''}<button type="button" data-del="${esc(o.id)}">Delete</button></div></div><p class="err" id="vErr" role="alert"></p>`;
  if(act)[...$('vBody').querySelectorAll('[data-do]')].find(b=>b.dataset.do===act)?.focus();
}
function view(id){openId=id;sure='';drawView();if(!$('vDlg').open)$('vDlg').showModal()}

/* ---------- saving ---------- */
const why=e=>e?.status===401?'You were signed out. Sign in, then save again. Nothing you typed is lost.':e?.status>=400&&e.status<500?e.message:'Not saved. Check your connection and try again.';
function toast(t){const x=$('toast');x.textContent=t;x.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>x.hidden=true,4500)}
let busy=false;
async function save(errId,btn,fn){
  const say=t=>{const e=$(errId);if(e)e.textContent=t};
  if(busy)return false;
  if(!ready){say('Not connected yet. Wait a moment and try again.');return false}
  busy=true;if(btn)btn.disabled=true;say('');
  try{await fn();return true}catch(e){say(why(e));return false}finally{busy=false;if(btn)btn.disabled=false}
}

/* ---------- quantity steppers ---------- */
function steppers(host,p,lines){host.innerHTML=lines.map(([k,s,t,hint,max])=>`<div><span class="${k[0]==='s'?'s':''}">${carton(k)}</span><label for="${p}${k}">${s} ${t.toLowerCase()}<small>${hint}</small></label><div class="step"><button type="button" data-by="-1" aria-label="One less ${s.toLowerCase()} ${t.toLowerCase()}">−</button><input id="${p}${k}" type="number" inputmode="numeric" min="0" max="${max}" step="1" value="0"><button type="button" data-by="1" aria-label="One more ${s.toLowerCase()} ${t.toLowerCase()}">+</button></div></div>`).join('')}
const readQ=p=>Object.fromEntries(T.map(([k])=>[k,Math.floor(num($(p+k)?.value))]));
const writeQ=(p,q)=>{for(const [k] of T)if($(p+k))$(p+k).value=num(q?.[k])};
for(const h of ['dQty','rQty']){
  $(h).addEventListener('click',e=>{const b=e.target.closest('[data-by]');if(!b)return;const i=b.parentNode.querySelector('input');i.value=Math.min(num(i.max),Math.max(0,Math.floor(num(i.value))+ +b.dataset.by));i.dispatchEvent(new Event('input',{bubbles:true}))});
  $(h).addEventListener('focusin',e=>{if(e.target.matches('input'))e.target.select()});
}
const opts=(el,first)=>el.innerHTML=(first?`<option value="">${first}</option>`:'')+PAY.map(p=>`<option>${p}</option>`).join('');
opts($('fDep'),'Not collected yet');opts($('rDep'),'Not collected');opts($('rPay'),'Not paid yet');

/* ---------- delivery form ---------- */
const F={name:'fName',phone:'fPhone',address:'fAddr',collect:'fCol',date:'fDate',move:'fMove',deposit:'fDep',note:'fNote'};
function deliveryForm(id,vals){
  const o=id&&by(id),r=o?o.rates:(vals?.rates||rates);
  form={kind:'d',id:id||null,newId:id?null:newId(),rates:{...r}};
  $('dH').textContent=o?'Edit delivery':'New delivery';$('dSave').textContent=o?'Save changes':'Save delivery';$('dErr').textContent='';
  steppers($('dQty'),'d_',T.map(([k,s,t])=>[k,s,t,`${usd(rate(form,k))} deposit each`,9999]));
  const v=vals||o||{date:today()};
  for(const k in F)$(F[k]).value=v[k]??'';
  writeQ('d_',v.sent);dSum();dSame();$('dDlg').showModal();if(!o)$('fPhone').focus();
}
function dSum(){const q=readQ('d_'),n=count(q);$('dTotal').textContent=usd(value(form,q));$('dCount').textContent=n?'for '+plural(n):''}
$('dQty').addEventListener('input',dSum);
// One mobile number, one unfinished delivery: point to the existing one while typing.
function dSame(){const p=$('fPhone').value,o=phoneKey(p).length>=8&&sameNumber(orders,form.id,p);$('dSame').hidden=!o;
  $('dSame').innerHTML=o?`<p>This mobile number already has a delivery for <b>${esc(o.name)}</b>. To send more boxes, edit that one.</p><button type="button" class="txt" data-go="${esc(o.id)}">Open ${esc(o.name)}</button>`:'';return o}
$('fPhone').addEventListener('input',dSame);
const readD=()=>({...Object.fromEntries(Object.entries(F).map(([k,i])=>[k,$(i).value.trim()])),sent:readQ('d_')});
$('dForm').addEventListener('submit',async e=>{e.preventDefault();
  const v=readD(),bad=(t,i)=>{$('dErr').textContent=t;$(i)?.focus()},o=form.id&&by(form.id);
  if(form.id&&!o)return bad('This record was deleted by someone else.');
  if(!v.name)return bad('Enter the contact person.','fName');
  if(phoneKey(v.phone).length<8)return bad('Enter a mobile number with at least 8 digits.','fPhone');
  if((!o||phoneKey(o.phone)!==phoneKey(v.phone))&&dSame())return bad('This mobile number is already in use.','fPhone');
  if(!v.address)return bad('Enter the delivery address.','fAddr');
  if(!day(v.date))return bad('Choose the date of delivery.','fDate');
  if(v.move&&v.move<v.date)return bad('The moving date is before the delivery date. Check both dates.','fMove');
  if(!count(v.sent))return bad('Enter at least one box.','d_sn');
  if(o){const c=calc(o);for(const [k,s,t] of T)if(v.sent[k]<c.back[k])return bad(`${c.back[k]} ${s.toLowerCase()} ${t.toLowerCase()} already returned, so sent cannot be lower.`,'d_'+k);
    if(c.rf&&T.some(([k])=>v.sent[k]!==num(o.sent?.[k])))return bad('The refund is already paid. Mark it as not paid before changing box numbers.');
    if(!v.deposit&&c.paid)return bad('A refund was already paid, so the deposit must stay as collected.','fDep')}
  const f=form;
  if(await save('dErr',$('dSave'),()=>o?api.update(f.id,v):api.create(f.newId,v))){
    $('dDlg').close();if(!o){tab='out';render()}toast(o?'Changes saved':`Saved. ${plural(count(v.sent))} for ${v.name}`)}
});

/* ---------- return form ---------- */
// When a return is being edited, the sums start from the record without that return.
const base=o=>form.edit&&o.returns?.[form.rid]?{...o,returns:{...o.returns,[form.rid]:{void:true}}}:o;
function returnForm(id,vals,edit){
  const o=by(id);if(!o)return;const old=edit&&o.returns?.[edit];if(edit&&!old)return;
  form={kind:'r',id,rid:edit||newId(),edit:!!edit};vals=vals||old;const c=calc(base(o));
  $('rH').textContent=edit?'Edit return':'Collect boxes';$('rSave').textContent=edit?'Save changes':'Save return';
  $('rErr').textContent='';$('rWho').innerHTML=`<b>${esc(o.name)}</b>, ${esc(o.phone)}<br><span class="sub">Delivered to: ${esc(o.address)}<br>${c.soon?'Delivery on':'Delivered'} ${esc(nice(o.date))}${o.move?`<br>Moving date ${esc(nice(o.move))}`:''}</span>`;
  steppers($('rQty'),'r_',T.filter(([k])=>c.left[k]).map(([k,s,t])=>[k,s,t,`${c.left[k]} still out, ${usd(rate(o,k))} each`,c.left[k]]));
  writeQ('r_',vals?.qty);$('rCol').value=vals?.address??(edit?'':o.collect||'');$('rDate').value=vals?.date||today();$('rDep').value=vals?.deposit||'';$('rPay').value=vals?.paidBy||'';
  $('rDepW').hidden=c.got;rSum();if($('vDlg').open){openId=null;$('vDlg').close()}$('rDlg').showModal();
}
const rGot=()=>PAY.includes(by(form.id)?.deposit)||!!$('rDep').value;
function rAfter(o){const c=calc(base(o)),q=readQ('r_'),left=T.reduce((a,[k])=>a+Math.max(0,c.left[k]-q[k]),0);return {left,last:!left&&count(q)>0,refund:cents(c.backValue+value(o,q)-c.paid)}}
function rSum(){const o=by(form.id);if(!o)return;const rf=calc(o).rf;if(rf){$('rTotal').textContent=usd(rf.amount);$('rLab').textContent='Refund already paid';$('rHint').hidden=$('rPayW').hidden=true;return}
  const a=rAfter(o),got=rGot();$('rTotal').textContent=usd(got?a.refund:0);$('rLab').textContent=a.last?'Refund to customer':'Refund so far';$('rHint').hidden=a.last||!got;$('rHint').textContent=`Do not refund yet. Pay one time, after all boxes are back. ${plural(a.left)} still out after this.`;$('rPayW').hidden=!got||!a.last}
$('rForm').addEventListener('input',()=>{$('rErr').textContent='';rSum()});
$('dForm').addEventListener('input',()=>$('dErr').textContent='');
$('rSame').addEventListener('click',()=>{const o=by(form.id);if(o){$('rCol').value=o.address;$('rErr').textContent=''}});
$('rAll').addEventListener('click',()=>{const o=by(form.id);if(o){writeQ('r_',calc(base(o)).left);rSum()}});
const readR=()=>({qty:readQ('r_'),address:$('rCol').value.trim(),date:$('rDate').value,deposit:$('rDep').value,paidBy:$('rPay').value});
$('rForm').addEventListener('submit',async e=>{e.preventDefault();
  const v=readR(),o=by(form.id),bad=(t,i)=>{$('rErr').textContent=t;$(i)?.focus()};
  if(!o)return bad('This record was deleted by someone else.');
  const c=calc(base(o)),got=rGot(),a=rAfter(o),paidBy=got&&a.last?v.paidBy:'';
  if(!count(v.qty))return bad('Enter how many boxes came back.');
  for(const [k,s,t] of T)if(v.qty[k]>c.left[k])return bad(`Only ${c.left[k]} ${s.toLowerCase()} ${t.toLowerCase()} ${form.edit?'can be returned':'still out'}.`,'r_'+k);
  if(!v.address)return bad('Enter the collection address.','rCol');
  if(!day(v.date))return bad('Choose the date of return.','rDate');
  if(v.date<o.date)return bad(`The date of return is before the delivery date, ${nice(o.date)}. If the boxes went out earlier, change the delivery date in Edit details first.`,'rDate');
  const f=form,patch={returns:{[f.rid]:{qty:v.qty,date:v.date,address:v.address}}};
  if(!f.edit||calc(o).rets.at(-1)?.id===f.rid)patch.collect=v.address;
  if(paidBy&&!c.rf)patch.refund={paidBy,paidOn:today()};
  if(!c.got&&v.deposit)patch.deposit=v.deposit;
  if(await save('rErr',$('rSave'),()=>api.update(f.id,patch))){$('rDlg').close();toast(f.edit?'Return changed':`${plural(count(v.qty))} collected. ${!a.last?`${a.left} still out`:!got?'All back, deposit was not collected':paidBy?`All back. Refund ${usd(a.refund)} paid by ${paidBy}`:`All back. Refund ${usd(a.refund)} to pay`}`)}
});

/* ---------- rates ---------- */
$('rateBtn').addEventListener('click',()=>{$('pNew').value=rates.new;$('pRec').value=rates.recycled;$('pErr').textContent='';$('pDlg').showModal()});
$('pForm').addEventListener('submit',async e=>{e.preventDefault();const a=$('pNew').value,b=$('pRec').value;
  if(a===''||b===''||!(a>=0)||!(b>=0)){$('pErr').textContent='Enter both rates.';return}
  if(await save('pErr',$('pSave'),()=>api.rates({new:cents(+a),recycled:cents(+b)}))){$('pDlg').close();toast('Rates saved')}});

/* ---------- clicks ---------- */
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if('x' in d){b.closest('dialog').close()}
  else if('new' in d||b.id==='newBtn')deliveryForm();
  else if(d.open)view(d.open);
  else if(d.ret)returnForm(d.ret);
  else if(d.edit)deliveryForm(d.edit);
  else if(d.del)askDelete(d.del);
  else if(d.go){$('dDlg').close();view(d.go)}
  else if(d.tab){tab=d.tab;shown=60;render()}
  else if(d.do){
    const id=openId,o=by(id),[a,x]=d.do.split('|');if(!o)return;const up=d=>api.update(id,d),run=(f,t)=>save('vErr',b,f).then(ok=>{if(ok){sure='';if(t)toast(t);if(openId&&by(openId))drawView()}return ok});
    if(a==='ask'){sure=d.do.slice(4);drawView()}
    else if(a==='no'){sure='';drawView()}
    else if(a==='edit'){openId=null;$('vDlg').close();deliveryForm(id)}
    else if(a==='collect')returnForm(id);
    else if(a==='fix')returnForm(id,null,x);
    else if(a==='dep')run(()=>up({deposit:x}),'Deposit marked as collected');
    else if(a==='pay')run(()=>up({refund:{paidBy:x,paidOn:today()}}),'Refund marked as paid');
    else if(a==='unpay')run(()=>up({refund:null}),'Refund marked as not paid');
    else if(a==='void')run(()=>up({returns:{[x]:{void:true}}}),'Return deleted');
    else if(a==='close')run(()=>up({closed:true}),'Delivery closed');
    else if(a==='reopen')run(()=>up({closed:false}),'Delivery reopened');
  }
});
let toDelete=null;
function askDelete(id){const o=by(id);if(!o)return;const c=calc(o);toDelete=id;$('cErr').textContent='';
  $('cText').innerHTML=`<b>${esc(o.name)}</b>, ${esc(o.phone)}<br>${c.nOut?`${plural(c.nOut)} still ${c.soon?'to deliver':'out'}. `:''}${c.held?`${usd(c.held)} deposit still held. `:''}The delivery and all its returns are deleted. This cannot be undone.`;$('cDlg').showModal()}
$('cGo').addEventListener('click',async()=>{const id=toDelete,name=by(id)?.name;if(await save('cErr',$('cGo'),()=>api.remove(id))){$('cDlg').close();toast(`${name||'Entry'} deleted`)}});
for(const i of ['dDlg','rDlg'])$(i).addEventListener('close',()=>form=null);
$('vDlg').addEventListener('close',()=>{openId=null;sure=''});
$('vDlg').addEventListener('click',e=>{if(e.target===$('vDlg'))$('vDlg').close()});
$('sort').addEventListener('change',render);
$('more').addEventListener('click',()=>{shown+=60;render()});

/* ---------- export ---------- */
const flat=o=>{const c=calc(o),r={'Contact person':o.name,'Mobile number':o.phone,'Delivery address':o.address,'Collection address':o.collect||'','Date of delivery':o.date,'Moving date':o.move||''};
  for(const [k,s,t] of T){const n=`${s} ${t.toLowerCase()}`;r[n+' sent']=num(o.sent?.[k]);r[n+' returned']=c.back[k]}
  return {...r,'Boxes still out':c.nOut,'Deposit ($)':c.total,'Deposit collected by':c.got?o.deposit:'Not collected','Last return':c.rets.at(-1)?.date||'','Refund paid ($)':c.paid,'Refund paid on':c.rf?.paidOn||'','Refund to pay ($)':c.due,'Status':c.nOut?(c.soon?'To deliver':'With customer'):c.due?'Refund to pay':o.closed?'Closed':'Done','Note':o.note||''}};
$('csv').addEventListener('click',()=>{const rows=orders.map(flat),h=Object.keys(rows[0]),cell=v=>{v=String(v??'');if(/^[=+\-@\t\r]/.test(v)&&!/^\+[\d\s-]+$/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
  saveFile(`box-deliveries-${today()}.csv`,'\ufeff'+[h,...rows.map(r=>h.map(k=>r[k]))].map(r=>r.map(cell).join(',')).join('\r\n'))});
let saveFile=(name,text)=>{const url=URL.createObjectURL(new Blob([text],{type:'text/csv'}));Object.assign(document.createElement('a'),{href:url,download:name}).click();setTimeout(()=>URL.revokeObjectURL(url),5000)};

/* ---------- search pop-up ---------- */
function mark(text,q){text=String(text??'');const i=q?text.toLowerCase().indexOf(q):-1;return i<0?esc(text):esc(text.slice(0,i))+'<mark>'+esc(text.slice(i,i+q.length))+'</mark>'+esc(text.slice(i+q.length))}
function search(keep){
  const q=$('q').value.trim().toLowerCase(),raw=q.replace(/\D/g,''),digits=q.startsWith('+65')?raw.slice(2):phoneKey(raw),byPhone=/^[\d\s+()-]+$/.test(q),was=keep&&hits[active]?.id;
  hits=orders.filter(o=>!q||(byPhone?phoneKey(o.phone).includes(digits):[o.name,o.address,o.collect].some(t=>String(t??'').toLowerCase().includes(q))))
    .sort((a,b)=>(b.c.nOut>0)-(a.c.nOut>0)||String(b.date).localeCompare(a.date)||num(b.at)-num(a.at));
  const total=hits.length;hits=hits.slice(0,q?30:8);active=Math.max(0,hits.findIndex(o=>o.id===was));
  $('hitNote').textContent=!orders.length?'No deliveries saved yet.':!q?'Latest customers':!total?'No customer has that mobile number.':plural(total,'customer')+(total>30?' found, showing the first 30':' found');
  $('hits').innerHTML=hits.map((o,i)=>{const c=o.c,by=g=>T.filter(x=>x[2]===g).reduce((a,[k])=>a+num(c.out[k]),0);
    return `<div class="hit" role="option" id="hit${i}" data-hit="${i}" aria-selected="${i===active}"><div><strong>${mark(o.phone,q)}</strong><div>${mark(o.name,q)}</div><div class="sub">${mark(o.collect||o.address,q)}</div></div>
    <div class="r">${c.nOut?`<div class="big">${plural(c.nOut)} ${c.soon?'to deliver':'out'}</div><div class="sub">${by('New')} new, ${by('Recycled')} recycled</div>`:`<div class="big">${o.closed?'Closed':'All boxes back'}</div>`}${c.due?`<div class="red">Refund ${usd(c.due)} to pay</div>`:c.owed?`<div class="red">Deposit ${usd(c.owed)} not collected</div>`:''}</div></div>`}).join('');
  pick(active,!keep);
}
function pick(i,scroll){active=Math.min(Math.max(i,0),Math.max(hits.length-1,0));for(const el of $('hits').children)el.setAttribute('aria-selected',el.id==='hit'+active);
  if(hits.length)$('q').setAttribute('aria-activedescendant','hit'+active);else $('q').removeAttribute('aria-activedescendant');if(scroll)$('hit'+active)?.scrollIntoView({block:'nearest'})}
function openHit(i){const o=hits[i];if(o){$('sDlg').close();view(o.id)}}
function openSearch(){if(document.querySelector('dialog[open]'))return;$('q').value='';search();$('sDlg').showModal();$('q').focus()}
$('findBtn').addEventListener('click',openSearch);
$('q').addEventListener('input',()=>search());
$('q').addEventListener('keydown',e=>{if(e.isComposing)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();pick(active+(e.key==='ArrowDown'?1:-1),true)}
  else if(e.key==='Enter'){e.preventDefault();openHit(active)}});
$('hits').addEventListener('pointermove',e=>{const h=e.target.closest('[data-hit]');if(h&&+h.dataset.hit!==active)pick(+h.dataset.hit)});
$('hits').addEventListener('click',e=>{const h=e.target.closest('[data-hit]');if(h)openHit(+h.dataset.hit)});
$('sDlg').addEventListener('click',e=>{if(e.target===$('sDlg'))$('sDlg').close()});
const mac=/Mac|iPhone|iPad/.test(navigator.platform);$('kbd').textContent=mac?'\u2318 K':'Ctrl K';
addEventListener('keydown',e=>{const typing=/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  if((e.key.toLowerCase()==='k'&&(e.metaKey||e.ctrlKey)&&!e.altKey&&!e.shiftKey)||(e.key==='/'&&!typing&&!e.metaKey&&!e.ctrlKey)){e.preventDefault();openSearch()}});

/* ---------- sign in and loading ---------- */
const say=t=>{$('msg').textContent=t;$('msg').hidden=!t};
api.onRecords=s=>{rates=s.rates;orders=Object.entries(s.orders).map(([id,o])=>({...o,id}));ready=true;say('');render()};
api.onSignedOut=reason=>{const setup=reason==='setup';
  $('lH').textContent=setup?'Setup is not finished':'Sign in';$('lBox').hidden=setup;$('lErr').textContent='';$('lGo').textContent=setup?'Check again':'Sign in';
  $('lText').textContent=setup?'This app is locked until its owner sets a staff password. In Vercel, open the boxes-tracker project, then Settings, Environment Variables. Add APP_PASSWORD with at least 12 characters for Production, then redeploy.':'Enter the staff password to open the box tracker.';
  if(!$('lDlg').open)$('lDlg').showModal()};
$('lDlg').addEventListener('cancel',e=>e.preventDefault());
$('lDlg').addEventListener('close',()=>{if(!api.signedIn)$('lDlg').showModal()});
$('lForm').addEventListener('submit',async e=>{e.preventDefault();$('lErr').textContent='';$('lGo').disabled=true;
  try{if(!$('lBox').hidden)await api.login($('lPw').value);await api.load();$('lPw').value='';$('lDlg').close()}
  catch(x){if(!['setup','signed_out'].includes(x.message))$('lErr').textContent=x.status===401?'Wrong password.':x.status?x.message:'No connection. Try again.'}
  finally{$('lGo').disabled=false}});
$('outBtn').addEventListener('click',async()=>{try{await api.logout();location.reload()}catch{toast('Could not sign out. Check your connection.')}});

async function load(){try{await api.load()}catch(e){if(!e.status||e.status>=500&&e.message!=='setup')say(ready?'Connection lost. The records below may be out of date.':'Could not load the records. Trying again soon.')}}
// Pick up what other staff saved: on return to the page, and each minute while it is in use.
let used=Date.now();for(const t of ['pointerdown','keydown'])addEventListener(t,()=>used=Date.now(),{passive:true,capture:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&api.signedIn)load()});
setInterval(()=>{if(!document.hidden&&!$('lDlg').open&&(!ready||Date.now()-used<3e5))load()},60000);
render();load();
