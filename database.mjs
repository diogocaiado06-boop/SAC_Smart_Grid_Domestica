import * as eco from './economy.mjs';
import {dayRows,exampleDate} from './example-week.mjs';
// Persistence adapter. The AC energy model and USB communication stay in app.mjs.
const $=s=>document.querySelector(s);
const ui={state:$('#db-state'),save:$('#db-save'),load:$('#db-load'),start:$('#db-start'),stop:$('#db-stop'),history:$('#db-history'),retry:$('#db-retry'),notice:$('#db-notice')};
let online=false,session=null,sample=0,pending=null,uploading=false,transition=false,baseSeconds=0,baseTotals={};
const energyKeys=['pv','load','ev','charge','discharge','grid_import','grid_export','loss'];
function message(text,bad=false){ui.state.textContent=text;ui.state.classList.toggle('db-error',bad);}
function buttons(){const busy=transition;ui.retry.disabled=busy||!!session;ui.save.disabled=!online||busy;ui.load.disabled=!online||busy||!!session;ui.start.disabled=!online||busy||!!session;ui.stop.disabled=busy||!session;ui.history.disabled=!online||busy;}
let last={};
async function api(action,{body,query={}}={}){
 const sg=window.smartgrid;
 if(action==='health')return {version:'Demo'};
 if(action==='config'){
  if(body)localStorage.setItem('scenario',JSON.stringify(body.config));
  return {config:JSON.parse(localStorage.getItem('scenario')||'null')||{...sg.state,speed:1}};
 }
 if(action==='sessions'){last={};return {session_id:Date.now()%1000000}}
 const now=new Date().toISOString().slice(0,16);
 const key='sg-'+now.slice(0,10);
 if(action==='telemetry'){
  let day=JSON.parse(localStorage.getItem(key)||'{}');
  let r=day[now.slice(11)]??={pv:0,home:0,ev:0,imp:0,exp:0,n:0};
  for(const [k,v] of Object.entries({pv:'pv',home:'load',ev:'ev',imp:'grid_import',exp:'grid_export'}))
    r[k]+=Math.max(0,body.totals[v]-(last[v]||0));
  last=body.totals;
  const a=body.result;
  for(const [k,v] of Object.entries({pv:a.pv,load:a.load+a.ev,self:a.pv-a.grid_export,imp:a.grid_import,exp:a.grid_export}))
    r['power_'+k]=((r['power_'+k]||0)*r.n+v)/(r.n+1);
  r.n++;localStorage.setItem(key,JSON.stringify(day));return {};
 }
 if(action==='statistics'){
  let {date,period}=query,rows={};
  let len={day:10,month:7,year:4,all:0}[period];
  for(let id of Object.keys(localStorage).filter(k=>k.startsWith('sg-'+date.slice(0,len)))){
   for(let [minute,r] of Object.entries(JSON.parse(localStorage.getItem(id)))){
    let bucket=period==='day'?minute:id.slice(3,3+({month:10,year:7,all:4}[period]));
    if(period==='day')rows[bucket]={...r,bucket};
    else {let a=rows[bucket]??={bucket,pv:0,home:0,ev:0,imp:0,exp:0};for(let k of ['pv','home','ev','imp','exp'])a[k]+=r[k]}
   }
  }
  return {items:Object.values(rows).sort((a,b)=>a.bucket.localeCompare(b.bucket))};
 }
 return {};
}
async function waitModel(){for(let i=0;i<200;i++){if(window.smartgrid)return window.smartgrid;await new Promise(r=>setTimeout(r,50));}throw Error('O módulo do simulador não iniciou. Verifique o navegador e WebGL.');}
function applyConfig(config){const sg=window.smartgrid;sg.setInputs(config);sg.setMode(config.mode);sg.setSpeed(Number(config.speed||60));}
async function connect(){
 if(session||transition)return;
 transition=true;buttons();message('A ligar à memória local…');
 try{await waitModel();const h=await api('health');const c=await api('config');applyConfig(c.config);online=true;ui.notice.textContent=`${h.version||''} · cenário carregado · nenhum registo automático de hardware`;message('Demo online · cenário carregado');}
 catch(e){online=false;message(e.message,true);ui.notice.textContent='Ative o armazenamento local do navegador.';}
 finally{transition=false;buttons();}
 if(online)void startRecording();
}
ui.retry.onclick=connect;
ui.save.onclick=async()=>{transition=true;buttons();try{const sg=window.smartgrid;await api('config',{method:'PUT',body:{config:{...sg.state,speed:sg.speed}}});message('Cenário guardado na memória local');}catch(e){message(e.message,true);}finally{transition=false;buttons();}};
ui.load.onclick=async()=>{transition=true;buttons();try{const c=await api('config');applyConfig(c.config);message('Cenário carregado da memória local');}catch(e){message(e.message,true);}finally{transition=false;buttons();}};
function snapshot(){const sg=window.smartgrid;const totals={};for(const k of energyKeys)totals[k]=Math.max(0,(sg.totals[k]||0)-(baseTotals[k]||0));return {session_id:session,sample:sample+1,simulation_seconds:Math.max(0,sg.seconds-baseSeconds),inputs:sg.state,result:sg.result,totals,inputs_source:sg.inputsSource};}
async function flush(){if(!session||uploading||transition)return;uploading=true;try{pending??=snapshot();const r=await api('telemetry',{method:'POST',body:pending});sample=pending.sample;pending=null;message(`Sessão #${session} · ${sample} amostras guardadas${r.duplicate?' · repetição confirmada':''}`);}catch(e){message(`Sessão #${session}: ${e.message} Nova tentativa em 2 s.`,true);}finally{uploading=false;}}
let releaseWriter=null;
async function startRecording(){
 if(session||transition||!online)return;
 if(!navigator.locks){await startSession();return;}
 await navigator.locks.request('smartgrid-history-writer',{ifAvailable:true},async lock=>{
   if(!lock){message('Outra aba está a guardar o histórico em direto');return;}
   const hold=new Promise(resolve=>{releaseWriter=resolve;});
   await startSession();
   if(session)await hold;
   releaseWriter=null;
 });
}
ui.start.onclick=startRecording;
async function startSession(){transition=true;buttons();try{const sg=window.smartgrid;const r=await api('sessions',{method:'POST',body:{description:'Sessão SCADA online',inputs_source:sg.inputsSource}});session=r.session_id;sample=0;pending=null;baseSeconds=sg.seconds;baseTotals=sg.totals;sg.startLive();ui.notice.textContent='A guardar uma amostra a cada 2 s. O relógio inicia automaticamente em tempo real (1×).';}catch(e){message(e.message,true);}finally{transition=false;buttons();if(session)await flush();}};
ui.stop.onclick=async()=>{
 transition=true;buttons();try{for(let i=0;uploading&&i<100;i++)await new Promise(r=>setTimeout(r,100));if(uploading)throw Error('Aguarde a confirmação da amostra em curso.');if(pending){await api('telemetry',{method:'POST',body:pending});sample=pending.sample;pending=null;}pending=snapshot();await api('telemetry',{method:'POST',body:pending});sample=pending.sample;pending=null;await api('close-session',{method:'POST',body:{session_id:session}});message(`Sessão #${session} terminada · ${sample} amostras`);session=null;releaseWriter?.();ui.notice.textContent='Histórico conservado na memória local. Pode iniciar outra sessão.';}catch(e){message(e.message,true);}finally{transition=false;buttons();}
};
window.addEventListener('sg-before-reset',e=>{if(session){e.preventDefault();message('Termine o registo da sessão antes de repor o simulador.',true);}});
window.addEventListener('beforeunload',e=>{if(session){e.preventDefault();e.returnValue='';}});
setInterval(()=>{if(session)void flush();},2000);

let period='day', statsRequest=0, statsRows=[];
const picker=$('#period-date');
picker.value=new Date().toISOString().slice(0,10);
const curves=[['Produção FV','pv','#169e70'],['Consumo','load','#e87b43'],['Autoconsumo FV','self','#307dcc'],['Da rede','imp','#8754b3'],['Para a rede','exp','#bd901c']];
const kwh=v=>v.toLocaleString('pt-PT',{maximumFractionDigits:3})+' kWh';
for(const [name,key,color] of curves){
 const label=document.createElement('label'),input=document.createElement('input');
 input.type='checkbox';input.id='show-'+key;input.checked=true;input.onchange=drawStats;label.style.color=color;label.append(input,' '+name);$('#period-legend').append(label);
}
function vals(r){const pv=Number(r.pv),exp=Number(r.exp);return {pv,exp,load:Number(r.home)+Number(r.ev),self:Math.max(0,pv-exp),imp:Number(r.imp)};}
const plotTip=document.createElement('div');
plotTip.id='period-tooltip';
plotTip.hidden=true;
const plotPanel=document.createElement('div');
plotPanel.className='period-inspector';
const periodPlot=$('#period-plot');
periodPlot.before(plotPanel);
plotPanel.append(periodPlot,plotTip);
let cursor=null;
const numberAtPoint=new Intl.NumberFormat('pt-PT',{minimumFractionDigits:2,maximumFractionDigits:3});
function drawStats(){
 const svg=$('#period-plot');svg.replaceChildren();
 function add(tag,attrs,txt){const el=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(txt!==undefined)el.textContent=txt;svg.append(el);}
 
 const daily=period==='day',bars=['month','year'].includes(period);
 const active=bars?curves.slice(0,2):curves.filter(([,k])=>$('#show-'+k).checked);
 for(const [,key] of curves){
 const box=$('#show-'+key);box.parentElement.style.display=bars?'none':'';
 }
 const legend=$('#period-legend');
 legend.querySelectorAll('.bars-key').forEach(e=>e.remove());
 if(bars)for(const [name,key,color] of active){
 const el=document.createElement('span');el.className='bars-key';el.style.cssText='border-left:10px solid '+color+';padding-left:6px;color:white';
 el.textContent=key==='pv'?'Produção solar':'Consumo total (casa + PCVE)';legend.append(el);
 }
 svg.setAttribute('aria-label',bars?'Produção solar e consumo total em kWh':'Fluxos de energia');

 const val=(r,k)=>daily?Number(r['power_'+k]):vals(r)[k];
 const peak=Math.max(daily||!statsRows.length?1:0.001,...statsRows.flatMap(r=>active.map(([,k])=>val(r,k))));
 let last=period==='day'?1439:period==='month'?new Date(Date.UTC(+picker.value.slice(0,4),+picker.value.slice(5,7),0)).getUTCDate()-1:period==='year'?11:Math.max(1,Number(statsRows.at(-1)?.bucket)-Number(statsRows[0]?.bucket)||1);
 const pos=r=>daily?Number(r.bucket.slice(0,2))*60+Number(r.bucket.slice(3)):period==='month'?Number(r.bucket.slice(-2))-1:period==='year'?Number(r.bucket.slice(-2))-1:Number(r.bucket)-Number(statsRows[0].bucket);
 const slot=680/(last+1),x=v=>bars?52+slot*(v+.5):52+680*v/last,y=v=>174-145*v/peak;
 for(let i=0;i<5;i++){const v=peak*i/4;add('line',{x1:52,x2:732,y1:y(v),y2:y(v),stroke:'#d7e2e8','stroke-dasharray':'3 4'});add('text',{x:47,y:y(v)+4,'text-anchor':'end',fill:'#506779','font-size':12},v.toLocaleString('pt-PT',{maximumFractionDigits:peak<0.1?3:2}));}
 add('text',{x:8,y:16,fill:'#506779','font-size':12},daily?'kW':'kWh');

 if(bars){
 const w=slot*.36;
 for(const r of statsRows)active.forEach(([name,key,color],i)=>{
 const h=y(val(r,key));add('rect',{x:x(pos(r))+(i?1:-w-1),y:h,width:w,height:174-h,rx:Math.min(2,(174-h)/2),fill:color});
 });
 const months='Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez'.split(' ');
 for(let i=0;i<=last;i++){
 if(period==='month'&&i%5&&i!==last)continue;
 if(period==='month'&&i!==last&&last-i<3)continue;
 add('text',{x:x(i),y:199,'text-anchor':'middle','font-size':13},period==='month'?i+1:months[i]);
 }
 }else{
 for(const [,key,color] of active){
 let pts=[],prev=-2;
 function flush(){
 if(!pts.length)return;
 let path='M'+pts[0].join(' ');
 for(let i=1;i<pts.length;i++){
 const [a,b]=pts[i-1],[c,d]=pts[i],dx=(c-a)/3;
 const slope=j=>{if(!j||j===pts.length-1)return 0;
 const l=pts[j][1]-pts[j-1][1],r=pts[j+1][1]-pts[j][1];
 return l*r>0?2*l*r/(l+r):0;};
 path+=' C'+[a+dx,b+slope(i-1)/3,c-dx,d-slope(i)/3,c,d].join(' ');
 }
 if(pts.length>1){
 add('path',{d:path+' L'+pts.at(-1)[0]+' 174 H'+pts[0][0]+' Z',fill:color,opacity:.08});
 add('path',{d:path,stroke:color,fill:'none','stroke-width':2,'stroke-linecap':'round'});
 }
 add('circle',{cx:pts.at(-1)[0],cy:pts.at(-1)[1],r:2.6,fill:color});pts=[];
 }
 for(const r of statsRows){const n=pos(r);if(n-prev>1)flush();pts.push([x(n),y(val(r,key))]);prev=n;}flush();
 }
 const ticks=daily?[0,360,720,1080,1439]:[...new Set([0,Math.round(last/2),last])];
 for(const n of ticks)add('text',{x:x(n),y:199,'text-anchor':'middle','font-size':13},daily?(n===1439?'23:59':String(n/60).padStart(2,'0')+':00'):statsRows.length&&n<=Number(statsRows.at(-1).bucket)-Number(statsRows[0].bucket)?String(Number(statsRows[0].bucket)+n):'');
 }
 const guide=document.createElementNS(svg.namespaceURI,'line');
 guide.setAttribute('y1','20');guide.setAttribute('y2','174');
 guide.setAttribute('stroke','#43566e');guide.setAttribute('stroke-dasharray','4 3');guide.style.display='none';svg.append(guide);
 function hidePoint(){plotTip.hidden=true;guide.style.display='none';}
 function inspect(){
   const matrix=svg.getScreenCTM();
   if(!cursor||!matrix||!statsRows.length||!active.length){hidePoint();return;}
   const point=new DOMPoint(cursor.x,cursor.y).matrixTransform(matrix.inverse());
   if(point.x<52||point.x>732||point.y<15||point.y>175){hidePoint();return;}
   const target=bars?Math.min(last,Math.floor((point.x-52)/slot)):(point.x-52)*last/680;
   const row=statsRows.reduce((best,r)=>Math.abs(pos(r)-target)<Math.abs(pos(best)-target)?r:best);
   if(bars&&pos(row)!==target){hidePoint();return;}const cx=x(pos(row));
   guide.setAttribute('x1',cx);guide.setAttribute('x2',cx);guide.style.display='';
   const heading=document.createElement('strong');
   heading.textContent=daily?picker.value.split('-').reverse().join('/')+' · '+row.bucket+' UTC':row.bucket;
   plotTip.replaceChildren(heading);
   for(const [name,key,color] of active){
     const line=document.createElement('div'),label=document.createElement('span'),value=document.createElement('b');
     label.textContent=bars&&key==="load"?"Consumo total":name;label.style.borderLeft='3px solid '+color;
     value.textContent=numberAtPoint.format(val(row,key))+' '+(daily?'kW':'kWh');
     line.append(label,value);plotTip.append(line);
   }
   plotTip.hidden=false;
   const bounds=plotPanel.getBoundingClientRect(),width=plotTip.offsetWidth;
   const px=cursor.x-bounds.left,py=cursor.y-bounds.top;
   plotTip.style.left=Math.max(0,Math.min(bounds.width-width,px+width+16<=bounds.width?px+12:px-width-12))+'px';
   plotTip.style.top=Math.max(0,Math.min(bounds.height-plotTip.offsetHeight,py-18))+'px';
 }
 svg.onpointerdown=svg.onpointermove=e=>{cursor={x:e.clientX,y:e.clientY};inspect();};
 svg.onpointerleave=()=>{cursor=null;hidePoint();};
 inspect();
}
async function loadStats(quiet=false){
 const seq=++statsRequest;
 $('#db-dialog').hidden=period!=='day';
 if(!quiet&&period==='day')showHours([],false);
 const hasExample=period==='day'&&exampleDate(picker.value);
 $('#source-picker').hidden=!hasExample;
 const example=hasExample&&$('#day-source').value==='example';
 for(const b of document.querySelectorAll('[data-period]'))b.setAttribute('aria-pressed',String(b.dataset.period===period));
 for(const el of [picker,$('#period-prev'),$('#period-next')])el.disabled=period==='all';
 if(!quiet){$('#period-note').textContent='A consultar registos…';statsRows=[];drawStats();
 for(const id of ['pv-summary','load-summary','pv-split','load-split'])$('#'+id).textContent='';
 for(const id of ['pv-share','load-share'])$('#'+id).value=0;
 }
 try{const data=example?{items:dayRows(picker.value)}:await api('statistics',{query:{period,date:picker.value}});if(seq!==statsRequest)return;
 statsRows=data.items;eco.update(statsRows,period);
 if(period==="day")showHours(statsRows,example);
 const sum={pv:0,load:0,self:0,imp:0,exp:0};for(const r of statsRows){const v=vals(r);for(const k in sum)sum[k]+=v[k];}
 $('#pv-summary').textContent='Produção solar · '+kwh(sum.pv);$('#pv-share').value=sum.pv?sum.self/sum.pv:0;$('#pv-split').textContent='Autoconsumo FV '+kwh(sum.self)+' · Injeção na rede '+kwh(sum.exp);
 $('#load-summary').textContent='Consumo da casa e do veículo · '+kwh(sum.load);$('#load-share').value=sum.load?sum.imp/sum.load:0;$('#load-split').textContent='Da rede '+kwh(sum.imp)+' · De fontes locais '+kwh(Math.max(0,sum.load-sum.imp));
 $('#period-note').textContent=example?'Dia de exemplo simulado · perfil de 24 horas.':statsRows.length?(period==='day'?'Potência média por minuto de registo.':'Energia acumulada em cada intervalo.'):'Sem registos neste período.';drawStats();
 }catch(e){if(seq===statsRequest){eco.update([],period,e.message);$('#period-note').textContent=e.message;}}
}
for(const b of document.querySelectorAll('[data-period]'))b.onclick=()=>{period=b.dataset.period;loadStats();};
$('#day-source').onchange=()=>loadStats();
picker.onchange=()=>{if(picker.value)loadStats();};
for(const [id,delta] of [['period-prev',-1],['period-next',1]])$('#'+id).onclick=()=>{const d=new Date(picker.value+'T00:00:00Z');if(period==='day')d.setUTCDate(d.getUTCDate()+delta);else{d.setUTCDate(1);if(period==='month')d.setUTCMonth(d.getUTCMonth()+delta);else d.setUTCFullYear(d.getUTCFullYear()+delta);}picker.value=d.toISOString().slice(0,10);loadStats();};

function openPage(history,economic=false){
 $('#archive').classList.toggle('economic',economic);
 $('#eco-tab').setAttribute('aria-pressed',String(economic));
 $('#period-card header strong').textContent=economic?'Desempenho energético e económico':'Gestão de energia';
 if(history)loadStats();
 $('#archive').hidden=!history;$('.layout').hidden=history;
 $('#live-tab').setAttribute('aria-pressed',String(!history));$('#history-tab').setAttribute('aria-pressed',String(history&&!economic));

 if(!history)window.dispatchEvent(new Event('resize'));
}
$('#history-tab').onclick=()=>openPage(true);
$('#live-tab').onclick=()=>openPage(false);
const hourKeys=['pv','home','ev','exp','imp'];
const hourFormat=new Intl.NumberFormat('pt-PT',{minimumFractionDigits:3,maximumFractionDigits:5,useGrouping:false});
function showHours(rows,example){
 const slots=Array.from({length:24},()=>Array(5).fill(null));
 for(const row of rows){
   const slot=slots[Number(row.bucket.slice(0,2))];
   hourKeys.forEach((key,i)=>{
     if(row[key]!=null)slot[i]=(slot[i]??0)+Number(row[key]);
   });
 }
 const totals=hourKeys.map((_,i)=>slots.reduce((sum,h)=>h[i]==null?sum:(sum??0)+h[i],null));
 const date=picker.value.split('-').reverse().join('/');
 $('#db-dialog-title').textContent='Energia por hora · '+date+(example?' · Exemplo simulado':'');
 const body=$('#db-history-body');
 const fragment=document.createDocumentFragment();
 const hour=h=>String(h).padStart(2,'0')+':00';
 for(const [i,values] of [...slots,totals].entries()){
   const tr=document.createElement('tr');
   const label=document.createElement('th');
   label.scope='row';
   label.textContent=i===24?'Total do dia':hour(i)+' – '+hour(i+1);
   tr.append(label);
   for(const v of values){
     const td=document.createElement('td');
     td.textContent=v==null?'—':hourFormat.format(v);
     tr.append(td);
   }
   fragment.append(tr);
 }
 body.replaceChildren(fragment);
 $('#db-history-csv').disabled=!rows.length;
}
$('#db-history-csv').onclick=()=>{
 const lines=Array.from($('#db-dialog table').rows,row=>
   [picker.value,...Array.from(row.cells,cell=>cell.textContent)].join(';'));
 lines[0]='Data;'+lines[0].slice(lines[0].indexOf(';')+1);
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
 link.download=($('#source-picker').hidden||$('#day-source').value==='recorded'?'energia_':'exemplo_')+picker.value+'.csv';
 link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
ui.history.onclick=()=>{period='day';loadStats();$('#db-dialog').scrollIntoView();};
let refreshing=false;
setInterval(async()=>{
 if(refreshing||!online||$('#archive').hidden)return;
 refreshing=true;
 try{await loadStats(true);}finally{refreshing=false;}
},2000);
eco.setup(api,openPage,()=>{period='day';picker.value='2026-12-01';$('#day-source').value='example';loadStats()});
void connect();
