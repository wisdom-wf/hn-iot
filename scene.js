/* 场景展示 · Three.js 3D 沙盘运行时
   依据真实平面图重建矮墙沙盘：房间地面 / 矮墙 / 简化家具 / 设备立牌
   交互：拖动旋转 / 滚轮缩放 / 右键平移 / 楼层切换 / 分类筛选 / 点立牌看概况
   依赖 PRODUCTS(products.js)、SCENE_PINS/SCENE_META/SCENE_ROOMS/SCENE_CATS(scene-data.js)
   WebGL 不可用时回退为平面图 + 点位模式。 */
import * as THREE from 'three';
import { OrbitControls } from './assets/vendor/OrbitControls.js';

(function(){
  if(typeof SCENE_PINS==='undefined'||typeof PRODUCTS==='undefined') return;
  const $=(s,r=document)=>r.querySelector(s);
  const $$=(s,r=document)=>[...r.querySelectorAll(s)];
  const esc=s=>String(s==null?'':s).replace(/[<>]/g,'');

  const devices={}; PRODUCTS.forEach(p=>devices[p.id]=p);
  const pins=SCENE_PINS.map(p=>({...p,dev:devices[p.id]})).filter(p=>p.dev);
  let activeFloor=1, activeCat='all';
  let previewOpener=null;

  const vp=$('#sceneViewport'); if(!vp) return;
  const labelsBox=$('#sceneLabels');
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;

  function shortName(n){
    let s=String(n||'').replace(/[（(].*$/,'').replace(/^(智能|4G|NB-IoT)\s*/,'');
    return s.length>5?s.slice(0,5)+'…':s;
  }

  /* ---------- 预览弹框（与原模块一致） ---------- */
  function openPreview(p,meta){
    const modal=$('#sceneModal'); if(!modal) return;
    const img=$('#smImg');
    img.src='assets/devices/'+p.dev.img;
    img.onerror=function(){this.style.visibility='hidden';};
    img.style.visibility='';
    const badge=$('#smBadge');
    badge.textContent=meta.name;
    badge.style.background=meta.color+'1a';
    badge.style.color=meta.color;
    $('#smTitle').textContent=p.dev.name;
    $('#smModel').textContent=p.dev.model;
    $('#smRoom').textContent=p.room||'方案示意点位';
    const desc=(p.dev.desc||'该设备详情请在设备页查看。').trim();
    $('#smDesc').textContent=desc.length>110?desc.slice(0,110)+'…':desc;
    $('#smDetail').href='device.html?id='+p.id;
    modal.classList.add('open');
    document.body.style.overflow='hidden';
    previewOpener=document.activeElement;
    const closeBtn=$('#smCancel'); if(closeBtn) closeBtn.focus();
  }
  function closePreview(){
    const modal=$('#sceneModal'); if(!modal) return;
    modal.classList.remove('open');
    document.body.style.overflow='';
    if(previewOpener&&previewOpener.focus) previewOpener.focus();
    previewOpener=null;
  }

  /* ---------- 回退模式：平面图 + 点位 ---------- */
  function startFallback(){
    const fb=$('#sceneFallback'); if(!fb) return;
    fb.hidden=false;
    const img=$('#sceneFallbackImg');
    const layer=$('#sceneFallbackPins');
    function renderFB(){
      const meta=SCENE_META['floor'+activeFloor];
      img.src='assets/floorplans/floor'+activeFloor+'.webp';
      img.alt=meta.name+' 平面图';
      layer.innerHTML='';
      pins.filter(p=>p.f===activeFloor&&(activeCat==='all'||p.cat===activeCat)).forEach(p=>{
        const cat=SCENE_CATS[p.cat]||{name:'其他',color:'#86868B'};
        const b=document.createElement('button');
        b.type='button'; b.className='fb-pin';
        b.style.left=(p.x/meta.w*100)+'%';
        b.style.top=(p.y/meta.h*100)+'%';
        b.style.setProperty('--pin',cat.color);
        b.title=p.dev.name;
        b.setAttribute('aria-label',p.dev.name+'，查看设备详情');
        b.innerHTML='<i></i><span>'+esc(shortName(p.dev.name))+'</span>';
        b.addEventListener('click',()=>openPreview(p,cat));
        layer.appendChild(b);
      });
      const c=$('#sceneCount'); if(c) c.textContent=layer.children.length;
    }
    $$('.sf-tab').forEach(b=>b.addEventListener('click',()=>{
      $$('.sf-tab').forEach(x=>x.classList.remove('on')); b.classList.add('on');
      activeFloor=+b.dataset.f; renderFB();
    }));
    $$('.sf-chip').forEach(b=>b.addEventListener('click',()=>{
      $$('.sf-chip').forEach(x=>x.classList.remove('on')); b.classList.add('on');
      activeCat=b.dataset.cat; renderFB();
    }));
    ['#sceneZoomIn','#sceneZoomOut','#sceneZoomReset'].forEach(s=>{const el=$(s);if(el)el.disabled=true;});
    const z=$('#sceneZoomLabel'); if(z) z.textContent='—';
    renderFB();
  }

  /* ---------- WebGL 能力检测 ---------- */
  let renderer;
  try{
    const test=document.createElement('canvas');
    if(!(test.getContext('webgl2')||test.getContext('webgl'))) throw new Error('no webgl');
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
  }catch(err){ startFallback(); bindCommon(); return; }

  /* ---------- 渲染器 / 相机 / 灯光 ---------- */
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.06;
  renderer.domElement.className='scene-canvas';
  vp.insertBefore(renderer.domElement,labelsBox);

  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(38,1,10,8000);
  const INIT_POLAR=0.78, INIT_AZIM=-0.6;
  let baseDist=1300;
  let lastZoom=-1;
  const target=new THREE.Vector3(0,10,0);
  camera.position.setFromSphericalCoords(baseDist,INIT_POLAR,INIT_AZIM).add(target);

  const hemi=new THREE.HemisphereLight(0xFFF8EC,0xCFC4AE,1.0); scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xFFF1DC,1.9);
  sun.position.set(620,950,420); sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.camera.left=-850; sun.shadow.camera.right=850;
  sun.shadow.camera.top=850; sun.shadow.camera.bottom=-850;
  sun.shadow.camera.near=200; sun.shadow.camera.far=2600;
  sun.shadow.bias=-0.0004; sun.shadow.normalBias=1.2;
  scene.add(sun);

  /* 大地圆盘：承接沙盘投影，边缘融入页面底色 */
  const ground=new THREE.Mesh(
    new THREE.CircleGeometry(1900,64),
    new THREE.MeshStandardMaterial({color:0xF2EEE5,roughness:1})
  );
  ground.rotation.x=-Math.PI/2; ground.position.y=-17; ground.receiveShadow=true;
  scene.add(ground);

  /* ---------- 材质与几何（共享，避免重复分配） ---------- */
  const unitBox=new THREE.BoxGeometry(1,1,1);
  const unitCyl=new THREE.CylinderGeometry(1,1,1,20);
  const matFloor=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.95});
  const matWall=new THREE.MeshStandardMaterial({color:0xF7F3EB,roughness:.9});
  const matWood=new THREE.MeshStandardMaterial({color:0xD3B98F,roughness:.8});
  const matWhite=new THREE.MeshStandardMaterial({color:0xFFFFFF,roughness:.85});
  const matSoft=new THREE.MeshStandardMaterial({color:0xE6D8BF,roughness:.95});
  const matSlab=new THREE.MeshStandardMaterial({color:0xECE5D8,roughness:1});
  const matPole=new THREE.MeshStandardMaterial({color:0x8A8478,roughness:.6});
  const matRing=new THREE.MeshStandardMaterial({color:0xFFFFFF,roughness:.5});
  const matShadow=new THREE.MeshBasicMaterial({color:0x3A3020,transparent:true,opacity:.16});
  const geoPole=new THREE.CylinderGeometry(1.8,1.8,1,8);
  const geoHead=new THREE.SphereGeometry(1,20,16);
  const geoDisc=new THREE.CircleGeometry(1,20);

  const FLOOR_TOP=6, WALL_H=34, WALL_T=8, DOOR_W=42;
  const floorColors={corridor:0xEAE3D4,open:0xFBF8F2,a:0xFFFFFF,b:0xF6F2EA};

  /* 实例化网格工具：items=[{x,y,z,sx,sy,sz,ry?,color?}] */
  function makeInstanced(geo,mat,items,shadow){
    if(!items.length) return null;
    const m=new THREE.InstancedMesh(geo,mat,items.length);
    const M=new THREE.Matrix4(),P=new THREE.Vector3(),Q=new THREE.Quaternion(),S=new THREE.Vector3(),E=new THREE.Euler();
    items.forEach((it,i)=>{
      E.set(0,it.ry||0,0); Q.setFromEuler(E);
      P.set(it.x,it.y,it.z); S.set(it.sx,it.sy,it.sz);
      M.compose(P,Q,S); m.setMatrixAt(i,M);
      if(it.color!=null) m.setColorAt(i,new THREE.Color(it.color));
    });
    if(m.instanceColor) m.instanceColor.needsUpdate=true;
    m.castShadow=!!shadow; m.receiveShadow=true;
    return m;
  }

  /* ---------- 家具生成（简化体块，坐标与房间同一世界坐标系） ---------- */
  function furnish(r,X,Z,wood,white,soft,cyl){
    const cx=X(r.x+r.w/2), cy=Z(r.y+r.h/2);
    const bed=(bx,by,bw,bl,vert)=>{
      const sx=vert?bw:bl, sz=vert?bl:bw;
      wood.push({x:bx,y:FLOOR_TOP+6,z:by,sx,sy:12,sz});
      white.push({x:bx,y:FLOOR_TOP+16,z:by,sx:sx-6,sy:8,sz:sz-6});
      const px=vert?bx:bx-bl/2+14, pz=vert?by-bl/2+14:by;
      soft.push({x:px,y:FLOOR_TOP+23,z:pz,sx:vert?bw-14:20,sy:6,sz:vert?20:bw-14});
      const fx=vert?bx:bx+bl*0.18, fz=vert?by+bl*0.18:by;
      soft.push({x:fx,y:FLOOR_TOP+21,z:fz,sx:vert?bw-6:bl*0.45,sy:4,sz:vert?bl*0.45:bw-6});
    };
    const beds=(n)=>{
      const vert=r.h>=r.w;
      const span=vert?r.w:r.h;
      const bw=Math.min(52,(span-24)/n-8), bl=Math.min(104,(vert?r.h:r.w)*0.62);
      for(let i=0;i<n;i++){
        const off=(i-(n-1)/2)*(span/n);
        bed(vert?cx+off:cx, vert?cy:cy+off, bw, bl, vert);
      }
    };
    switch(r.kind){
      case 'bed': beds(2); break;
      case 'bed1': beds(1); break;
      case 'bed3': case 'day': beds(3); break;
      case 'treat':
        white.push({x:cx,y:FLOOR_TOP+9,z:cy,sx:56,sy:18,sz:Math.min(100,r.h*0.6)});
        wood.push({x:X(r.x+r.w-24),y:FLOOR_TOP+10,z:Z(r.y+24),sx:32,sy:20,sz:32});
        break;
      case 'table':{
        const n=Math.max(1,Math.min(4,Math.round(r.w*r.h/16000)));
        const cols=n>2?2:1, rows=Math.ceil(n/cols);
        for(let i=0;i<n;i++){
          const gx=cx+((i%cols)-(cols-1)/2)*(r.w/(cols+0.4));
          const gz=cy+(Math.floor(i/cols)-(rows-1)/2)*(r.h/(rows+0.4));
          cyl.push({x:gx,y:FLOOR_TOP+8,z:gz,sx:26,sy:16,sz:26});
        }
        break;
      }
      case 'longtable':{
        const vert=r.h>=r.w;
        for(let i=0;i<2;i++){
          const off=(i-0.5)*(vert?r.w:r.h)*0.45;
          wood.push(vert
            ?{x:cx+off,y:FLOOR_TOP+8,z:cy,sx:34,sy:16,sz:r.h*0.6}
            :{x:cx,y:FLOOR_TOP+8,z:cy+off,sx:r.w*0.6,sy:16,sz:34});
        }
        break;
      }
      case 'sofa':
        soft.push({x:cx,y:FLOOR_TOP+8,z:Z(r.y+r.h-26),sx:r.w*0.62,sy:16,sz:32});
        soft.push({x:cx,y:FLOOR_TOP+16,z:Z(r.y+r.h-12),sx:r.w*0.62,sy:28,sz:10});
        wood.push({x:cx,y:FLOOR_TOP+6,z:cy,sx:40,sy:12,sz:26});
        break;
      case 'kitchen':
        wood.push({x:cx,y:FLOOR_TOP+9,z:Z(r.y+16),sx:r.w-24,sy:18,sz:26});
        wood.push({x:X(r.x+r.w-16),y:FLOOR_TOP+9,z:cy+14,sx:26,sy:18,sz:r.h-56});
        break;
      case 'bath':
        white.push({x:cx-10,y:FLOOR_TOP+7,z:Z(r.y+24),sx:18,sy:14,sz:24});
        white.push({x:cx+8,y:FLOOR_TOP+7,z:Z(r.y+r.h-26),sx:16,sy:14,sz:20});
        break;
      case 'plain':
        if(!r.open&&r.w>=150){
          wood.push({x:cx,y:FLOOR_TOP+8,z:cy,sx:80,sy:16,sz:36});
          white.push({x:cx,y:FLOOR_TOP+26,z:cy-10,sx:56,sy:24,sz:5});
        }
        break;
    }
  }

  /* ---------- 楼层构建 ---------- */
  const floorGroups={};
  function buildFloor(f){
    const meta=SCENE_META['floor'+f];
    const rooms=SCENE_ROOMS['floor'+f]||[];
    const g=new THREE.Group();
    const ox=-meta.w/2, oz=-meta.h/2;
    const X=gx=>gx+ox, Z=gy=>gy+oz;

    /* 底板 */
    const slab=new THREE.Mesh(unitBox,matSlab);
    slab.scale.set(meta.w+70,16,meta.h+70);
    slab.position.set(0,-8,0);
    slab.receiveShadow=true; slab.castShadow=true;
    g.add(slab);

    /* 房间地面（实例化 + 逐实例颜色） */
    const floors=[],walls=[],wood=[],white=[],soft=[],cyl=[];
    rooms.forEach((r,i)=>{
      const color=r.kind==='corridor'?floorColors.corridor:(r.open?floorColors.open:(i%2?floorColors.b:floorColors.a));
      floors.push({x:X(r.x+r.w/2),y:3,z:Z(r.y+r.h/2),sx:r.w-3,sy:6,sz:r.h-3,color});
      if(r.kind==='corridor'||r.open) return;
      /* 四面矮墙，门向留洞 */
      const seg=(side)=>{
        const horiz=(side==='N'||side==='S');
        const len=horiz?r.w:r.h;
        const fixed=side==='N'?r.y:side==='S'?r.y+r.h:side==='W'?r.x:r.x+r.w;
        const mk=(a,b)=>{
          const mid=(a+b)/2, L=b-a;
          if(L<2) return;
          walls.push(horiz
            ?{x:X(mid),y:FLOOR_TOP+WALL_H/2,z:Z(fixed),sx:L,sy:WALL_H,sz:WALL_T}
            :{x:X(fixed),y:FLOOR_TOP+WALL_H/2,z:Z(mid),sx:WALL_T,sy:WALL_H,sz:L});
        };
        if(side===r.door){
          const c=(horiz?r.x:r.y)+len/2;
          mk(horiz?r.x:r.y, c-DOOR_W/2);
          mk(c+DOOR_W/2, horiz?r.x+r.w:r.y+r.h);
        }else mk(horiz?r.x:r.y, horiz?r.x+r.w:r.y+r.h);
      };
      ['N','S','E','W'].forEach(seg);
      furnish(r,X,Z,wood,white,soft,cyl);
    });
    [makeInstanced(unitBox,matFloor,floors,false),
     makeInstanced(unitBox,matWall,walls,true),
     makeInstanced(unitBox,matWood,wood,true),
     makeInstanced(unitBox,matWhite,white,true),
     makeInstanced(unitBox,matSoft,soft,true),
     makeInstanced(unitCyl,matWood,cyl,true)
    ].forEach(m=>{if(m)g.add(m);});

    /* 设备立牌 */
    const pinObjs=[];
    pins.filter(p=>p.f===f).forEach(p=>{
      const cat=SCENE_CATS[p.cat]||{name:'其他',color:'#86868B'};
      const px=X(p.x), pz=Z(p.y);
      const grp=new THREE.Group(); grp.position.set(px,0,pz);
      const disc=new THREE.Mesh(geoDisc,matShadow);
      disc.rotation.x=-Math.PI/2; disc.scale.setScalar(15); disc.position.y=FLOOR_TOP+0.4;
      const pole=new THREE.Mesh(geoPole,matPole);
      pole.scale.y=46; pole.position.y=FLOOR_TOP+23; pole.castShadow=true;
      const ring=new THREE.Mesh(geoHead,matRing);
      ring.scale.setScalar(13); ring.position.y=FLOOR_TOP+56; ring.castShadow=true;
      const head=new THREE.Mesh(geoHead,new THREE.MeshStandardMaterial({color:new THREE.Color(cat.color),roughness:.45}));
      head.scale.setScalar(10.5); head.position.y=FLOOR_TOP+56;
      grp.add(disc,pole,ring,head);
      g.add(grp);

      const lab=document.createElement('button');
      lab.type='button'; lab.className='pin-lab';
      lab.style.setProperty('--pin',cat.color);
      lab.innerHTML='<i></i><b title="'+esc(p.dev.name)+'">'+esc(shortName(p.dev.name))+'</b>';
      lab.setAttribute('aria-label',p.dev.name+'，查看设备详情');
      lab.addEventListener('click',()=>openPreview(p,cat));
      labelsBox.appendChild(lab);

      pinObjs.push({p,cat,grp,head,ring,lab,anchor:new THREE.Vector3(px,FLOOR_TOP+76,pz),hover:0});
    });

    /* 房间名标签 */
    const roomLabs=[];
    rooms.filter(r=>r.kind!=='corridor').forEach(r=>{
      const el=document.createElement('span');
      el.className='room-lab'; el.textContent=r.name;
      labelsBox.appendChild(el);
      roomLabs.push({el,anchor:new THREE.Vector3(X(r.x+r.w/2),FLOOR_TOP+2,Z(r.y+r.h/2))});
    });

    g.visible=false;
    scene.add(g);
    floorGroups[f]={g,pinObjs,roomLabs};
  }
  buildFloor(1); buildFloor(2);

  /* ---------- 控制器 ---------- */
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.target.copy(target);
  controls.enableDamping=true; controls.dampingFactor=.08;
  controls.minDistance=550; controls.maxDistance=2600;
  controls.minPolarAngle=.2; controls.maxPolarAngle=1.32;
  controls.rotateSpeed=.55; controls.zoomSpeed=.9; controls.panSpeed=.8;
  controls.screenSpacePanning=true;
  controls.autoRotate=!reduceMotion; controls.autoRotateSpeed=.5;
  controls.update();

  /* 按视口宽高比计算「整层入画」的相机距离 */
  function fitDistance(){
    const meta=SCENE_META['floor'+activeFloor];
    const t=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    const aspect=camera.aspect||1;
    const d=Math.max((meta.h+180)/2/t,(meta.w+180)/2/(t*aspect));
    return THREE.MathUtils.clamp(d,controls.minDistance,controls.maxDistance);
  }
  function resetView(){
    baseDist=fitDistance();
    controls.target.copy(target);
    camera.position.setFromSphericalCoords(baseDist,INIT_POLAR,INIT_AZIM).add(target);
    controls.update();
    controls.saveState();
    lastZoom=-1;
  }
  resetView();

  let userTouched=false;
  function stopAuto(){ if(!userTouched){userTouched=true;controls.autoRotate=false;} }
  renderer.domElement.addEventListener('pointerdown',stopAuto);
  renderer.domElement.addEventListener('wheel',stopAuto,{passive:true});

  /* ---------- 楼层 / 分类 / 工具 ---------- */
  function applyFilter(){
    const fg=floorGroups[activeFloor];
    let n=0;
    fg.pinObjs.forEach(o=>{
      const on=activeCat==='all'||o.p.cat===activeCat;
      o.grp.visible=on; o.lab.style.display=on?'':'none';
      if(on)n++;
    });
    const c=$('#sceneCount'); if(c) c.textContent=n;
  }
  function setFloor(f){
    activeFloor=f;
    Object.values(floorGroups).forEach(o=>{
      o.g.visible=false;
      o.pinObjs.forEach(x=>x.lab.style.display='none');
      o.roomLabs.forEach(x=>x.el.style.display='none');
    });
    floorGroups[f].g.visible=true;
    floorGroups[f].roomLabs.forEach(x=>x.el.style.display='');
    resetView();
    applyFilter();
  }
  function dolly(factor){
    stopAuto();
    const off=camera.position.clone().sub(controls.target);
    const len=THREE.MathUtils.clamp(off.length()*factor,controls.minDistance,controls.maxDistance);
    off.setLength(len);
    camera.position.copy(controls.target).add(off);
  }
  $('#sceneZoomIn')?.addEventListener('click',()=>dolly(1/1.25));
  $('#sceneZoomOut')?.addEventListener('click',()=>dolly(1.25));
  $('#sceneZoomReset')?.addEventListener('click',()=>{stopAuto();controls.reset();});
  $$('.sf-tab').forEach(b=>b.addEventListener('click',()=>{
    $$('.sf-tab').forEach(x=>x.classList.remove('on')); b.classList.add('on');
    setFloor(+b.dataset.f);
  }));
  $$('.sf-chip').forEach(b=>b.addEventListener('click',()=>{
    $$('.sf-chip').forEach(x=>x.classList.remove('on')); b.classList.add('on');
    activeCat=b.dataset.cat; applyFilter();
  }));

  /* ---------- 拾取（点击立牌） ---------- */
  const ray=new THREE.Raycaster(), ptr=new THREE.Vector2();
  let downX=0,downY=0;
  renderer.domElement.addEventListener('pointerdown',e=>{downX=e.clientX;downY=e.clientY;});
  renderer.domElement.addEventListener('pointerup',e=>{
    if(Math.hypot(e.clientX-downX,e.clientY-downY)>6) return;
    const hit=pick(e);
    if(hit) openPreview(hit.p,hit.cat);
  });
  function pick(e){
    const r=renderer.domElement.getBoundingClientRect();
    ptr.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);
    ray.setFromCamera(ptr,camera);
    const fg=floorGroups[activeFloor];
    const heads=fg.pinObjs.filter(o=>o.grp.visible).map(o=>o.head);
    const hits=ray.intersectObjects(heads,false);
    if(!hits.length) return null;
    return fg.pinObjs.find(o=>o.head===hits[0].object)||null;
  }
  let hovered=null;
  renderer.domElement.addEventListener('pointermove',e=>{
    if(e.buttons) return;
    const hit=pick(e);
    if(hit!==hovered){
      hovered=hit;
      renderer.domElement.style.cursor=hit?'pointer':'';
    }
  });

  /* ---------- 标签投影 ---------- */
  const tmpV=new THREE.Vector3();
  function projectLabels(){
    const w=vp.clientWidth,h=vp.clientHeight;
    const fg=floorGroups[activeFloor];
    const place=(el,anchor,dy)=>{
      tmpV.copy(anchor).project(camera);
      if(tmpV.z>1){el.style.visibility='hidden';return;}
      el.style.visibility='';
      el.style.transform='translate(-50%,'+dy+') translate('+((tmpV.x*0.5+0.5)*w).toFixed(1)+'px,'+((-tmpV.y*0.5+0.5)*h).toFixed(1)+'px)';
    };
    fg.pinObjs.forEach(o=>{
      if(o.grp.visible) place(o.lab,o.anchor,'-100%');
      const s=1+o.hover*0.18;
      o.head.scale.setScalar(10.5*s); o.ring.scale.setScalar(13*s);
      o.lab.classList.toggle('hot',o.hover>0.5);
    });
    fg.roomLabs.forEach(o=>place(o.el,o.anchor,'-50%'));
  }

  /* ---------- 渲染循环（离屏/隐藏时暂停） ---------- */
  let running=true, inView=true;
  const zoomLabel=$('#sceneZoomLabel');
  function tick(){
    requestAnimationFrame(tick);
    if(!running||!inView||document.hidden) return;
    controls.update();
    const fg=floorGroups[activeFloor];
    fg.pinObjs.forEach(o=>{
      const goal=(o===hovered)?1:0;
      o.hover+=(goal-o.hover)*0.18;
    });
    projectLabels();
    const z=Math.round(baseDist/camera.position.distanceTo(controls.target)*100);
    if(z!==lastZoom){lastZoom=z;if(zoomLabel)zoomLabel.textContent=z+'%';}
    renderer.render(scene,camera);
  }
  new IntersectionObserver(en=>{inView=en[0].isIntersecting;},{threshold:.02}).observe(vp);

  function resize(){
    const w=vp.clientWidth,h=vp.clientHeight;
    if(!w||!h) return;
    renderer.setSize(w,h,false);
    camera.aspect=w/h; camera.updateProjectionMatrix();
    labelsBox.classList.toggle('compact',w<640);
    if(!userTouched){
      baseDist=fitDistance();
      const off=camera.position.clone().sub(controls.target).setLength(baseDist);
      camera.position.copy(controls.target).add(off);
      controls.update(); controls.saveState();
      lastZoom=-1;
    }
  }
  new ResizeObserver(resize).observe(vp);
  resize();

  /* ---------- 公共绑定 ---------- */
  function bindCommon(){
    const modal=$('#sceneModal');
    if(modal) modal.addEventListener('keydown',e=>{
      if(e.key!=='Tab') return;
      const f=[...modal.querySelectorAll('button,a[href],input,[tabindex]:not([tabindex="-1"])')]
        .filter(el=>!el.disabled&&el.offsetParent!==null);
      if(!f.length) return;
      const first=f[0],last=f[f.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    });
    $('#smCancel')?.addEventListener('click',closePreview);
    $('.sm-mask')?.addEventListener('click',closePreview);
    document.addEventListener('keydown',e=>{if(e.key==='Escape')closePreview();});
    $('#sceneCoverBtn')?.addEventListener('click',()=>{
      $('#scene').scrollIntoView({behavior:'smooth',block:'start'});
      setTimeout(()=>vp.scrollIntoView({behavior:'smooth',block:'center'}),420);
    });
  }
  bindCommon();
  setFloor(1);
  tick();
  addEventListener('pagehide',()=>{running=false;renderer.dispose();},{once:true});
})();