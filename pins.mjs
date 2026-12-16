// Coordinates in the local frame of each model. The cutaway omits the cabinet and battery.
const markers=[
 ['pv',[-1.2,7.63,-.25],[-2,7.56,-6],0,-1],
 ['home',[4.2,4.7,1.66],[.4,4.3,-4.5],1,-1],
 ['ev',[.35,1.83,5.32],[5.5,1.86,-4.2],-1,1],
 ['grid',[8.67,1.06,3.2],null,1,1],
 ['bat',[6.72,1.59,.26],null,1,0]
];
export function bindPins(THREE,camera,canvas){
 const map=document.querySelector('.map');
 canvas.parentElement.prepend(map);
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg');map.prepend(svg);
 let dirty=true,previous='';
 const obs=new ResizeObserver(()=>dirty=true);
 const pins=markers.map(([id,a,b,dx,dy])=>{
   const el=map.querySelector('[data-node="'+id+'"]'),line=document.createElementNS(ns,'line'),dot=document.createElementNS(ns,'circle');
   dot.setAttribute('r','3');svg.append(line,dot);obs.observe(el);
   return {id,a,b,dx,dy,el,line,dot,v:new THREE.Vector3()};
 });
 obs.observe(canvas);
 const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
 return (exterior,model)=>{
   if(!exterior)return;
   const outside=exterior.root.visible,root=outside?exterior.root:model;
   const key=camera.matrixWorld.elements.join(',')+outside+camera.fov+camera.aspect;
   if(!dirty&&key===previous)return;
   const W=map.clientWidth,H=map.clientHeight;
   if(!W||!H)return;
   previous=key;dirty=false;
   const bounds=map.getBoundingClientRect(),placed=[];
   for(const el of document.querySelectorAll('.stage .views,#sale')){
     const r=el.getBoundingClientRect();if(r.width&&r.height)placed.push({x:r.left-bounds.left,y:r.top-bounds.top,w:r.width,h:r.height})
   }
   const active=[];
   for(const p of pins){
     const pos=outside?p.a:p.b;
     const v=pos&&p.v.fromArray(pos).applyMatrix4(root.matrixWorld).project(camera);
     const visible=v&&Math.abs(v.z)<=1&&Math.abs(v.x)<=1&&Math.abs(v.y)<=1;
     p.el.style.visibility=visible?'visible':'hidden';
     p.dot.style.display=p.line.style.display=visible?'':'none';
     if(visible)active.push({...p,X:(1+v.x)*W/2,Y:(1-v.y)*H/2,w:p.el.offsetWidth,h:p.el.offsetHeight});
   }
   for(const p of active){
     const {X,Y,w,h,dx,dy}=p;let best=null;
     const gap=clamp(H*.10,28,64);
     for(const [a,b] of [[dx,dy],[0,dy||-1],[dx||-1,0],[1,0],[-1,0],[0,-1],[0,1],[1,-1],[-1,-1],[1,1],[-1,1]]){
       for(const radius of [gap,gap+46,gap+92]){
         const x=clamp(X-w/2+a*(w/2+radius*.75),4,W-w-4),y=clamp(Y-h/2+b*(h/2+radius),4,H-h-4);
         const u=clamp(X,x,x+w),v=clamp(Y,y,y+h),len=Math.hypot(X-u,Y-v);
         let score=Math.abs(len-gap)+Math.hypot(dx-a,dy-b)*20+(len<16?300:0);
         for(const r of placed)score+=Math.max(0,Math.min(x+w,r.x+r.w)-Math.max(x,r.x)+7)*Math.max(0,Math.min(y+h,r.y+r.h)-Math.max(y,r.y)+7)*10;
         for(const q of active)if(q.X>x-6&&q.X<x+w+6&&q.Y>y-6&&q.Y<y+h+6)score+=500;
         if(!best||score<best.score)best={x,y,w,h,u,v,score};
       }
     }
     placed.push(best);p.el.style.transform='translate('+Math.round(best.x)+'px,'+Math.round(best.y)+'px)';
     for(const [k,n] of Object.entries({x1:X,y1:Y,x2:best.u,y2:best.v}))p.line.setAttribute(k,n);
     p.dot.setAttribute('cx',X);p.dot.setAttribute('cy',Y);
   }
 }
}
