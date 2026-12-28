/* ---------- 10. one way to browse: views stand at their place; back and forward; things fly into a board; what a call keeps becomes a thing ---------- */
// at the top only Map and List. Every other view is chosen at the place it belongs to, at the place's own upper edge
const vsw=$('vsw'),flyEl=$('flyers');let VSW=null,VF=null,cMadeN=0;
function renderSwitch(){const all=placeViews(at),cur=viewOf(at),here=all.filter(v=>v.fits&&v.k!=='list'),c=all.find(v=>v.k===cur);
  if(here.length<2&&!S.views.length){vsw.innerHTML='';return}
  vsw.innerHTML=here.map(v=>`<button data-v="${esc(v.k)}" class="${v.k===cur?'on':''}">${ic(v.icon)}${esc(v.name)}</button>`).join('')+`<button data-v="@all" class="more${menuOn?' on':''}" title="All views this space has">${ic('caret-down')}</button>`+(c&&cur!=='list'&&cur!=='graph'?`<em>from ${esc(c.from)}</em>`:'')}
renderNav=function(){const all=placeViews(at),cur=viewOf(at);
  $('views').innerHTML=`<button data-v="graph" class="${cur!=='list'?'on':''}">${ic('graph')}Map</button><button data-v="list" class="${cur==='list'?'on':''}">${ic('list-bullets')}List</button>`;renderSwitch();
  if(menuOn){const other=thingViews(null),row=(v,on)=>`<div class="mi ${on?'':'off'}" ${on?`data-v="${esc(v.k)}"`:''}><span class="ck">${on&&v.k===cur?'✓':''}</span><b>${esc(v.name)}</b><span>${esc(v.what)} · ${esc(v.from)}</span></div>`;
    vmenu.innerHTML=`<small>Views for this place</small>`+all.filter(v=>v.fits).map(v=>row(v,true)).join('')+`<small>Other views in this space</small>`+[...all.filter(v=>!v.fits),...other.filter(v=>v.k!=='plain').map(v=>({...v,what:v.what+', shown in “This thing”'}))].map(v=>row(v,false)).join('')+`<em>Order: mine first, then the space's, then the plain look. A view may read what it shows. To change something it asks.</em>`;vmenu.style.display='block'}};
function switchFrame(){const show=vsw.firstChild&&mapT>=1&&(at===root||ez(at.in)>.6);if(!show){vsw.style.display='none';VSW=null;if(menuOn&&!vsw.firstChild)closeMenu();return}
  vsw.style.display='flex';const w=vsw.offsetWidth,x=clamp(FR.cx-w/2,8,W-w-8),y=Math.max(44,FR.cy-FR.ry+(at===root?0:14));vsw.style.left=x+'px';vsw.style.top=y+'px';VSW=[x-6,y-4,x+w+6,y+32];
  if(menuOn){vmenu.style.left=clamp(FR.cx-170,8,W-348)+'px';vmenu.style.top=y+36+'px';vmenu.style.right='auto'}}
vsw.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.v==='@all'){menuOn=!menuOn;if(!menuOn)vmenu.style.display='none';renderNav()}else setView(b.dataset.v)};
// in the map: far a small sign, nearer a small picture of the view, inside the view itself
function viewSigns(){for(const n of N){if(n.al<.4||n.in>0||n===at||n._row)continue;
    if(!n.kids.length){if(n.R>=14&&n.rec&&S.views.some(v=>v.on==='thing'&&v.kind===n.kind.name)){const x=n.sx+n.R*.74,y=n.sy+n.R*.74;ctx.globalAlpha=n.al;ctx.beginPath();ctx.arc(x,y,7,0,TAU);ctx.fillStyle='#9db8ff';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=BG;ctx.stroke();icon('squares-four',x,y,10,BG)}continue}
    if(n.R<9)continue;const c=chosen.get(nodeKey(n))||(n.rec&&n.rec.look);if(!c||c==='graph'||c==='list')continue;const k=viewOf(n);if(k==='graph'||k==='list')continue;const v=placeViews(n).find(q=>q.k===k);ctx.globalAlpha=n.al;
    if(n.R<24){const x=n.sx+n.R*.74,y=n.sy+n.R*.74;ctx.beginPath();ctx.arc(x,y,8.5,0,TAU);ctx.fillStyle=FLOW;ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=BG;ctx.stroke();icon(v.icon,x,y,12,BG);zones.push([x-9,y-9,18,18,n,'view']);continue}
    const w=98,h=62,x0=n.sx+n.R*.62,y0=n.sy-n.R*.62-h;rrect(x0,y0,w,h,9);ctx.fillStyle='rgba(27,30,69,.97)';ctx.fill();ctx.lineWidth=1.3;ctx.strokeStyle=FLOW;ctx.stroke();
    if(k==='board'){const f=boardFlow(n),st=f.by,cw=(w-12)/st.length;st.forEach((s,j)=>{const x=x0+6+j*cw,cs=n.kids.filter(q=>q.rec&&q.rec.fl===f&&q.rec.st===s).length;ctx.fillStyle=s.col;ctx.fillRect(x,y0+7,cw-3,3);ctx.fillStyle='rgba(243,241,255,.16)';ctx.fillRect(x,y0+12,cw-3,h-18);ctx.fillStyle='rgba(243,241,255,.72)';for(let i=0;i<Math.min(cs,6);i++)ctx.fillRect(x+1.5,y0+14+i*7,cw-6,4.5)})}
    else{icon(v.icon,x0+20,y0+h/2,20,TEXT);ctx.fillStyle='rgba(243,241,255,.5)';for(let i=0;i<4;i++)ctx.fillRect(x0+38,y0+13+i*10,i%2?40:52,4.5)}
    zones.push([x0,y0,w,h,n,'view']);labR.push([x0-3,y0-3,x0+w+3,y0+h+3])}
  ctx.globalAlpha=1}
// back and forward: the place, the camera, the view, what was chosen. Esc is one level up; Back is where I was before
const HIST={back:[],fwd:[],cur:null,key:'',nav:false};
const hId=n=>n.rec?n.rec.id:n.root?'@':'g:'+n.title, hNode=id=>id==='@'?root:id.startsWith('g:')&&!byId[id]?N.find(n=>n.group&&'g:'+n.title===id)||root:byId[id]||root;
function hSnap(){return{space:S.key,by:mapKey,at:hId(at),view:viewOf(at),sel:sel&&sel.rec?sel.rec.id:'',cam:{x:cam.x,y:cam.y,s:cam.s}}}
function hBtn(){$('hb').disabled=!HIST.back.length;$('hf').disabled=!HIST.fwd.length}
function hStep(){if(!S||!at)return;const k=S.key+'|'+mapKey+'|'+hId(at)+'|'+viewOf(at);if(!HIST.cur){HIST.cur=hSnap();HIST.key=k;hBtn();return}
  if(k!==HIST.key){if(!HIST.nav){HIST.back.push(HIST.cur);if(HIST.back.length>80)HIST.back.shift();HIST.fwd=[]}HIST.nav=false;HIST.cur=hSnap();HIST.key=k;hBtn()}
  else if(!fly&&Math.abs(zoomV)<.0005&&mapT>=1&&at.in!==undefined&&(at===root||at.in>=1)){HIST.cur.cam={x:cam.x,y:cam.y,s:cam.s};HIST.cur.sel=sel&&sel.rec?sel.rec.id:''}}
function hGo(dir){const from=dir<0?HIST.back:HIST.fwd,to=dir<0?HIST.fwd:HIST.back;if(!from.length||!HIST.cur)return false;const h=from.pop();to.push(HIST.cur);HIST.nav=true;HIST.cur=h;
  if(h.space!==S.key)setSpace(h.space,h.by);else if(h.by!==mapKey)setMapBy(h.by);const n=hNode(h.at);closeMenu();if(VF)vFlyEnd();
  if(viewOf(n)!==h.view)chosen.set(nodeKey(n),h.view);setAt(n);sel=h.sel?byId[h.sel]||null:null;zoomV=0;flyTo(h.cam,650);vwKey='';HIST.key=S.key+'|'+mapKey+'|'+hId(at)+'|'+viewOf(at);HIST.nav=false;
  renderNav();crumb();if(panel==='side')side();if(panel==='outline')outline();hBtn();return true}
$('hb').onclick=()=>hGo(-1);$('hf').onclick=()=>hGo(1);
addEventListener('keydown',e=>{if(e.altKey&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();e.stopImmediatePropagation();hGo(e.key==='ArrowLeft'?-1:1)}},true);
addEventListener('mouseup',e=>{if(e.button===3){e.preventDefault();hGo(-1)}else if(e.button===4){e.preventDefault();hGo(1)}});
// the same things fly from the map into the columns of the board, and back
function vFly(toBoard){if(VF)vFlyEnd();const st=$('stage').getBoundingClientRect();if(toBoard){vwKey='';qv=Math.max(qv,.05);viewFrame(0)}
  const items=[];vw.querySelectorAll('[data-card]').forEach(c=>{const n=N[+c.dataset.card],b=c.getBoundingClientRect();if(!n||!b.width||n.sx===undefined)return;const R=Math.max(n.R,3),dot=[n.sx-R,n.sy-R,2*R,2*R,R],card=[b.left-st.left,b.top-st.top,b.width,b.height,10];
    if(card[1]>H||card[1]+card[3]<0)return;const el=document.createElement('div');el.className='flyc';el.style.background=n.col;el.style.setProperty('--c',n.col);el.innerHTML=`<b>${esc(n.title)}</b>`;flyEl.appendChild(el);items.push({n,c,el,a:toBoard?dot:card,b:toBoard?card:dot});c.style.visibility='hidden'});
  if(!items.length)return;VF={items,t0:clock(),ms:700,toBoard};vFlyStep()}
function vFlyStep(){if(!VF)return;const u=clamp((clock()-VF.t0)/VF.ms,0,1),e=ease(u);for(const it of VF.items){const s=it.el.style,a=it.a,b=it.b;s.left=lerp(a[0],b[0],e)+'px';s.top=lerp(a[1],b[1],e)+'px';s.width=lerp(a[2],b[2],e)+'px';s.height=lerp(a[3],b[3],e)+'px';s.borderRadius=lerp(a[4],b[4],e)+'px';it.el.firstChild.style.opacity=sstep(.35,.85,VF.toBoard?e:1-e)}
  if(u>=1)vFlyEnd()}
function vFlyEnd(){if(!VF)return;for(const it of VF.items){it.el.remove();if(it.c.isConnected)it.c.style.visibility=''}VF=null}
{const sv=setView;setView=function(k){const prev=viewOf(at),ok=sv(k);if(ok){const now=viewOf(at);if(prev==='graph'&&now==='board')vFly(true);else if(prev==='board'&&now==='graph')vFly(false)}return ok}}
// what the call keeps becomes a real thing of this page's data, at its place; and it can be taken back
function remap(selId){const atId=at.rec?at.rec.id:null,sId=selId||(sel&&sel.rec?sel.rec.id:null);buildMap(mapKey);at=atId&&byId[atId]||root;for(const n of N)n.in=n!==root&&n.kids.length&&inSub(at,n)?1:0;sel=sId?byId[sId]||null:null;hover=null;lit=null;beacon=null;MANY.top=null;shares();chrome();dirty();vwKey='';HIST.key='';HIST.nav=true;if(panel==='outline')outline();if(panel==='side')side()}
function cKept(s){s.st='kept';const p=cNode(s.place);if(!p||!p.rec||s.made)return;const kids=p.kids.filter(k=>k.rec),cnt=new Map();for(const k of kids)cnt.set(k.kind,(cnt.get(k.kind)||0)+1);
  const kind=[...S.kinds.values()].find(k=>k.onMap&&(k.label===s.kind||k.name===s.kind)&&S.base.get(k.name))||[...cnt.entries()].sort((a,b)=>b[1]-a[1]).map(e=>e[0]).find(k=>S.base.get(k.name))||(S.base.get(p.kind.name)?p.kind:null);
  if(!kind){say('It is kept in the call. This space has no way to hang a new thing at this place.');return}
  const fl=[...S.flows.values()].find(f=>kids.some(k=>k.kind===kind&&k.rec.fl===f)),id='kept-'+s.id+'-'+(++cMadeN),words=cWords(s);
  const rec={id,kind,f:{[kind.titleField||'title']:words},refs:{[S.base.get(kind.name)]:[p.rec.id]},by:S.me||'did:x:me',at:S.now,run:fl?{flow:fl.name,state:fl.by[0].name,votes:[],held:''}:null,moved:[],edited:[],said:[],fromCall:true};
  kind.recs.push(rec);S.recs.set(id,rec);S.things.push(rec);S.classify(rec);s.made=id;remap(id);
  say(`Kept: “${esc(short(words,50))}” now stands at “${esc(short(p.title,40))}” as a ${esc(kind.label)}. <u data-undo="1">Take it back</u>`);toastT=clock()+15000;toastEl._undo=()=>{cUnmake(s);toastEl.style.display='none'}}
function cUnmake(s){const r=S.recs.get(s.made);if(!r)return;S.recs.delete(r.id);S.things.splice(S.things.indexOf(r),1);r.kind.recs.splice(r.kind.recs.indexOf(r),1);s.made='';s.st='';s.yes.clear();s.due=0;s.key='';if(CALL.on)CALL.barKey='';if(sel&&sel.rec===r)sel=null;remap()}
// a suggestion can be dragged onto the map: where it is dropped is its place
let dragS=null;
cardsEl.addEventListener('pointerdown',e=>{const c=e.target.closest('.ccard');if(!c||e.target.closest('button,input,u,.lk'))return;const s=CALL.S.find(x=>x.id===c.dataset.s);if(!s)return;c.setPointerCapture(e.pointerId);dragS={s,c,x:e.clientX,y:e.clientY,moved:false}});
cardsEl.addEventListener('pointermove',e=>{const d=dragS;if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.hypot(dx,dy)>6)d.moved=true;if(!d.moved)return;d.c.style.transform=`translate(${dx}px,${dy}px) rotate(1.2deg)`;d.c.classList.add('drag');
  const b=$('stage').getBoundingClientRect();d.c.style.pointerEvents='none';const p=pick(e.clientX-b.left,e.clientY-b.top);d.c.style.pointerEvents='';hover=p&&p.what==='node'&&p.n.rec?(p.n.kids.length?p.n:p.n.p&&p.n.p.rec?p.n.p:p.n):null;d.to=hover});
cardsEl.addEventListener('pointerup',e=>{const d=dragS;dragS=null;if(!d)return;d.c.style.transform='';d.c.classList.remove('drag');if(!d.moved)return;hover=null;
  if(d.to&&d.to.rec){cSign(d.s,'place',d.to.rec.id);say(`Its place is now “${esc(short(d.to.title,50))}”. Nothing is kept before those who must have said yes.`)}else say('Drop it on a thing: that is then its place.')});
