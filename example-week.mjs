import {DEFAULTS,dispatch} from './model.mjs';
const plans=[
 [6,0,'SOLAR',11,15],[4.9,.75,'HYBRID',16,19],[1.8,.65,'GRID',19,22],
 [5.1,.82,'SOLAR',12,16],[6.3,0,'SOLAR',11,16],[4.8,.65,'HYBRID',15,18],[2.2,.35,'GRID',18,21]
];
const days=new Map();
const bell=(t,c,w)=>Math.exp(-((t-c)**2)/(2*w*w));
export function exampleDate(date){return /^2026-12-0[1-7]$/.test(date);}
export function dayRows(date){
 if(!exampleDate(date))return [];
 if(days.size)return days.get(date);
 let soc=50,vehicle=35;
 plans.forEach(([peak,cloud,mode,start,end],i)=>{
  const rows=[];
  for(let m=0;m<1440;m++){
   const h=m/60, sunlight=Math.sin(Math.PI*Math.min(1,Math.max(0,(h-7.7)/9.6)));
   const pv=peak*sunlight**1.5*(1-cloud*(.8*bell(h,i===3?10.3:12.1,.75)+.45*bell(h,14.4,.45)));
   const load=.36+(1.45+.12*i)*bell(h,7.6,.62)+1.4*bell(h,12.7,.74)+(2.4+.12*(i%3))*bell(h,19.5,.9);
   if(m===480)vehicle=Math.max(0,vehicle-8/44*100);
   const before=soc,beforeEV=vehicle;const r=dispatch({...DEFAULTS,pv,load,soc,ev_soc:vehicle,contract:10.35,mode:h>=start&&h<end?mode:'STOP'},60);
   soc=r.soc;vehicle=r.ev_soc;
   rows.push({before,beforeEV,soc,vehicle,mode:h>=start&&h<end?({GRID:'Rede / Rápido',HYBRID:'Híbrido',SOLAR:'Solar'})[mode]:'PCVE suspenso',bucket:String(Math.floor(h)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'),
    power_pv:r.pv,power_load:r.load+r.ev,power_self:r.pv-r.grid_export,power_imp:r.grid_import,power_exp:r.grid_export,
    pv:r.pv/60,home:r.load/60,ev:r.ev/60,imp:r.grid_import/60,exp:r.grid_export/60});
  }
  days.set('2026-12-0'+(i+1),rows);
 });
 return days.get(date);
}
