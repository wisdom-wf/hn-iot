(function(){
  if(typeof SOLUTION_PRESETS==='undefined'||typeof SolutionConfigCore==='undefined') return;
  const esc=value=>String(value==null?'':value).replace(/[<>"]/g,'');
  const shortName=value=>{
    const text=String(value||'').replace(/[（(].*$/,'').replace(/^(智能|4G|NB-IoT)\s*/,'');
    return text.length>6?text.slice(0,6)+'…':text;
  };
  let current=null;
  let activePreset='security';
  let selectedKey=null;
  let engine=null;

  function renderTabs(){
    const box=current.presets;
    box.innerHTML='';
    Object.values(SOLUTION_PRESETS).forEach(preset=>{
      const button=document.createElement('button');
      button.type='button';
      button.className='solution-preset'+(preset.id===activePreset?' on':'');
      button.textContent=preset.name;
      button.setAttribute('role','tab');
      button.setAttribute('aria-selected',preset.id===activePreset?'true':'false');
      button.addEventListener('click',()=>setPreset(preset.id));
      box.appendChild(button);
    });
  }

  function renderPanel(){
    const preset=SOLUTION_PRESETS[activePreset];
    const items=SolutionConfigCore.getPresetItems(activePreset);
    const stats=SolutionConfigCore.getPresetStats(activePreset);
    const selected=items.find(item=>item.key===selectedKey);
    current.title.textContent=preset.name;
    current.desc.textContent=preset.desc;
    current.stats.innerHTML='<div><b>'+stats.devices+'</b><span>设备数量</span></div>'+
      '<div><b>'+stats.types+'</b><span>设备类型</span></div>'+
      '<div><b>'+stats.rooms+'</b><span>覆盖空间</span></div>';
    current.selected.hidden=!selected;
    if(selected){
      current.selected.innerHTML='<div class="solution-selected-top"><img src="assets/devices/'+esc(selected.product.img)+'" alt="'+esc(selected.product.name)+'">'+
        '<div><h4>'+esc(selected.product.name)+'</h4><div class="model">'+esc(selected.product.model)+'</div></div></div>'+
        '<p>'+esc(selected.product.desc)+'</p><a href="device.html?id='+esc(selected.product.id)+'">查看设备详情</a>';
    }
    current.list.innerHTML='';
    items.forEach(item=>{
      const button=document.createElement('button');
      button.type='button';
      button.className='solution-item'+(item.key===selectedKey?' on':'');
      button.innerHTML='<img src="assets/devices/'+esc(item.product.img)+'" alt="" loading="lazy">'+
        '<span><b>'+esc(item.product.name)+'</b><small>'+esc(SOLUTION_ROOMS[item.room].name)+' · '+esc(item.product.model)+'</small></span>'+
        '<span class="qty">×'+item.quantity+'</span>';
      button.addEventListener('click',()=>selectItem(item.key));
      current.list.appendChild(button);
    });
    current.note.textContent='※ 方案与摆位为演示示意，实际配置以现场勘测和沟通结果为准。';
  }

  function selectItem(key){
    selectedKey=key;
    renderPanel();
    if(engine) engine.select(key);
  }

  function setPreset(presetId){
    if(!SOLUTION_PRESETS[presetId]) return;
    activePreset=presetId;
    selectedKey=null;
    renderTabs();
    renderPanel();
    const items=SolutionConfigCore.getPresetItems(activePreset);
    if(engine) engine.setItems(items);
    ensureEngine();
  }

  async function ensureEngine(){
    if(engine||current.loading||!current.inView) return;
    current.loading=true;
    try{
      const [THREE,controlsModule]=await Promise.all([import('three'),import('./assets/vendor/OrbitControls.js')]);
      engine=createEngine(THREE,controlsModule.OrbitControls);
      engine.setItems(SolutionConfigCore.getPresetItems(activePreset));
      current.viewport.classList.add('is-3d');
    }catch(error){
      console.error('Solution configurator failed to initialize:',error);
      current.fallback.hidden=false;
    }finally{
      current.loading=false;
    }
  }

  function createEngine(THREE,OrbitControls){
    const viewport=current.viewport;
    const labels=current.labels;
    const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,innerWidth<640?1.25:1.5));
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.06;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.domElement.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
    viewport.insertBefore(renderer.domElement,labels);

    const scene=new THREE.Scene();
    const camera=new THREE.PerspectiveCamera(36,1,10,4000);
    const target=new THREE.Vector3(0,12,0);
    const INIT_POLAR=.72,INIT_AZIM=-.62;
    let baseDist=1300,userTouched=false,lastZoom=-1;
    camera.position.setFromSphericalCoords(baseDist,INIT_POLAR,INIT_AZIM).add(target);
    const controls=new OrbitControls(camera,renderer.domElement);
    controls.target.copy(target);
    controls.enableDamping=true;
    controls.dampingFactor=.08;
    controls.minDistance=620;
    controls.maxDistance=1900;
    controls.minPolarAngle=.28;
    controls.maxPolarAngle=1.24;
    controls.rotateSpeed=.55;
    controls.zoomSpeed=.85;
    controls.enablePan=false;
    controls.autoRotate=!reduceMotion; controls.autoRotateSpeed=.5;

    const hemi=new THREE.HemisphereLight(0xFFF8EC,0xCFC4AE,1.15);
    scene.add(hemi);
    const sun=new THREE.DirectionalLight(0xFFF1DC,2.0);
    sun.position.set(520,920,480);
    sun.castShadow=true;
    const shadowSize=innerWidth<640?1024:2048;
    sun.shadow.mapSize.set(shadowSize,shadowSize);
    sun.shadow.camera.left=-620;
    sun.shadow.camera.right=620;
    sun.shadow.camera.top=620;
    sun.shadow.camera.bottom=-620;
    sun.shadow.camera.near=180;
    sun.shadow.camera.far=2200;
    sun.shadow.bias=-.00035;
    sun.shadow.normalBias=1.1;
    scene.add(sun);

    const ground=new THREE.Mesh(
      new THREE.CircleGeometry(720,64),
      new THREE.MeshStandardMaterial({color:0xF2EEE5,roughness:1})
    );
    ground.rotation.x=-Math.PI/2;
    ground.position.y=-20;
    ground.receiveShadow=true;
    scene.add(ground);

    const unitBox=new THREE.BoxGeometry(1,1,1);
    const unitCyl=new THREE.CylinderGeometry(1,1,1,20);
    const unitSphere=new THREE.SphereGeometry(1,14,10);
    const mat=(color,roughness=.85,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
    const mats={
      slab:mat(0xECE5D8,1),floor:mat(0xFFFFFF,.96),wall:mat(0xF7F3EB,.92),wallCap:mat(0xE7DED0,.9),
      wood:mat(0xD3B98F,.78),woodDark:mat(0xA8845D,.82),white:mat(0xFFFFFF,.86),soft:mat(0xE6D8BF,.96),
      fabric:mat(0xC9BBA6,.98),rug:mat(0xD9C7AE,1),dark:mat(0x3E403F,.72,.08),metal:mat(0xB9BBB7,.42,.45),
      glass:mat(0xB9D4D5,.2,.12),green:mat(0x66765B,.92),pot:mat(0xB86F52,.9),grout:mat(0xD8CDBC,.95),
      pole:mat(0x8A8478,.6),ring:mat(0xFFFFFF,.5),shadow:new THREE.MeshBasicMaterial({color:0x3A3020,transparent:true,opacity:.14})
    };
    mats.glass.transparent=true;
    mats.glass.opacity=.58;
    const model=new THREE.Group();
    scene.add(model);

    function addBox(x,y,z,sx,sy,sz,material,ry=0){
      const mesh=new THREE.Mesh(unitBox,material);
      mesh.position.set(x,y,z);
      mesh.scale.set(sx,sy,sz);
      mesh.rotation.y=ry;
      mesh.castShadow=true;
      mesh.receiveShadow=true;
      model.add(mesh);
      return mesh;
    }

    function makeInstanced(geo,material,items,shadow=true){
      if(!items.length) return null;
      const mesh=new THREE.InstancedMesh(geo,material,items.length);
      const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),quaternion=new THREE.Quaternion(),scale=new THREE.Vector3(),euler=new THREE.Euler();
      items.forEach((item,index)=>{
        euler.set(0,item.ry||0,0);
        quaternion.setFromEuler(euler);
        position.set(item.x,item.y,item.z);
        scale.set(item.sx,item.sy,item.sz);
        matrix.compose(position,quaternion,scale);
        mesh.setMatrixAt(index,matrix);
        if(item.color!=null) mesh.setColorAt(index,new THREE.Color(item.color));
      });
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor) mesh.instanceColor.needsUpdate=true;
      mesh.castShadow=!!shadow;
      mesh.receiveShadow=true;
      return mesh;
    }

    const X=gx=>gx-400,Z=gz=>gz-280;
    const FLOOR_TOP=6,WALL_H=54,WALL_T=8,DOOR_W=62;
    const floorColors={bedroom:0xF3E9DA,living:0xF8F3EA,kitchen:0xEDF0EC,bathroom:0xE7EFED,dining:0xF1E7D7};
    const floors=[],walls=[],caps=[],baseboards=[],grout=[],wood=[],woodDark=[],white=[],soft=[],fabric=[],dark=[],metal=[],glass=[],cyl=[],leaves=[];
    const push=(list,x,y,z,sx,sy,sz,ry=0,color)=>list.push({x,y,z,sx,sy,sz,ry,color});

    function addWallRun(r,side,a,b){
      const horizontal=side==='N'||side==='S';
      const length=b-a;
      if(length<2) return;
      const mid=(a+b)/2;
      const fixed=side==='N'?r.y:side==='S'?r.y+r.h:side==='W'?r.x:r.x+r.w;
      const x=horizontal?X(mid):X(fixed),z=horizontal?Z(fixed):Z(mid);
      const sx=horizontal?length:WALL_T,sz=horizontal?WALL_T:length;
      push(walls,x,FLOOR_TOP+WALL_H/2,z,sx,WALL_H,sz);
      push(caps,x,FLOOR_TOP+WALL_H+2,z,sx+4,4,sz+4);
      push(baseboards,x,FLOOR_TOP+5,z,horizontal?length:2,10,horizontal?2:length);
    }

    function addDoor(r){
      const side=r.door,horizontal=side==='N'||side==='S';
      const fixed=side==='N'?r.y:side==='S'?r.y+r.h:side==='W'?r.x:r.x+r.w;
      const center=(horizontal?r.x:r.y)+(horizontal?r.w:r.h)/2;
      const cx=horizontal?X(center):X(fixed),cz=horizontal?Z(fixed):Z(center);
      const postX=horizontal?DOOR_W/2:0,postZ=horizontal?0:DOOR_W/2;
      [-1,1].forEach(sign=>push(wood,horizontal?cx+postX*sign:cx,FLOOR_TOP+WALL_H/2,horizontal?cz:cz+postZ*sign,horizontal?5:WALL_T+4,WALL_H+4,horizontal?WALL_T+4:5));
      push(wood,cx,FLOOR_TOP+WALL_H-3,cz,horizontal?DOOR_W+10:WALL_T+4,6,horizontal?WALL_T+4:DOOR_W+10);
      const panel=addBox(cx,FLOOR_TOP+(WALL_H-8)/2+3,cz,horizontal?DOOR_W-12:4,WALL_H-8,horizontal?4:DOOR_W-12,mats.woodDark,horizontal?(side==='N'?-.52:.52):(Math.PI/2+(side==='W'?.52:-.52)));
      panel.castShadow=true;
    }

    function addWindow(r,side,offset){
      const horizontal=side==='N'||side==='S';
      const fixed=side==='N'?r.y:side==='S'?r.y+r.h:side==='W'?r.x:r.x+r.w;
      const center=(horizontal?r.x:r.y)+(horizontal?r.w:r.h)/2+offset;
      const cx=horizontal?X(center):X(fixed),cz=horizontal?Z(fixed):Z(center);
      const y=FLOOR_TOP+31;
      addBox(cx,y,cz,horizontal?72:2,28,horizontal?2:72,mats.glass);
      push(white,cx,y+16,cz,horizontal?80:5,4,horizontal?5:80);
      push(white,cx,y-16,cz,horizontal?80:5,4,horizontal?5:80);
      [-1,1].forEach(sign=>push(white,horizontal?cx+38*sign:cx,y,horizontal?cz:cz+38*sign,horizontal?4:5,32,horizontal?5:4));
      push(white,cx,y,cz,horizontal?3:5,28,horizontal?5:3);
    }

    function addPlant(x,z,scale=1){
      push(cyl,x,FLOOR_TOP+12*scale,z,13*scale,24*scale,13*scale);
      leaves.push({x:x-10*scale,y:FLOOR_TOP+40*scale,z,sx:16*scale,sy:24*scale,sz:12*scale});
      leaves.push({x:x+10*scale,y:FLOOR_TOP+43*scale,z:z+4*scale,sx:15*scale,sy:27*scale,sz:12*scale});
      leaves.push({x,y:FLOOR_TOP+54*scale,z:z-4*scale,sx:13*scale,sy:22*scale,sz:13*scale});
    }

    function furnish(r){
      const cx=X(r.x+r.w/2),cz=Z(r.y+r.h/2);
      if(r.kind==='bedroom'){
        addBox(cx-18,FLOOR_TOP+1,cz+8,196,2,166,mats.rug);
        const bx=cx-28,bz=cz+4;
        push(wood,bx,FLOOR_TOP+9,bz,152,16,184);
        push(white,bx,FLOOR_TOP+21,bz,144,12,176);
        push(soft,bx,FLOOR_TOP+31,bz+28,144,10,120);
        push(soft,bx-38,FLOOR_TOP+36,bz-61,58,9,32);
        push(soft,bx+38,FLOOR_TOP+36,bz-61,58,9,32);
        push(wood,bx,FLOOR_TOP+38,bz-97,160,60,8);
        push(wood,bx-106,FLOOR_TOP+16,bz-72,42,28,42);
        push(wood,bx+106,FLOOR_TOP+16,bz-72,42,28,42);
        push(cyl,bx-106,FLOOR_TOP+38,bz-72,9,20,9);
        push(cyl,bx+106,FLOOR_TOP+38,bz-72,9,20,9);
        push(soft,bx,FLOOR_TOP+16,bz+111,112,20,34);
        push(wood,X(r.x+28),FLOOR_TOP+43,Z(r.y+r.h/2),44,80,118);
        push(white,X(r.x+51),FLOOR_TOP+44,Z(r.y+r.h/2),3,66,2);
      }
      if(r.kind==='living'){
        addBox(cx,FLOOR_TOP+1,cz+4,238,2,162,mats.rug);
        push(fabric,cx,FLOOR_TOP+14,cz-68,202,22,62);
        push(fabric,cx,FLOOR_TOP+35,cz-91,202,48,14);
        push(fabric,cx-96,FLOOR_TOP+27,cz-65,18,34,66);
        push(fabric,cx+96,FLOOR_TOP+27,cz-65,18,34,66);
        push(soft,cx-46,FLOOR_TOP+29,cz-62,54,10,42);
        push(soft,cx+46,FLOOR_TOP+29,cz-62,54,10,42);
        push(wood,cx,FLOOR_TOP+13,cz+4,112,12,66);
        push(woodDark,cx-42,FLOOR_TOP+5,cz+4,8,12,50);
        push(woodDark,cx+42,FLOOR_TOP+5,cz+4,8,12,50);
        push(wood,cx,FLOOR_TOP+14,cz+81,166,24,36);
        push(dark,cx,FLOOR_TOP+48,cz+78,126,58,5);
        push(metal,cx,FLOOR_TOP+21,cz+78,136,5,28);
        push(cyl,cx-142,FLOOR_TOP+5,cz-86,18,8,18);
        push(metal,cx-142,FLOOR_TOP+43,cz-86,2,76,2);
        push(soft,cx-142,FLOOR_TOP+80,cz-86,34,22,34);
        addPlant(cx+154,cz+64,.9);
      }
      if(r.kind==='kitchen'){
        push(wood,X(r.x+18),FLOOR_TOP+28,Z(r.y+24),32,52,r.h-48);
        push(wood,cx,FLOOR_TOP+28,Z(r.y+24),r.w-36,52,34);
        push(white,X(r.x+18),FLOOR_TOP+57,Z(r.y+24),38,6,r.h-42);
        push(white,cx,FLOOR_TOP+57,Z(r.y+24),r.w-28,6,42);
        push(dark,cx+30,FLOOR_TOP+61,Z(r.y+24),54,3,28);
        push(metal,cx+30,FLOOR_TOP+64,Z(r.y+24),46,2,2);
        push(dark,cx-54,FLOOR_TOP+62,Z(r.y+24),58,5,30);
        [-1,1].forEach(sx=>[-1,1].forEach(sz=>push(cyl,cx-54+sx*15,FLOOR_TOP+66,Z(r.y+24)+sz*8,6,2,6)));
        push(white,X(r.x+r.w-34),FLOOR_TOP+48,cz,54,88,66);
        push(metal,X(r.x+r.w-34),FLOOR_TOP+52,cz+34,3,64,2);
        push(wood,cx,FLOOR_TOP+24,cz+52,96,40,34);
        push(white,cx,FLOOR_TOP+46,cz+52,104,5,42);
      }
      if(r.kind==='bathroom'){
        push(white,cx-12,FLOOR_TOP+15,Z(r.y+38),126,26,62);
        push(soft,cx-12,FLOOR_TOP+29,Z(r.y+38),108,5,46);
        push(white,cx+58,FLOOR_TOP+17,Z(r.y+r.h-42),42,30,54);
        push(white,cx+58,FLOOR_TOP+36,Z(r.y+r.h-66),42,38,16);
        push(wood,cx-48,FLOOR_TOP+24,Z(r.y+r.h-30),72,40,38);
        push(white,cx-48,FLOOR_TOP+46,Z(r.y+r.h-30),80,6,44);
        push(dark,cx-48,FLOOR_TOP+50,Z(r.y+r.h-30),42,4,26);
        push(glass,cx-48,FLOOR_TOP+65,Z(r.y+8),64,40,3);
        push(metal,cx+76,FLOOR_TOP+45,cz,3,4,48);
      }
      if(r.kind==='dining'){
        addBox(cx,FLOOR_TOP+1,cz,176,2,142,mats.rug);
        push(wood,cx,FLOOR_TOP+24,cz,124,12,82);
        push(woodDark,cx-46,FLOOR_TOP+10,cz-26,8,26,8);
        push(woodDark,cx+46,FLOOR_TOP+10,cz-26,8,26,8);
        push(woodDark,cx-46,FLOOR_TOP+10,cz+26,8,26,8);
        push(woodDark,cx+46,FLOOR_TOP+10,cz+26,8,26,8);
        [-1,1].forEach(sign=>{
          push(soft,cx,FLOOR_TOP+16,cz+sign*64,92,12,34);
          push(soft,cx,FLOOR_TOP+32,cz+sign*78,92,34,8);
          push(wood,cx-54,FLOOR_TOP+14,cz+sign*64,8,24,30);
          push(wood,cx+54,FLOOR_TOP+14,cz+sign*64,8,24,30);
        });
        push(wood,X(r.x+r.w-28),FLOOR_TOP+30,cz,42,54,112);
        push(white,X(r.x+r.w-28),FLOOR_TOP+59,cz,48,5,120);
        addPlant(cx-92,cz-66,.8);
      }
    }

    addBox(0,-9,0,850,18,610,mats.slab);
    Object.values(SOLUTION_ROOMS).forEach(room=>{
      const cx=X(room.x+room.w/2),cz=Z(room.y+room.h/2);
      floors.push({x:cx,y:3,z:cz,sx:room.w-3,sy:6,sz:room.h-3,color:floorColors[room.kind]});
      for(let gx=room.x+36;gx<room.x+room.w;gx+=36) push(grout,X(gx),6.6,cz,1,.7,room.h-8);
      for(let gz=room.y+36;gz<room.y+room.h;gz+=36) push(grout,cx,6.6,Z(gz),room.w-8,.7,1);
      ['N','S','E','W'].forEach(side=>{
        const horizontal=side==='N'||side==='S';
        const start=horizontal?room.x:room.y,end=start+(horizontal?room.w:room.h);
        if(side===room.door){
          const center=start+(end-start)/2;
          addWallRun(room,side,start,center-DOOR_W/2);
          addWallRun(room,side,center+DOOR_W/2,end);
        }else addWallRun(room,side,start,end);
      });
      furnish(room);
      addDoor(room);
    });
    addWindow(SOLUTION_ROOMS.bedroom,'N',-54);
    addWindow(SOLUTION_ROOMS.living,'S',104);
    addWindow(SOLUTION_ROOMS.kitchen,'S',-46);
    addWindow(SOLUTION_ROOMS.bathroom,'E',0);
    addWindow(SOLUTION_ROOMS.dining,'S',52);

    [makeInstanced(unitBox,mats.floor,floors,false),
     makeInstanced(unitBox,mats.grout,grout,false),
     makeInstanced(unitBox,mats.wall,walls,true),
     makeInstanced(unitBox,mats.wallCap,caps,true),
     makeInstanced(unitBox,mats.white,baseboards,true),
     makeInstanced(unitBox,mats.wood,wood,true),
     makeInstanced(unitBox,mats.woodDark,woodDark,true),
     makeInstanced(unitBox,mats.white,white,true),
     makeInstanced(unitBox,mats.soft,soft,true),
     makeInstanced(unitBox,mats.fabric,fabric,true),
     makeInstanced(unitBox,mats.dark,dark,true),
     makeInstanced(unitBox,mats.metal,metal,true),
     makeInstanced(unitBox,mats.glass,glass,false),
     makeInstanced(unitCyl,mats.wood,cyl,true),
     makeInstanced(unitSphere,mats.green,leaves,true)
    ].forEach(mesh=>{if(mesh)model.add(mesh);});

    const deviceGroup=new THREE.Group();
    scene.add(deviceGroup);
    const roomLayer=document.createElement('div');
    roomLayer.className='solution-room-labels';
    viewport.insertBefore(roomLayer,labels);
    const roomLabels=Object.entries(SOLUTION_ROOMS).map(([key,room])=>{
      const element=document.createElement('span');
      element.className='solution-room';
      element.textContent=room.name;
      roomLayer.appendChild(element);
      return {element,anchor:new THREE.Vector3(room.x+room.w/2-400,8,room.y+room.h/2-280)};
    });
    const pinGeo=new THREE.SphereGeometry(10,18,14);
    const ringGeo=new THREE.SphereGeometry(13,18,14);
    const poleGeo=new THREE.CylinderGeometry(1.7,1.7,46,8);
    const discGeo=new THREE.CircleGeometry(16,24);
    let pinObjects=[],hoveredKey=null;

    function clearDevices(){
      deviceGroup.traverse(object=>{
        if(object.isMesh&&object.material&&object.material!==mats.pole&&object.material!==mats.ring&&object.material!==mats.shadow) object.material.dispose();
      });
      deviceGroup.clear();
      labels.innerHTML='';
      pinObjects=[];
      hoveredKey=null;
    }

    function setItems(items){
      clearDevices();
      items.forEach(item=>{
        const color=SCENE_CATS[item.product.cat]?.color||'#C4452F';
        const px=item.x-400,pz=item.z-280;
        const material=new THREE.MeshStandardMaterial({color:new THREE.Color(color),roughness:.42});
        const group=new THREE.Group();
        group.position.set(px,0,pz);
        const disc=new THREE.Mesh(discGeo,mats.shadow);
        disc.rotation.x=-Math.PI/2;
        disc.position.y=FLOOR_TOP+.5;
        const pole=new THREE.Mesh(poleGeo,mats.pole);
        pole.position.y=FLOOR_TOP+23;
        pole.castShadow=true;
        const ring=new THREE.Mesh(ringGeo,mats.ring);
        ring.position.y=FLOOR_TOP+56;
        ring.castShadow=true;
        const head=new THREE.Mesh(pinGeo,material);
        head.position.y=FLOOR_TOP+56;
        head.castShadow=true;
        head.userData.key=item.key;
        group.add(disc,pole,ring,head);
        deviceGroup.add(group);
        const label=document.createElement('button');
        label.type='button';
        label.className='solution-pin';
        label.style.setProperty('--pin',color);
        label.title=item.product.name;
        label.innerHTML='<i></i><span>'+esc(shortName(item.product.name))+'</span>';
        label.setAttribute('aria-label',item.product.name+'，查看设备');
        label.addEventListener('click',()=>selectItem(item.key));
        label.addEventListener('pointerenter',()=>{hoveredKey=item.key;invalidate();});
        label.addEventListener('pointerleave',()=>{if(hoveredKey===item.key)hoveredKey=null;invalidate();});
        labels.appendChild(label);
        pinObjects.push({item,group,head,ring,label,anchor:new THREE.Vector3(px,FLOOR_TOP+76,pz),hover:0});
      });
      invalidate();
    }

    function select(key){
      pinObjects.forEach(object=>object.label.classList.toggle('on',object.item.key===key));
      invalidate();
    }

    const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
    let downX=0,downY=0;
    function pick(event){
      const rect=renderer.domElement.getBoundingClientRect();
      pointer.set((event.clientX-rect.left)/rect.width*2-1,-((event.clientY-rect.top)/rect.height)*2+1);
      ray.setFromCamera(pointer,camera);
      const hits=ray.intersectObjects(pinObjects.map(object=>object.head),false);
      return hits.length?pinObjects.find(object=>object.head===hits[0].object):null;
    }
    renderer.domElement.addEventListener('pointerdown',event=>{downX=event.clientX;downY=event.clientY;stopAuto();});
    renderer.domElement.addEventListener('pointerup',event=>{
      if(Math.hypot(event.clientX-downX,event.clientY-downY)>6) return;
      const hit=pick(event);
      if(hit) selectItem(hit.item.key);
    });
    renderer.domElement.addEventListener('pointermove',event=>{
      if(event.buttons) return;
      const hit=pick(event);
      const key=hit?.item.key||null;
      if(key!==hoveredKey){hoveredKey=key;renderer.domElement.style.cursor=key?'pointer':'';invalidate();}
    });
    renderer.domElement.addEventListener('pointerleave',()=>{hoveredKey=null;renderer.domElement.style.cursor='';invalidate();});

    function stopAuto(){if(!userTouched){userTouched=true;controls.autoRotate=false;}}
    renderer.domElement.addEventListener('wheel',stopAuto,{passive:true});

    function fitDistance(){
      const tangent=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
      const aspect=camera.aspect||1;
      return THREE.MathUtils.clamp(Math.max(790/2/tangent,690/2/(tangent*aspect)),controls.minDistance,controls.maxDistance);
    }
    function resetView(){
      baseDist=fitDistance();
      controls.target.copy(target);
      camera.position.setFromSphericalCoords(baseDist,INIT_POLAR,INIT_AZIM).add(target);
      controls.update();
      controls.saveState();
      lastZoom=-1;
      invalidate();
    }
    function dolly(factor){
      stopAuto();
      const offset=camera.position.clone().sub(controls.target);
      offset.setLength(THREE.MathUtils.clamp(offset.length()*factor,controls.minDistance,controls.maxDistance));
      camera.position.copy(controls.target).add(offset);
      controls.update();
      invalidate();
    }
    viewport.querySelectorAll('[data-zoom]').forEach(button=>button.addEventListener('click',()=>{
      const action=button.dataset.zoom;
      if(action==='in') dolly(1/1.22);
      else if(action==='out') dolly(1.22);
      else if(action==='reset'){stopAuto();resetView();}
    }));

    let frame=0,inView=true;
    const projected=new THREE.Vector3();
    const zoomLabel=viewport.querySelector('#solutionZoomLabel');
    function projectLabels(){
      const w=viewport.clientWidth,h=viewport.clientHeight;
      const placed=[];
      pinObjects.forEach(object=>{
        projected.copy(object.anchor).project(camera);
        const visible=projected.z<1&&projected.x>-1.1&&projected.x<1.1&&projected.y>-1.1&&projected.y<1.1;
        object.label.style.visibility=visible?'':'hidden';
        const x=(projected.x*.5+.5)*w,y=(-projected.y*.5+.5)*h;
        object.label.style.left=x+'px';
        object.label.style.top=y+'px';
        if(visible) placed.push({label:object.label,x,y,w:object.label.offsetWidth,h:object.label.offsetHeight});
      });
      placed.sort((a,b)=>a.y-b.y);
      const settled=[];
      placed.forEach(entry=>{
        let y=entry.y;
        for(let attempt=0;attempt<8;attempt++){
          const hit=settled.find(other=>entry.x-entry.w/2<other.x+other.w/2+5&&entry.x+entry.w/2+5>other.x-other.w/2&&y-entry.h<other.y+5&&y+5>other.y-other.h);
          if(!hit) break;
          y=hit.y+entry.h+7;
          if(y>h-8){y=entry.y-(attempt+1)*(entry.h+7);break;}
        }
        y=Math.max(entry.h+8,Math.min(h-8,y));
        entry.label.style.top=y+'px';
        settled.push({...entry,y});
      });
      roomLabels.forEach(object=>{
        projected.copy(object.anchor).project(camera);
        object.element.style.visibility=projected.z<1?'':'hidden';
        object.element.style.left=((projected.x*.5+.5)*w)+'px';
        object.element.style.top=((-projected.y*.5+.5)*h)+'px';
      });
    }
    function render(){
      frame=0;
      if(!inView||document.hidden) return;
      const changed=controls.update();
      let animating=false;
      pinObjects.forEach(object=>{
        const goal=object.item.key===hoveredKey?1:0;
        if(Math.abs(goal-object.hover)>.01){
          object.hover+=(goal-object.hover)*.18;
          animating=true;
        }else object.hover=goal;
        const scale=1+object.hover*.18;
        object.head.scale.setScalar(scale);
        object.ring.scale.setScalar(scale);
        object.label.classList.toggle('hot',object.hover>.5);
      });
      projectLabels();
      const zoom=Math.round(baseDist/camera.position.distanceTo(controls.target)*100);
      if(zoom!==lastZoom){lastZoom=zoom;if(zoomLabel)zoomLabel.textContent=zoom+'%';}
      renderer.render(scene,camera);
      if(changed||animating) invalidate();
    }
    function invalidate(){
      if(!frame&&inView&&!document.hidden) frame=requestAnimationFrame(render);
    }
    controls.addEventListener('change',invalidate);
    new IntersectionObserver(entries=>{
      inView=entries[0].isIntersecting;
      if(inView) invalidate();
      else if(frame){cancelAnimationFrame(frame);frame=0;}
    },{threshold:.02}).observe(viewport);
    new ResizeObserver(()=>{
      const w=viewport.clientWidth,h=viewport.clientHeight;
      if(!w||!h) return;
      renderer.setSize(w,h,false);
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
      labels.classList.toggle('compact',w<640);
      if(!userTouched){
        baseDist=fitDistance();
        const offset=camera.position.clone().sub(controls.target).setLength(baseDist);
        camera.position.copy(controls.target).add(offset);
        controls.update();
        controls.saveState();
        lastZoom=-1;
      }
      invalidate();
    }).observe(viewport);
    renderer.setSize(viewport.clientWidth,viewport.clientHeight,false);
    camera.aspect=viewport.clientWidth/viewport.clientHeight;
    camera.updateProjectionMatrix();
    resetView();
    addEventListener('pagehide',()=>{renderer.dispose();},{once:true});
    return {setItems,select};
  }

  function mount(view,caseData){
    view.innerHTML='<div class="solution-shell"><div class="solution-main">'+
      '<div class="solution-presets" id="solutionPresets" role="tablist"></div>'+
      '<div class="solution-viewport" id="solutionViewport"><img class="solution-poster" src="assets/cases/case-config.webp" alt="方案配置参考加载预览">'+
      '<div class="solution-view-badge">3D · 实景户型</div><div class="solution-view-tools"><button type="button" data-zoom="out" aria-label="缩小">−</button><span id="solutionZoomLabel">100%</span><button type="button" data-zoom="in" aria-label="放大">＋</button><button type="button" data-zoom="reset" aria-label="复位视角">复位</button></div>'+
      '<div class="solution-labels" id="solutionLabels"></div><div class="solution-fallback" id="solutionFallback" hidden>当前浏览器不支持 3D，已保留方案图与设备清单。</div></div>'+
      '<div class="solution-hint"><span>拖动旋转 · 滚轮缩放 · 点设备标签查看</span><span>方案示意 · 非现场实测</span></div></div>'+
      '<aside class="solution-panel" id="solutionPanel"><div class="solution-panel-head"><h3 id="solutionTitle"></h3></div>'+
      '<p class="solution-panel-desc" id="solutionDesc"></p><div class="solution-stats" id="solutionStats"></div>'+
      '<div class="solution-selected" id="solutionSelected" hidden></div><div class="solution-list" id="solutionList"></div>'+
      '<p class="solution-note" id="solutionNote"></p></aside></div>';
    current={
      view,presets:view.querySelector('#solutionPresets'),viewport:view.querySelector('#solutionViewport'),labels:view.querySelector('#solutionLabels'),
      fallback:view.querySelector('#solutionFallback'),title:view.querySelector('#solutionTitle'),desc:view.querySelector('#solutionDesc'),
      stats:view.querySelector('#solutionStats'),selected:view.querySelector('#solutionSelected'),list:view.querySelector('#solutionList'),
      note:view.querySelector('#solutionNote'),inView:false,loading:false
    };
    renderTabs();
    renderPanel();
    new IntersectionObserver(entries=>{
      current.inView=entries[0].isIntersecting;
      if(current.inView) ensureEngine();
    },{threshold:.02}).observe(current.viewport);
  }

  window.SolutionConfig={mount,activate:ensureEngine};
})();
