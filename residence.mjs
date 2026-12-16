import * as T from 'three';

export function furnish(model,renderer,sun,fill,scene){
 let seed=127;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;
 renderer.toneMappingExposure=1.05;
 sun.position.set(-7,13,9);
 sun.target.position.set(0,2,-4);
 scene.add(sun.target);
 sun.castShadow=true;
 sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{left:-14,right:14,top:13,bottom:-13,near:.5,far:48});
 sun.shadow.camera.updateProjectionMatrix();
 sun.shadow.normalBias=.018;
 sun.shadow.bias=-.00015;
 fill.color.set(0xc8ddff);
 fill.intensity=.65;
 const sky=scene.children.find(o=>o.isHemisphereLight);
 sky.color.set(0xfff8eb);
 sky.groundColor.set(0xb99d83);
 sky.intensity=1.36;
 const materials=new Map();
 function material(color){
   if(color.isMaterial)return color;
   if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.72}));
   return materials.get(color);
 }
 const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,16,12);
 function mesh(geo,x,y,z,w,h,d,color){
   const o=new T.Mesh(geo,material(color));
   o.position.set(x,y,z);o.scale.set(w,h,d);
   o.castShadow=o.receiveShadow=true;
   model.add(o);return o;
 }
 const box=(...args)=>mesh(cube,...args);
 const oval=(...args)=>mesh(sphere,...args);
 function surface(base,grain,wood=false){
   const c=document.createElement('canvas');c.width=c.height=512;
   const ctx=c.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,512,512);
   if(wood){
     for(let j=0;j<16;j++){
       for(let i=-1;i<3;i++){
         const x=i*256+(j*97)%256;
         ctx.fillStyle=random()>.5?'#fff2cd28':'#50230918';
         ctx.fillRect(x,j*32,255,31);
         ctx.strokeStyle='#49260955';ctx.strokeRect(x,j*32,256,32);
         for(let k=0;k<50;k++){
           ctx.fillStyle=random()>.5?'#ffebc317':'#461d0917';
           ctx.fillRect(x,j*32+random()*32,random()*250,.8);
         }
       }
     }
   }
   const pixels=ctx.getImageData(0,0,512,512);
   for(let i=0;i<pixels.data.length;i+=4){
     const n=(random()-.5)*grain;
     for(let k=0;k<3;k++)pixels.data[i+k]+=n;
   }
   ctx.putImageData(pixels,0,0);
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
   map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
   return new T.MeshStandardMaterial({map,roughness:.85});
 }
 const oak=surface('#bf9064',19,true),grass=surface('#64844a',67),stone=surface('#b9b6aa',33);
 function planar(o,mat,size){
   const g=o.geometry.clone(),p=g.attributes.position,uv=[];
   for(let i=0;i<p.count;i++)uv.push(p.getX(i)/size,p.getZ(i)/size);
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));o.geometry=g;o.material=mat;
 }
 const original=[...model.children];
 for(const o of original){
   if(!o.isMesh)continue;
   const name=o.name.replaceAll('_',' ');
   if(/^Oak interior floor/.test(name))planar(o,oak,3.8);
   if(/^Landscape deck/.test(name))planar(o,grass,5);
   if(/^Garage floor/.test(name))planar(o,stone,2);
   if(/^Room |^Olive canopy|^Tree trunk|^Planted edge/.test(name))o.visible=false;
   if(/wall|divider|Structural post/i.test(name))o.material=material(0xeee8da);
   if(/^EV (lower body|roof|bonnet)/.test(name))o.material=new T.MeshStandardMaterial({color:0x487892,metalness:.32,roughness:.29});
   if(/^EV cabin/.test(name)){o.material=material(0x173445);o.scale.y=.89;}
   if(/^Living rug/.test(name))planar(o,surface('#c4b8a4',58),1);
   if(/^Duvet/.test(name))o.material=material(name.includes('001')?0x718e89:0xe7d9bc);
 }
 // Garden, stone paving and a timber terrace.
 box(0,-.17,-2,23.7,.32,16.7,0x40513c);
 for(let i=0;i<4;i++)for(let j=0;j<6;j++)box(3.55+i*1.2,.115,-.62+j*1.25,1.18,.065,1.225,stone);
 for(let j=0;j<20;j++)box(-1.65,.18,-1.15+j*.185,9.12,.18,.176,j%3===0?0xa47650:0xb28965);
 for(let i=0;i<5;i++)box(-2.3,.13,2.95+i*.73,1.7,.08,.56,stone);
 for(let i=0;i<3;i++)box(5.35,.17+i*.055,-.45-i*.29,4.7,.14+i*.055,.29,stone);
 const foliage=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),material(0xffffff),1500);
 const dummy=new T.Object3D();let count=0;
 function leaf(x,y,z,w,h,d,color){
   dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
   dummy.rotation.set(random(),random()*3,random());dummy.updateMatrix();
   foliage.setMatrixAt(count,dummy.matrix);foliage.setColorAt(count++,new T.Color(color));
 }
 const greens=[0x42633a,0x527644,0x789354,0x385d44,0x618c57];
 function plant(x,y,z,s){
   mesh(new T.CylinderGeometry(.24,.18,.42,20),x,y+.21*s,z,s,s,s,0xc88961);
   for(let j=0;j<28;j++){
     const a=random()*6.28,r=random()*.33*s;
     leaf(x+Math.cos(a)*r,y+s*(.58+random()*.46),z+Math.sin(a)*r,.08*s,.27*s,.075*s,greens[j%5]);
   }
 }
 for(const [x,z] of [[-8.5,-5],[-9.4,.4],[9.7,-6],[10.3,1.4]]){
   mesh(new T.CylinderGeometry(.09,.18,2.8,12),x,1.45,z,1,1,1,0x72563b);
   for(let i=0;i<105;i++){
     const a=random()*6.28,r=Math.sqrt(random())*1.16;
     leaf(x+r*Math.cos(a),2.9+random()*1.14-r*.68,z+r*Math.sin(a),.37,.48,.39,greens[i%5]);
   }
 }
 for(const side of [-1,1])for(let i=0;i<150;i++){
   leaf(side*(10.9+random()*.52),.4+random()*.26,-9.6+random()*15,.55,.49,.47,greens[i%5]);
 }
 for(const x of [-5.7,2.36])plant(x,.27,1.74,1.24);
 plant(-1.04,.59,-3,.91);plant(-5.71,3.93,-3.3,1.2);plant(2.42,3.93,-2.61,.91);
 plant(.65,1.06,-2.69,.34);plant(2.4,4.77,-5.36,.34);
 foliage.count=count;foliage.castShadow=foliage.receiveShadow=true;model.add(foliage);
 // Frames, curtains, timber wall treatments and bedding.
 for(const x of [-5.35,-3.65,-.75,.95]){
   box(x,5.4,-7.41,1.19,1.77,.035,0x91b4be);
   box(x,5.4,-7.37,.036,1.8,.05,0x273b42);
   box(x,4.44,-7.35,1.52,.07,.29,0xe9dfca);
   for(const sign of [-1,1])for(let j=0;j<3;j++)
     oval(x+sign*(.57+j*.08),5.41,-7.25,.08,1.18,.072,0xe3d5bd);
 }
 for(const [x,z,w] of [[-3.9,-5,2],[-.65,-5.15,1.22]]){
   box(x,4.79,z,w+.02,.055,.48,0xb4694c);
   for(let i=0;i<3;i++)box(x,4.825,z+.12+i*.04,w,.01,.015,0xebd2aa);
 }
 for(let i=0;i<23;i++)box(-1.1+i*.15,2.18,-7.47,.10,3.11,.07,0xa5744b);
 for(const x of [-4.26,-3.5,-2.74]){
   box(x,3.27,-4.9,.016,.93,.016,0x29251f);
   mesh(new T.CylinderGeometry(.09,.23,.23,24),x,2.78,-4.9,1,1,1,0x363936);
   oval(x,2.66,-4.9,.105,.05,.105,new T.MeshBasicMaterial({color:0xffe6a1}));
 }
 for(const x of [-.32,1.26])oval(x,1.39,-4.1,.33,.31,.16,0xd18c60).rotation.z=.22;
 for(const x of [-4.9,-3.9,-2.9]){
   box(x,2.92,-7.15,.975,.86,.54,0xd2b18a);
   box(x,2.51,-6.87,.76,.023,.02,0xffddb4);
 }
 for(const [x,y,z] of [[-3.5,2.53,-4.8],[.45,3.22,-3.5],[-3.9,5.6,-5.3]]){
   const light=new T.PointLight(0xffc77d,3.5,4);light.position.set(x,y,z);scene.add(light);
 }
 for(const x of [4.67,6.33])box(x,1.54,-4.31,.064,.81,.115,0x172834);
 box(5.5,.9,-2.05,1.47,.2,.04,0x1b2530);
 box(5.5,.91,-2.02,.52,.13,.025,0xe0e7e6);
 // Short-range occlusion under furniture and the parked vehicle.
 const shade=document.createElement('canvas');shade.width=shade.height=128;
 const context=shade.getContext('2d');
 const gradient=context.createRadialGradient(64,64,5,64,64,64);
 gradient.addColorStop(0,'rgba(39,23,12,.54)');
 gradient.addColorStop(.58,'rgba(39,23,12,.32)');
 gradient.addColorStop(1,'rgba(39,23,12,0)');
 context.fillStyle=gradient;context.fillRect(0,0,128,128);
 const shadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false});
 for(const [x,y,z,w,d] of [[5.5,.498,-4,3.4,5.6],[.5,.595,-4.2,4,2.4],[.4,.596,-2.75,2.4,1.35],[-3.5,.53,-4.9,3.9,1.8],[-3.9,4,-5.65,3.4,3.5],[-.65,4,-5.8,2.4,3.5],[1.9,3.93,-5.4,2.3,1.6]]){
   const plane=new T.Mesh(new T.PlaneGeometry(w,d),shadow);
   plane.rotation.x=-Math.PI/2;plane.position.set(x,y,z);model.add(plane);
 }
 for(const x of [-6.03,-5.27])box(x,1.96,-3.35,.075,.16,4.27,0x423930).rotation.x=.842;
 const railGlass=new T.MeshStandardMaterial({color:0xb1dae1,transparent:true,opacity:.14,depthWrite:false});
 box(-1.7,4.36,-1.37,9.05,.86,.025,railGlass).castShadow=false;
 box(-1.7,4.81,-1.37,9.1,.048,.052,0x493b32);
 for(let i=0;i<7;i++)box(-6.2+i*1.5,4.36,-1.37,.032,.88,.036,0x495053);
 for(let i=0;i<3;i++){
   const z=-3.1-i*1.02;
   box(-6.19,5.64,z,.06,1.41,.84,0x534235);
   box(-6.15,5.64,z,.025,1.32,.76,0xf5ebd6);
   oval(-6.127,5.83-i*.17,z,.018,.32,.28,[0xb36548,0xb79a54,0x557772][i]);
 }
 for(let i=0;i<12;i++)box(-4.83+i*.22,1.06,-4.45,.14,.95,.04,0xa1754c);
 for(let i=0;i<5;i++)box(5.5,.825+i*.036,-2.025,1.38,.014,.023,0x45535d);
 for(const x of [4.67,6.33]){
   box(x,1.57,-3.26,.068,.76,.085,0x416782).rotation.x=-.37;
   box(x,1.66,-4.39,.06,.65,.10,0x293740);
 }
 renderer.shadowMap.needsUpdate=true;
}

