import * as THREE from './three.module.min.js';

const models=new Map();
const files={azure:'azure-knight.glb',amethyst:'amethyst-knight.glb',arena:'arena-citadel.glb'};
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');

// Read the uncompressed glTF 2.0 meshes produced by scripts/build-models.mjs.
function parseModel(buffer) {
  const view=new DataView(buffer);
  if(view.getUint32(0,true)!==0x46546c67 || view.getUint32(4,true)!==2)throw new Error('Invalid GLB');
  const jsonLength=view.getUint32(12,true);
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonLength)));
  const binary=20+jsonLength+8;
  const materials=doc.materials.map(m=>{
    const p=m.pbrMetallicRoughness, c=p.baseColorFactor;
    const material=new THREE.MeshStandardMaterial({
      color:new THREE.Color().fromArray(c),metalness:p.metallicFactor*.62,
      roughness:p.roughnessFactor,
      emissive:new THREE.Color().fromArray(m.emissiveFactor||[0,0,0])
    });
    // Object-space pixels give the armor and stone a subtle block texture.
    material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>',
        '#include <common>\nvarying vec3 vBlockPosition;').replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvBlockPosition=position;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
        '#include <common>\nvarying vec3 vBlockPosition;').replace('#include <color_fragment>',
        '#include <color_fragment>\nvec3 cell=floor(vBlockPosition*24.0); float grain=fract(sin(dot(cell,vec3(12.9898,78.233,37.719)))*43758.5453); diffuseColor.rgb *= 0.94+0.12*grain;');
    };
    return material;
  });
  function attribute(index) {
    const a=doc.accessors[index], b=doc.bufferViews[a.bufferView];
    if(a.componentType!==5126 || a.type!=='VEC3')throw new Error('Unsupported accessor');
    return new THREE.BufferAttribute(new Float32Array(buffer,binary+(b.byteOffset||0)+(a.byteOffset||0),a.count*3),3);
  }
  const root=new THREE.Group();
  for(const node of doc.nodes) {
    const group=new THREE.Group();group.name=node.name;
    for(const p of doc.meshes[node.mesh].primitives) {
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',attribute(p.attributes.POSITION));
      geometry.setAttribute('normal',attribute(p.attributes.NORMAL));
      geometry.computeBoundingSphere();
      const mesh=new THREE.Mesh(geometry,materials[p.material]);
      mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
    }
    root.add(group);
  }
  return root;
}
function loadModel(key) {
  if(!models.has(key)) {
    const promise=fetch(files[key]).then(r=>{
      if(!r.ok)throw new Error('Model unavailable');
      return r.arrayBuffer();
    }).then(parseModel).catch(e=>{models.delete(key);throw e;});
    models.set(key,promise);
  }
  return models.get(key);
}
export function preloadHero() { return Promise.allSettled([loadModel('azure'),loadModel('amethyst')]); }

function shadowTexture() {
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(64,64,6,64,64,62);
  g.addColorStop(0,'rgba(0,0,0,.5)');g.addColorStop(.5,'rgba(0,0,0,.22)');g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const texture=new THREE.CanvasTexture(canvas);return texture;
}

export function mountScene(host,key,{interactive=false,mirror=false}={}) {
  let renderer,disposed=false,frame=0,visible=true,ready=false,drag=null,angle=0,pitch=0,zoom=1,last=0;
  let observer,visibility,shadow;
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');canvas.className='model-canvas';
  try {
    renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  } catch {
    host.classList.add('scene-unavailable');
    return {dispose(){},control(){}};
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
  renderer.setClearColor(0x000000,0);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;
  renderer.shadowMap.enabled=interactive;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-2,2,2,-2,.1,100);
  camera.position.set(...(key==='arena'?[8,5.3,10]:[2.5,1.7,8]));camera.lookAt(0,0,0);camera.updateMatrixWorld();
  scene.add(new THREE.HemisphereLight(0xd5eeff,0x75644c,2.1));
  const sun=new THREE.DirectionalLight(0xffe1a3,3.1);sun.position.set(-4,7,5);sun.castShadow=interactive;
  if(interactive) {
    sun.shadow.mapSize.set(512,512);
    Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.5,far:35});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.001;
  }
  scene.add(sun);
  const rim=new THREE.DirectionalLight(0x85caff,2.3);rim.position.set(4,3,-4);scene.add(rim);
  const front=new THREE.DirectionalLight(0xffffff,.7);front.position.set(0,2,6);scene.add(front);
  const pivot=new THREE.Group();scene.add(pivot);
  pivot.rotation.y=key==='amethyst'?.2:-.15;
  if(mirror)pivot.scale.x=-1;
  host.append(canvas);
  let baseHeight=4;
  function size() {
    const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight),aspect=w/h;
    renderer.setSize(w,h,false);
    camera.left=-baseHeight*aspect/2;camera.right=baseHeight*aspect/2;
    camera.top=baseHeight/2;camera.bottom=-baseHeight/2;camera.zoom=zoom;camera.updateProjectionMatrix();
    if(ready)renderer.render(scene,camera);
  }
  function fit() {
    pivot.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(pivot),center=bounds.getCenter(new THREE.Vector3());
    let maxX=0,maxY=0;
    for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
      const p=new THREE.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse);
      maxX=Math.max(maxX,Math.abs(p.x));maxY=Math.max(maxY,Math.abs(p.y));
    }
    const aspect=Math.max(1,host.clientWidth)/Math.max(1,host.clientHeight);
    baseHeight=2*Math.max(maxY,maxX/aspect)*(interactive?1.2:1.08);
    return {bounds,center};
  }
  function tick(time) {
    frame=0;
    if(disposed||!ready||!visible||document.hidden)return;
    if(!reduced.matches && time-last>=(interactive?22:32)) {
      if(interactive && !drag && key==='arena')pivot.rotation.y=angle+Math.sin(time*.00022)*.23;
      else if(!interactive)pivot.rotation.y=(key==='amethyst'?.2:-.15)+Math.sin(time*.0011)*.055;
      last=time;renderer.render(scene,camera);
    } else if(reduced.matches) {renderer.render(scene,camera);return;}
    frame=requestAnimationFrame(tick);
  }
  function start(){if(!frame&&!disposed&&ready&&visible&&!document.hidden)frame=requestAnimationFrame(tick);}
  function stop(){if(frame)cancelAnimationFrame(frame);frame=0;}
  function control(action) {
    if(action==='reset'){angle=0;pivot.rotation.set(0,key==='amethyst'?.2:-.15,0);zoom=1;}
    if(action==='in')zoom=Math.min(2,zoom+.2);
    if(action==='out')zoom=Math.max(.65,zoom-.2);
    if(action==='left'||action==='right'){angle+=(action==='left'?-.22:.22);pivot.rotation.y=angle;}
    size();start();
  }
  const down=e=>{drag={x:e.clientX,y:e.clientY};host.setPointerCapture(e.pointerId);host.classList.add('dragging');};
  const move=e=>{
    if(!drag)return;
    angle+=(e.clientX-drag.x)*.012;pitch=Math.max(-.45,Math.min(.45,pitch+(e.clientY-drag.y)*.006));
    pivot.rotation.y=angle;pivot.rotation.x=pitch;drag={x:e.clientX,y:e.clientY};size();start();
  };
  const up=()=>{drag=null;host.classList.remove('dragging');};
  const keydown=e=>{
    const actions={ArrowLeft:'left',ArrowRight:'right','+':'in','=':'in','-':'out','0':'reset'};
    if(actions[e.key]){e.preventDefault();control(actions[e.key]);}
  };
  if(interactive) {
    host.addEventListener('pointerdown',down);host.addEventListener('pointermove',move);
    host.addEventListener('pointerup',up);host.addEventListener('pointercancel',up);host.addEventListener('keydown',keydown);
  }
  observer=new ResizeObserver(()=>{size();});observer.observe(host);
  visibility=new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;if(visible)start();else stop();
  },{rootMargin:'100px'});visibility.observe(host);
  const onVisibility=()=>{if(document.hidden)stop();else start();};
  document.addEventListener('visibilitychange',onVisibility);
  const promise=loadModel(key).then(model=>{
    if(disposed)return;
    const clone=model.clone(true),box=new THREE.Box3().setFromObject(clone),center=box.getCenter(new THREE.Vector3());
    clone.position.sub(center);pivot.add(clone);
    const fitted=fit();
    if(interactive) {
      const texture=shadowTexture();
      shadow=new THREE.Mesh(new THREE.PlaneGeometry(key==='arena'?21:5,key==='arena'?21:4),
        new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,opacity:.8}));
      shadow.rotation.x=-Math.PI/2;shadow.position.y=fitted.bounds.min.y-.08;scene.add(shadow);
    }
    ready=true;size();host.classList.add('scene-ready');start();
  }).catch(()=>{if(!disposed)host.classList.add('scene-unavailable');});
  return {
    promise,control,
    dispose(){
      disposed=true;stop();observer.disconnect();visibility.disconnect();
      document.removeEventListener('visibilitychange',onVisibility);
      if(interactive){
        host.removeEventListener('pointerdown',down);host.removeEventListener('pointermove',move);
        host.removeEventListener('pointerup',up);host.removeEventListener('pointercancel',up);host.removeEventListener('keydown',keydown);
      }
      if(shadow){shadow.geometry.dispose();shadow.material.map.dispose();shadow.material.dispose();}
      renderer.dispose();renderer.forceContextLoss();canvas.remove();host.classList.remove('scene-ready','dragging');
    }
  };
}
