import {bindPins} from './pins.mjs';
import {exteriorView} from './exterior.mjs?v=home';
import {furnish} from './residence.mjs';
import * as THREE from 'three';
import {OrbitControls} from './OrbitControls.js';
import {GLTFLoader} from './GLTFLoader.js';
import {DEFAULTS,dispatch} from './model.mjs';
import {bindSerial} from './serial.mjs';
const $=s=>document.querySelector(s),fmt=(x,n=2)=>x.toLocaleString('pt-PT',{minimumFractionDigits:n,maximumFractionDigits:n});
const state={...DEFAULTS};let running=false,speed=60,seconds=0,totals={},history=[],result=dispatch(state,0),model,inputsSource='SCADA';
const configs=[['pv','FV disponível',0,10.35,.05,'kW'],['load','Consumo pedido pela casa',0,10.35,.05,'kW'],['soc','SOC bateria (6 kWh)',0,100,.01,'%'],['contract','Potência contratada',0,10.35,.05,'kVA'],['ev_soc','SOC veículo (44 kWh)',0,100,.01,'%']];
for(const [k,title,min,max,step,unit] of configs){const div=document.createElement('div');div.className='control';div.innerHTML=`<label for="${k}">${title}<output id="o-${k}"></output></label><input id="${k}" type="range" min="${min}" max="${max}" step="${step}" value="${state[k]}" aria-label="${title}">`;$('#controls').append(div);$('#'+k).addEventListener('input',e=>{state[k]=Number(e.target.value);if(k==='pv'||k==='load')inputsSource='SCADA';update(0);});}
for(const b of document.querySelectorAll('[data-mode]'))b.addEventListener('click',()=>{state.mode=b.dataset.mode;update(0);});
$('#play').onclick=()=>{running=!running;update(0);};$('#speed').onchange=e=>speed=Number(e.target.value);
$('#reset').onclick=()=>{if(!window.dispatchEvent(new Event('sg-before-reset',{cancelable:true})))return;Object.assign(state,DEFAULTS);seconds=0;totals={};history=[];running=false;inputsSource='SCADA';update(0);};
$('#csv').onclick=()=>{const keys=['seconds','pv','load','ev','grid_net','charge','discharge','soc','ev_soc','residual'];const csv=[keys.join(','),...history.map(r=>keys.map(k=>r[k]).join(','))].join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='historico_scada.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
function update(dt){
 $('#load').max=state.contract;
 state.load=Math.min(state.load,state.contract);
 result=dispatch(state,dt);if(dt>0){state.soc=result.soc;state.ev_soc=result.ev_soc;seconds+=dt;for(const k of ['pv','load','ev','charge','discharge','grid_import','grid_export','loss'])totals[k]=(totals[k]||0)+result[k]*dt/3600;history.push({...result,seconds});if(history.length>120)history.shift();}
 for(const [k,,,,,unit] of configs){$('#o-'+k).textContent=fmt(state[k],2)+' '+unit;$('#'+k).value=state[k];}
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode));
 for(const k of ['pv','load','ev'])$('#m-'+k).textContent=fmt(result[k]);$('#m-grid').textContent=fmt(Math.abs(result.grid_net));$('#grid-label').textContent=result.grid_net<-.001?'Rede · exportar':'Rede · importar';
 $('#play').textContent=running?'Ⅱ Pausar':'▶ Iniciar';$('#status').textContent='● '+result.alarm;$('#status').classList.toggle('alert',result.overload);
 $('#battery-flow').textContent=`Carga ${fmt(result.charge)} kW · descarga ${fmt(result.discharge)} kW`;
 $('#balance').textContent=`Erro de balanço · ${result.residual.toExponential(2)} kW`;
 $('#clock').textContent='Tempo · '+[Math.floor(seconds/3600),Math.floor(seconds/60)%60,Math.floor(seconds)%60].map(x=>String(x).padStart(2,'0')).join(':');
 for(const k of ['pv','ev','loss'])$('#e-'+k).textContent=fmt(totals[k]||0,3)+' kWh';$('#e-grid').textContent=fmt(totals.grid_import||0,3)+' / '+fmt(totals.grid_export||0,3);
 for(const [id,on] of [['green',result.ev>0],['blue',result.pv>result.load],['red',result.overload]])$('#led-'+id).classList.toggle('on',on);
 const batteryPower=result.charge-result.discharge;
 const flows={pv:result.pv,grid:result.grid_net,home:result.load,bat:batteryPower,ev:result.ev};
 for(const [key,power] of Object.entries(flows)){
   $('#flow-'+key).textContent=fmt(Math.abs(power))+' kW';
   const line=document.querySelector('[data-line="'+key+'"]');
   if(line){line.classList.toggle('active',Math.abs(power)>.001);line.classList.toggle('reverse',power<0);}
 }
 $('#detail-grid').textContent=result.grid_net>.001?'A importar':result.grid_net<-.001?'A exportar':'Sem troca';
 $('#detail-bat').textContent=fmt(state.soc,1)+'% · '+(batteryPower>.001?'A carregar':batteryPower<-.001?'A fornecer':'Em repouso');
 $('#detail-ev').textContent=fmt(state.ev_soc,1)+'% · '+(result.ev>.001?'A carregar':'Em espera');
 drawChart();updateDevices();
}
const chart=$('#chart');function drawChart(){const rect=chart.getBoundingClientRect(),dpr=window.devicePixelRatio||1;chart.width=Math.max(1,rect.width*dpr);chart.height=128*dpr;const c=chart.getContext('2d');c.scale(dpr,dpr);const w=rect.width,h=128,pad=30;const yy=v=>h/2-v/16*(h/2-10);c.strokeStyle='#263c45';c.fillStyle='#93aab2';c.font='10px system-ui';for(const v of [-12,0,12]){c.beginPath();c.moveTo(pad,yy(v));c.lineTo(w,yy(v));c.stroke();c.fillText(v,0,yy(v)+4);}for(const [key,color]of [['pv','#ffc66b'],['load','#64d2ff'],['grid_net','#67ecc1'],['ev','#b497ff']]){c.strokeStyle=color;c.lineWidth=1.8;c.beginPath();const arr=history.length>1?history:Array(120).fill(result);arr.forEach((r,i)=>{const x=pad+(w-pad)*i/(arr.length-1),y=yy(r[key]);i?c.lineTo(x,y):c.moveTo(x,y);});c.stroke();}}
// The GLB contains the editable Blender architecture, furniture and devices.
const canvas=$('#scene'),renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(37,1,.1,300);camera.position.set(18,19,25);const orbit=new OrbitControls(camera,canvas);orbit.target.set(0,2.6,-2);orbit.enableDamping=true;orbit.maxDistance=75;orbit.minDistance=3;orbit.maxPolarAngle=Math.PI*.49;
scene.add(new THREE.HemisphereLight(0xb9deff,0x34413b,2));const sun=new THREE.DirectionalLight(0xffe3ba,3);sun.position.set(-8,18,8);scene.add(sun);const fill=new THREE.DirectionalLight(0x8abaff,1.8);fill.position.set(8,10,-8);scene.add(fill);
let exterior;
const objects=new Map(),flows={},LEDs={};
const displayCanvas=document.createElement('canvas');
displayCanvas.width=480;
displayCanvas.height=400;
const displayTexture=new THREE.CanvasTexture(displayCanvas);
displayTexture.colorSpace=THREE.SRGBColorSpace;
let lastDisplay='';
function refreshCharger(){
 const power=fmt(result.ev,2)+' kW';
 const soc=fmt(state.ev_soc,2)+' %';
 if(lastDisplay===power+soc)return;
 lastDisplay=power+soc;
 const ctx=displayCanvas.getContext('2d');
 ctx.fillStyle='#061820';
 ctx.fillRect(0,0,480,400);
 ctx.textAlign='center';
 ctx.font='bold 92px Arial';
 ctx.fillStyle='#ddfbff';
 ctx.fillText(power,240,143,444);
 ctx.fillStyle='#72f8cb';
 ctx.fillText(soc,240,266,444);
 ctx.fillStyle='#2e4851';
 ctx.fillRect(24,320,432,20);
 ctx.fillStyle='#72f8cb';
 ctx.fillRect(24,320,432*state.ev_soc/100,20);
 displayTexture.needsUpdate=true;
}
new GLTFLoader().load('./smartgrid.glb',g=>{model=g.scene;scene.add(model);model.traverse(o=>{objects.set(o.name,o);if(o.isMesh){o.castShadow=true;o.receiveShadow=true;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(m.name.startsWith('LED_'))LEDs[m.name]=m;}}});
 // Keep the architecture, furniture, solar roof and garage in the residential view.
 const equipment=/^(Battery|Breadboard|Bus inverter|Chart_|Deck edge|Energy fascia|ESP|Fascia|Floating architectural|Flow_|Front fascia|Graph|Grid |Inverter|Lab|LED|Meter|Overhead|Pot|Pulse_|PV_title|Readout|Resistor|SCADA|Smart meter|Subtitle|System tag|Title|USB|Jumper|Bench|Micro USB|Pin header|GPIO)/i;
 for(const o of model.children){if(equipment.test(o.name.replaceAll('_',' '))||equipment.test(o.name))o.visible=false;}
 function detail(x,y,z,w,h,depth,color){
   const part=new THREE.Mesh(new THREE.BoxGeometry(w,h,depth),new THREE.MeshStandardMaterial({color}));
   part.position.set(x,y,z);model.add(part);
 }
 for(const x of [4.47,6.53]){detail(x,1.56,-3.65,.18,.13,.24,0x354858);detail(x,1.26,-4.25,.04,.05,.22,0xc0cbd2);}
 for(const x of [4.84,6.16])detail(x,1.14,-5.95,.28,.10,.08,0xb43436);
 for(const x of [4.25,6.75])detail(x,.385,-4.35,.055,.014,4.7,0xf2eee3);
 for(const x of [-5.35,-3.75,-2.15])detail(x,5.4,-7.42,.045,1.5,.06,0x414d50);
 furnish(model,renderer,sun,fill,scene);
 const originalDisplay=objects.get('EV_Display');
 if(originalDisplay)originalDisplay.visible=false;
 const chargerScreen=new THREE.Mesh(new THREE.PlaneGeometry(.475,.395),
   new THREE.MeshBasicMaterial({map:displayTexture,toneMapped:false}));
 chargerScreen.position.set(3.7,1.88,-3.11);
 model.add(chargerScreen);
 exterior=exteriorView(scene,displayTexture);
 chooseView('exterior');
 $('#loading').classList.add('hidden');window.smartgrid.loaded=true;updateDevices();
},undefined,e=>{$('#loading').textContent='Não foi possível carregar o modelo. Confirma o endereço no XAMPP e a presença de smartgrid.glb. '+e.message;window.smartgrid.error=String(e);});
function updateDevices(){if(!model)return;
 const fill=objects.get('Battery_Fill');if(fill){fill.scale.y=Math.max(.005,state.soc/100);fill.position.y=.39+.9*state.soc/100;}
 for(const [name,on]of [['LED_Green',result.ev>0],['LED_Blue',result.pv>result.load],['LED_Red',result.overload]])if(LEDs[name])LEDs[name].emissiveIntensity=on?8:.05;
 for(const [name,val]of [['Pot_PV',state.pv/12],['Pot_Load',state.load/12]]){const o=objects.get(name);if(o)o.rotation.y=val*Math.PI*1.5-Math.PI*.75;}
 sun.intensity=1.35+state.pv*.27;
 refreshCharger();
}
function chooseView(view){
 const outside=view==='exterior';
 if(!exterior)return;
 exterior.root.visible=outside;
 model.visible=!outside;
 renderer.shadowMap.needsUpdate=true;
 const views={
   exterior:[[15,13,21],[0,3.4,0]],
   hero:[[10,11.8,14.7],[.45,3.55,-4.3]],
   house:[[13,16,19],[-1,3.5,-4.2]],
   garage:[[9,4,3],[5,1.4,-4]],
   top:[[0,39,.01],[0,0,-2]]
 };
 const [position,target]=views[view];
 camera.position.set(...position);orbit.target.set(...target);orbit.update();
 $('.stage-label h2').textContent=outside?'Fluxos de energia':'Casa em corte';
 $('.stage .legend').hidden=!outside;
 for(const button of document.querySelectorAll('[data-view]'))button.setAttribute('aria-pressed',String(button.dataset.view===view));
}
for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>chooseView(button.dataset.view);
function resize(){const r=canvas.parentElement.getBoundingClientRect();if(!r.width||!r.height)return;renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.fov=2*Math.atan(Math.tan(37*Math.PI/360)*Math.max(1,1.3/camera.aspect))*180/Math.PI;camera.updateProjectionMatrix();drawChart();}window.addEventListener('resize',resize);resize();
const pinUpdate=bindPins(THREE,camera,canvas);
let last=performance.now(),acc=0;function tick(now){const dt=Math.min(.5,(now-last)/1000);last=now;acc+=dt;if(acc>=.2){if(running)update(acc*speed);acc=0;}orbit.update();exterior?.animate(now,result);renderer.render(scene,camera);pinUpdate(exterior,model);requestAnimationFrame(tick);}requestAnimationFrame(tick);
let usbStarted=false;
bindSerial({
 serial:navigator.serial,button:$('#usb'),status:$('#usb-status'),
 setLive(live){
   if(!live){usbStarted=false;inputsSource='SCADA';}
   $('#pv').disabled=$('#load').disabled=live;
   $('.mast .source').textContent=live?'ESP32 · USB':'Demonstração';
 },
 receiveSample({pv,load}) {
  if(!usbStarted){running=true;usbStarted=true;}
  state.pv=pv;state.load=(load/12)*state.contract;inputsSource='ESP32_POT';
  update(0);
  return {green:result.ev>0,blue:result.pv>result.load,red:result.overload};
 },
});
window.smartgrid={loaded:false,get state(){return {...state}},get result(){return {...result}},get totals(){return {...totals}},get seconds(){return seconds},get speed(){return speed},get running(){return running},startLive(){speed=1;$('#speed').value='1';running=true;update(0);},get inputsSource(){return inputsSource},setSpeed(v){if(!Number.isFinite(v)||v<1||v>3600)throw Error('Invalid speed');speed=v;if(![...$('#speed').options].some(o=>Number(o.value)===v))$('#speed').add(new Option(v+'×',String(v)));$('#speed').value=String(v);},setMode(mode){if(!['SOLAR','HYBRID','GRID','STOP'].includes(mode))throw Error('Invalid mode');state.mode=mode;update(0);},setInputs(p){for(const [k,,min,max]of [...configs])if(k in p){if(!Number.isFinite(p[k]))throw Error('Invalid input');state[k]=Math.max(min,Math.min(max,p[k]));}inputsSource='SCADA';update(0);},advance(dt){update(dt);},get objectCount(){return objects.size}};
update(0);
