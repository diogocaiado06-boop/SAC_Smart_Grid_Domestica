import {analyse} from './metrics.mjs';
const $=s=>document.querySelector(s),fmt=(v,n=2)=>v==null?'—':v.toLocaleString('pt-PT',{minimumFractionDigits:n,maximumFractionDigits:n});
const euro=v=>fmt(v,Math.abs(v)>0&&Math.abs(v)<.01?4:2)+' €';
const pct=v=>v==null?'—':fmt(v,1)+'%';
const today=()=>new Date().toISOString().slice(0,10);
let buy=.2,sell=.06,rows=[],period='day',last='',daily=null,date='';
try{const p=JSON.parse(localStorage.getItem('gridPrices'));if(p&&p.every(x=>Number.isFinite(x)&&x>=0))[buy,sell]=p}catch{}
export function setup(api,open,example){
 $('#history-tab').insertAdjacentHTML('afterend','<button class="nav-link" id="eco-tab" aria-pressed="false"><i class="bi bi-graph-up-arrow"></i> Análise económica</button>');
 $('#eco-tab').onclick=()=>{open(true,true);$('#page-title').textContent='Análise económica';document.body.classList.remove('nav-open');$('#nav-toggle').setAttribute('aria-expanded',String(innerWidth>920&&!document.body.classList.contains('nav-hidden')))};
 $('#house-view .stage-label').insertAdjacentHTML('beforeend','<div id="sale"></div>');
 $('.date-row').insertAdjacentHTML('afterend',`<section id="economy">
 <div class="prices"><label>Compra · €/kWh<input id="buy" type="number" step="0.001" min="0" value="${buy}" required></label>
 <label>Venda · €/kWh<input id="sell" type="number" step="0.001" min="0" value="${sell}" required></label>
 <button id="sample-day">Ver exemplo de 1 dez.</button></div>
 <p>Preços simulados aplicados a todo o período, sem encargos fixos. As tarifas ficam neste navegador.</p>
 <div id="figures"></div><div id="plots"></div>
 <p>O autoconsumo inclui a energia FV armazenada. A autossuficiência mede a parte do consumo da casa e do veículo coberta pela produção local e pela bateria. O modelo só carrega a bateria com energia solar. O saldo inicial da bateria influencia os resultados.</p>
 </section>`);
 $('#sample-day').onclick=example;
 for(const el of [$('#buy'),$('#sell')])el.oninput=()=>{
 if(![$('#buy'),$('#sell')].every(e=>e.validity.valid))return;
 buy=$('#buy').valueAsNumber;sell=$('#sell').valueAsNumber;
 try{localStorage.setItem('gridPrices',JSON.stringify([buy,sell]))}catch{}
 render();sale()};
 async function revenue(){
 if(document.hidden||!$('#archive').hidden)return;
 try{let d=today();let r=await api('statistics',{query:{period:'day',date:d}});daily=r.items.reduce((a,b)=>a+Number(b.exp),0);date=d}catch{daily=null}
 sale()}
 setInterval(revenue,10000);setInterval(sale,700);revenue();
}
function sale(){
 const r=window.smartgrid?.result;if(!r)return;
 const t=(r.grid_export>.001?'A vender à rede · '+fmt(r.grid_export)+' kW':'Sem venda à rede')+(daily!=null&&date===today()?' · Hoje '+euro(daily*sell)+' (UTC)':'');
 if($('#sale').textContent!==t)$('#sale').textContent=t;
}
export function update(data,p,error=''){
 rows=data;period=p;
 if(error){$('#figures').textContent=error;$('#plots').replaceChildren();last='';return}
 render()
}
function render(){
 if(!$('#archive').classList.contains('economic'))return;
 const {sum:s,points}=analyse(rows,buy,sell,period);
 const sig=JSON.stringify([period,buy,sell,points]);if(last===sig)return;last=sig;
 if(!points.length){$('#figures').textContent='Sem registos neste período. Seleciona outro dia ou abre o exemplo.';$('#plots').replaceChildren();return}
 $('#figures').innerHTML=[['Poupança',euro(s.saving)],['Custo líquido',euro(s.net)],['Autoconsumo',pct(s.self),s.self],['Autossuficiência',pct(s.ind),s.ind],['Sem FV nem bateria',euro(s.base)],['Compra à rede',euro(s.cost)],['Receita da venda',euro(s.revenue)],['Saldo de energia',fmt(s.imp-s.exp)+' kWh'],...['Produção FV','Casa','PCVE','Comprada','Vendida'].map((l,i)=>[l,fmt(s[['pv','home','ev','imp','exp'][i]],3)+' kWh'])].map(([l,v,k],i)=>`<div><span>${l}</span><strong>${v}</strong>${k!=null?'<i style="--pc:'+k+'%;--ink:'+(i===2?'#009677':'#3971de')+'"></i>':''}</div>`).join('');
 const plots=$('#plots');
 if(!plots.children.length)plots.innerHTML='<article><h3></h3><div></div><svg viewBox="0 0 480 186" tabindex="0"></svg><output></output></article>'.repeat(4);
 const sets=[['Balanço energético','kWh',['pv','load','imp','exp'],['Produção','Consumo','Compra','Venda']],['Balanço económico','€',['cost','revenue','saving'],['Custo','Receita','Poupança']],['Desempenho','%',['self','ind'],['Autoconsumo','Autossuficiência']],['Poupança acumulada','€',['cumulative'],['Acumulado']]];
 sets.forEach(([title,u,keys,names],i)=>{
 const [h,legend,svg,out]=plots.children[i].children,colors=[['#008468','#cc5806','#7550be','#2268bb'],['#c45716','#087eab','#008468'],['#008468','#3465cc'],['#008468']][i];
 h.textContent=title+' · '+u;
 legend.innerHTML=names.map((n,j)=>'<span style="color:'+colors[j]+'">● '+n+'</span>').join(' ');
 const values=points.flatMap(r=>keys.map(k=>r[k]??0)),lo=Math.min(0,...values),hi=u==='%'?100:Math.max(.001,...values);
 const pos=r=>pIndex(r.key),pIndex=k=>period==='day'?+k.slice(0,2):period==='month'?+k.slice(-2)-1:period==='year'?+k.slice(-2)-1:+k-Number(points[0].key);
 const end=period==='day'?23:period==='month'?new Date(Date.UTC(+$('#period-date').value.slice(0,4),+$('#period-date').value.slice(5,7),0)).getUTCDate()-1:period==='year'?11:Math.max(1,pos(points.at(-1)));
 const x=r=>58+393*pos(r)/end,y=v=>144-128*(v-lo)/(hi-lo);
 let html='';
 for(let j=0;j<=4;j++){let v=lo+(hi-lo)*j/4;html+='<path d="M56 '+y(v)+'H455" stroke="#dce6ef"/><text x="50" y="'+(y(v)+4)+'" text-anchor="end">'+fmt(v,u==='%'?0:hi-lo<.1?4:2)+'</text>'}
 for(let j of [0,Math.round(end/2),end].filter((v,i,a)=>a.indexOf(v)===i))html+='<text x="'+(58+393*j/end)+'" y="169" text-anchor="middle">'+(period==='day'?String(j).padStart(2,'0')+':00':period==='all'?+points[0].key+j:j+1)+'</text>';
 keys.forEach((k,j)=>{let d='',prev=-2;
 for(let r of points)if(r[k]!=null){d+=(pos(r)===prev+1?'L':'M')+x(r)+' '+y(r[k]);prev=pos(r);html+='<circle cx="'+x(r)+'" cy="'+y(r[k])+'" r="2.6" fill="'+colors[j]+'"/>'}
 html+='<path d="'+d+'" stroke="'+colors[j]+'" stroke-width="2.4" fill="none"/>'});
 svg.innerHTML=html+'<line y1="10" y2="149" stroke="#768fa4" stroke-dasharray="4 4"/>';
 function show(n){n=Math.min(points.length-1,Math.max(0,n));svg.dataset.index=n;const r=points[n];for(const k of ['x1','x2'])svg.lastElementChild.setAttribute(k,x(r));out.textContent=r.key+'  ·  '+keys.map((k,j)=>names[j]+' '+(r[k]==null?'—':fmt(r[k],u==='%'?1:4)+' '+u)).join('  ·  ')}
 svg.onpointermove=svg.onpointerdown=e=>{const a=(e.clientX-svg.getBoundingClientRect().left)*480/svg.getBoundingClientRect().width;show(points.reduce((b,r,j)=>Math.abs(x(r)-a)<Math.abs(x(points[b])-a)?j:b,0));svg.dataset.active='1'};
 svg.onpointerleave=()=>delete svg.dataset.active;
 svg.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();show(+svg.dataset.index+(e.key==='ArrowLeft'?-1:1))}};
 show(svg.dataset.active||document.activeElement===svg?+svg.dataset.index:points.length-1)
 })
}
