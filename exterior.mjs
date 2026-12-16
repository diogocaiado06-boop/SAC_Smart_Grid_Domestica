import * as T from 'three';

export function exteriorView(scene,display){
 const root=new T.Group();
 scene.add(root);
 const materials=new Map();
 function solid(geometry,color,x,y,z,parent=root){
   if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.65,emissive:color===0xfbd497?0xffbe77:0x000000,emissiveIntensity:1.2}));
   const o=new T.Mesh(geometry,materials.get(color));
   o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o;
 }
 const cube=new T.BoxGeometry();
 function box(x,y,z,w,h,d,color,parent){
   const o=solid(cube,color,x,y,z,parent);o.scale.set(w,h,d);return o;
 }
 const white=0x484a53,trim=0x1d2027,glass=0xfbd497,wood=0xb0794c;
 box(0,-.17,0,20,.32,17,0x191a20);
 box(0,-.01,-1.7,17,.14,11,0x212e2a);
 box(-.8,.03,4.6,13,.16,7.6,0x282932);
 for(let i=0;i<8;i++)box(-6.5+i*1.6,.115,5.25,.012,.007,6,0x35353b);
 box(0,3.2,-2.5,12,6.1,8,white);
 box(0,3.27,-2.5,12.25,.21,8.2,trim);
 box(0,3.41,-2.5,12.35,.17,8.3,white);
 function windowPane(x,y,z,w,h,side=false){
   const group=new T.Group();root.add(group);group.position.set(x,y,z);
   if(side)group.rotation.y=Math.PI/2;
   box(0,0,0,w,h,.12,trim,group);
   box(0,0,.07,w-.14,h-.15,.04,glass,group);
   for(let j=1;j<4;j++)box(w*(j/4-.5),0,.115,.045,h,.055,trim,group);
   box(0,-h/2,.08,w+.18,.08,.28,trim,group);
   for(let j=0;j<4;j++)box(w*(j/4-.375),h*.29,.1,w*.235,h*.28,.012,0x997c59,group);
 }
 windowPane(-4.4,4.85,1.52,2.7,1.95);
 windowPane(2,4.85,1.52,7.86,1.95);
 windowPane(6.01,4.85,-2.5,7.94,1.95,true);
 windowPane(6.01,1.92,-3,4.65,1.27,true);
 box(-3.58,1.49,1.56,4.47,2.75,.22,trim);
 for(let i=0;i<13;i++)box(-3.58,.27+i*.202,1.69,4.29,.185,.05,0x49535a);
 box(-3.59,3.05,1.91,4.95,.16,1.25,trim);
 windowPane(.32,1.58,1.54,2.74,2.58);
 for(let j=0;j<18;j++)box(2.02+j*.104,1.63,1.58,.078,2.96,.14,wood);
 box(2.91,1.49,1.69,1.28,2.66,.08,0x58402f);
 box(3.35,1.37,1.77,.04,.74,.06,0xd7d5ca);
 for(let j=0;j<2;j++)box(2.91,.145+j*.092,2.25-j*.18,2.17,.09,1.18-j*.36,0xb6b8b2);
 for(const side of [-1,1]){
   const g=new T.Group();root.add(g);g.position.set(0,8.22,-2.5);g.rotation.x=side*Math.atan(.45);
   box(0,0,side*2.52,13.12,.19,5.08,trim,g);
   box(0,.11,side*2.52,13,.07,5.02,0x30343d,g);
   for(let i=0;i<23;i++)box(-6.3+i*.57,.16,side*2.52,.022,.035,5,0x474955,g);
   if(side===1)for(let i=0;i<7;i++)for(let j=0;j<2;j++){
     const x=-4.05+i*1.43,z=1.42+j*1.94;
     box(x,.27,z,1.415,.12,1.92,0x495474,g);
     box(x,.342,z,1.365,.04,1.865,0x172746,g);
     for(const k of [-1,0,1])box(x,.365,z+k*.46,1.36,.008,.015,0x7d91a4,g);
     box(x,.366,z,.017,.007,1.86,0x8195aa,g);
   }
 }
 const triangle=new T.Shape();triangle.moveTo(-4,0);triangle.lineTo(0,1.85);triangle.lineTo(4,0);triangle.closePath();
 const gable=solid(new T.ExtrudeGeometry(triangle,{depth:12,bevelEnabled:false}),white,-6,6.25,-2.5);gable.rotation.y=Math.PI/2;
 // Garage charger, home battery and supply cabinet.
 box(4.79,1.45,1.74,.64,1.22,.42,white);
 box(4.79,1.57,1.97,.54,.52,.06,trim);
 const panel=new T.Mesh(new T.PlaneGeometry(.5,.42),new T.MeshBasicMaterial({map:display,toneMapped:false}));
 panel.position.set(4.79,1.57,2.01);root.add(panel);
 box(6.36,1.11,.26,.67,2.01,1.38,white);
 box(6.702,1.59,.26,.03,.13,1.28,trim);
 box(8.67,.88,2.8,1,1.68,.7,0x617078);
 box(8.67,1.06,3.17,.69,.36,.04,0x182b35);
 // Shaped vehicle body and glazed cabin.
 const car=new T.Group();root.add(car);car.position.set(.4,.14,5.32);car.rotation.y=.17;
 function shell(points,width,color,radius){
   const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
   const geo=new T.ExtrudeGeometry(shape,{depth:width,bevelThickness:radius,bevelSize:radius,bevelSegments:5});
   solid(geo,color,0,0,-width/2,car);
 }
 shell([[-2.25,.42],[-2.19,.88],[-1.36,1.09],[1.16,1.03],[2.16,.83],[2.31,.53],[2.16,.34],[-2.1,.33]],1.68,0xf7faf9,.115);
 shell([[-1.68,1.04],[-.98,1.58],[-.67,1.65],[.42,1.63],[1.35,1.02]],1.5,0x203541,.06);
 box(-.26,1.708,0,1.34,.046,1.51,white,car);
 for(const sign of [-1,1]){
   box(-.25,1.33,sign*.818,.09,.63,.04,trim,car);
   box(.92,1.34,sign*.813,.073,1.12,.065,white,car).rotation.z=.98;
   box(.955,1.136,sign*.96,.26,.115,.2,white,car);
   box(2.267,.761,sign*.615,.07,.095,.43,0xe3fbff,car);
   box(-2.31,.82,sign*.65,.065,.13,.47,0xb72d2b,car);
   for(const x of [-1.47,1.49]){
     for(const [r,z,color] of [[.433,.93,0x192129],[.302,1.052,0xaab4bc],[.247,1.066,trim],[.089,1.085,0xdce5eb]]){
       solid(new T.CylinderGeometry(r,r,r>.4?.27:.025,32),color,x,.435,sign*z,car).rotation.x=Math.PI/2;
     }
     for(let i=0;i<5;i++)box(x,.435,sign*1.09,.043,.525,.019,0xc0c8cc,car).rotation.z=i*Math.PI/5;
   }
 }
 box(2.418,.52,0,.035,.15,1.41,trim,car);
 box(2.44,.52,0,.025,.13,.49,0xe7eeed,car);
 // Peripheral planting.
 const leaves=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial(),620);
 const dummy=new T.Object3D();let index=0,seed=423;
 function random(){seed=seed*16807%2147483647;return seed/2147483647;}
 for(const [x,z] of [[-8,-4],[-8,1],[7,-6],[8,-3],[-4,-7]]){
   solid(new T.CylinderGeometry(.09,.2,4.3,12),0x6a503b,x,2.12,z);
   for(let i=0;i<110;i++){
     const a=random()*Math.PI*2,r=Math.sqrt(random())*1.45;
     dummy.position.set(x+Math.sin(a)*r,3.8+random()*2.2-r,z+Math.cos(a)*r);
     dummy.scale.set(.65,.39,.61);dummy.rotation.y=a;dummy.updateMatrix();
     leaves.setMatrixAt(index,dummy.matrix);leaves.setColorAt(index++,new T.Color().setHSL(.258+random()*.08,.32,.21+random()*.16));
   }
 }
 for(let i=0;i<70;i++){
   dummy.position.set(6+random()*2.1,.26,3.65+random()*.45);
   dummy.scale.set(.24,.26+random()*.27,.21);dummy.updateMatrix();
   leaves.setMatrixAt(index,dummy.matrix);leaves.setColorAt(index++,new T.Color(0x788e46));
 }
 leaves.castShadow=leaves.receiveShadow=true;root.add(leaves);
 const hub=[5.62,2.72,1.85];
 const routes=[];
 function route(points,color,power){
   const curve=new T.CurvePath();
   for(let i=1;i<points.length;i++)curve.add(new T.LineCurve3(new T.Vector3(...points[i-1]),new T.Vector3(...points[i])));
   const rail=new T.Mesh(new T.TubeGeometry(curve,128,.05,8,false),new T.MeshBasicMaterial({color,toneMapped:false}));
   root.add(rail);
   const casing=new T.Mesh(new T.TubeGeometry(curve,128,.058,8,false),
     new T.MeshBasicMaterial({color:0x122931,side:T.BackSide,toneMapped:false}));
   root.add(casing);
   const dots=Array.from({length:Math.max(2,Math.round(curve.getLength()/1.5))},()=>{
     const dot=new T.Mesh(new T.SphereGeometry(.095,10,8),new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}));root.add(dot);return dot;
   });
   routes.push({curve,rail,color,power,dots});
 }
 route([[3.9,6.92,1.35],[3.9,6.57,2.25],[5.62,6.57,2.25],[5.62,5.92,2.25],hub],0x21efb4,r=>r.pv);
 route([hub,[.34,2.72,1.85],[.34,2.22,1.85]],0x6afcdc,r=>r.load);
 route([[8.67,1.09,3.23],[7.54,1.09,3.23],[7.54,2.72,3.23],[7.54,2.72,1.85],hub],0x2ddbb8,r=>r.grid_net);
 route([[6.73,1.59,.26],[6.76,1.59,1.85],[6.76,2.72,1.85],hub],0x17f1c3,r=>r.discharge-r.charge);
 // The supply terminates at the right side. The vehicle lead starts under the enclosure.
 route([hub,[5.34,2.72,1.72],[5.34,1.39,1.72],[5.12,1.39,1.72]],0xc8a1ff,r=>r.ev);
 route([[4.77,.83,1.75],[4.77,.57,1.75],[4.77,.42,1.95],[4.77,.42,4.33],[2.49,.94,4.33]],0xc8a1ff,r=>r.ev);
 return {root,animate(time,result){
   if(!root.visible)return;
   for(const {curve,rail,color,power,dots} of routes){
     const kw=power(result);
     rail.material.color.set(Math.abs(kw)>.001?color:0x536571);
     dots.forEach((dot,i)=>{
       dot.visible=Math.abs(kw)>.001;
       if(dot.visible)curve.getPoint(((i/dots.length+Math.sign(kw)*time*.0016/curve.getLength())%1+1)%1,dot.position);
     });
   }
 }};
}

