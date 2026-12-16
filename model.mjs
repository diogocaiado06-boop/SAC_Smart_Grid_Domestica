// AC bus reference model. Keep in parity with source/energy_model.py.
export const MODES=['SOLAR','HYBRID','GRID','STOP'];
export const DEFAULTS={pv:6,load:2.1,soc:62,contract:6.9,request:7.36,mode:'SOLAR',ev_soc:35,capacity:6,ev_capacity:44};
export function dispatch(input={},dt=1){
 const s={...DEFAULTS,...input};
 for(const k of ['pv','load','soc','contract','request','ev_soc','capacity','ev_capacity']){
  s[k]=Number(s[k]);if(!Number.isFinite(s[k]))throw Error('Non-finite input: '+k);
 }
 if(!MODES.includes(s.mode))throw Error('Unknown PCVE mode');
 if(!Number.isFinite(dt)||dt<0)throw Error('Invalid dt');
 const h=Math.max(dt,1e-6)/3600, soc=Math.max(0,Math.min(100,s.soc)),es=Math.max(0,Math.min(100,s.ev_soc));
 const cap=6,ec=44,limit=Math.min(10.35,Math.max(0,s.contract));
 const pv=Math.min(limit,Math.max(0,s.pv)),load=Math.min(limit,Math.max(0,s.load));
 const available=Math.min(5,Math.max(0,(soc-10)/100*cap)*.95/h),ph=Math.min(pv,load),bh=Math.min(load-ph,available),gh=Math.max(0,load-ph-bh),surplus=Math.max(0,pv-load),headroom=Math.max(0,limit-gh);
 const bemax=s.mode==='HYBRID'?Math.max(0,available-bh):0;
 const em=Math.min(7.36,Math.max(0,limit-load));
 let candidate=s.mode==='STOP'?0:Math.min(em,s.mode==='SOLAR'?surplus:surplus+bemax+headroom);
 const ev=candidate>=1.38-1e-9?Math.min(candidate,Math.max(0,(100-es)/100*ec)/.92/h):0,pe=Math.min(surplus,ev),be=Math.min(bemax,Math.max(0,ev-pe)),ge=Math.max(0,ev-pe-be),discharge=bh+be;
 let charge=Math.min(5,Math.max(0,surplus-pe),Math.max(0,(100-soc)/100*cap)/.95/h);if(discharge>1e-9)charge=0;
 const exp=Math.max(0,surplus-pe-charge),imp=gh+ge;
 const atLimit=limit<=0 || load>=limit*.99;
 const alarm=[];
 if(atLimit)alarm.push('Casa no limite do contrato (99% ou mais)');
 if(s.pv>pv+1e-6)alarm.push('Injeção FV limitada ao contrato');if(s.load>load+1e-6)alarm.push('Consumo pedido acima do contrato · carga doméstica limitada');if(soc<=10+1e-6)alarm.push('Bateria na reserva de 10%');
 if(es>=100-1e-6)alarm.push('Veículo carregado');else if(s.mode!=='STOP'&&ev===0&&s.request>0)alarm.push('PCVE em espera: mínimo 1,38 kW / 6 A');
 return {pv,load,ev,charge,discharge,grid_import:imp,grid_export:exp,grid_net:imp-exp,pv_home:ph,pv_ev:pe,battery_ev:be,grid_ev:ge,soc:Math.max(0,Math.min(100,soc+(charge*.95-discharge/.95)*dt/3600/cap*100)),ev_soc:Math.min(100,es+ev*.92*dt/3600/ec*100),loss:charge*.05+discharge*(1/.95-1)+ev*.08,residual:pv+imp+discharge-load-ev-charge-exp,alarm:alarm.join(' | ')||'Sistema nominal',overload:atLimit,self_use:pv>1e-9?(pv-exp)/pv*100:0};
}
