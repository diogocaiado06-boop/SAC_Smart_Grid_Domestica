export function analyse(rows,buy,sell,period){
 const blank=()=>({pv:0,home:0,ev:0,imp:0,exp:0});
 const sum=blank(),groups=new Map();
 function metrics(a){
   const load=a.home+a.ev,base=load*buy,cost=a.imp*buy,revenue=a.exp*sell,net=cost-revenue;
   const pct=(n,d)=>d>1e-9?Math.max(0,Math.min(100,100*(1-n/d))):null;
   return {...a,load,base,cost,revenue,net,saving:base-net,self:pct(a.exp,a.pv),ind:pct(a.imp,load)};
 }
 for(const r of rows){
   const key=period==='day'?r.bucket.slice(0,2)+':00':r.bucket;
   if(!groups.has(key))groups.set(key,blank());
   for(const k in sum){const v=Number(r[k]??0);groups.get(key)[k]+=v;sum[k]+=v}
 }
 let cumulative=0;
 const points=Array.from(groups,([key,a])=>{const m=metrics(a);return {...m,key,cumulative:cumulative+=m.saving}});
 return {sum:metrics(sum),points};
}
