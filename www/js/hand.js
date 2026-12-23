// Adapted from the supplied guitar.html. Model units are half inches.
import * as THREE from '../vendor/three.module.min.js';

export function handView(cv, grip, guideEnabled = true) {
const R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
const fingerLabels = new Map();
function groupsOf(c){const m={};c.g.forEach((g,i)=>{if(g)(m[g]=m[g]||[]).push(i)});return m}
R.setPixelRatio(Math.min(devicePixelRatio,2));R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.18;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(38,1,.1,300);
scene.add(new THREE.HemisphereLight(0xfff4e6,0x786060,.56));
const dl=new THREE.DirectionalLight(0xfff0dd,1.35);dl.position.set(-15,25,-14);dl.castShadow=true;dl.shadow.mapSize.set(1024,1024);
Object.assign(dl.shadow.camera,{left:-28,right:28,top:28,bottom:-28,near:1,far:80});dl.shadow.bias=-.0004;dl.shadow.normalBias=.03;
dl.target.position.set(-8,0,4);scene.add(dl,dl.target);
const rim=new THREE.DirectionalLight(0xffeddf,.62);rim.position.set(6,2,7);scene.add(rim);
const TG=new THREE.Vector3(-5.2,.42,1.95),V=(x,y,z)=>new THREE.Vector3(x,y,z),world=new THREE.Group();scene.add(world);
const L=51,Df=n=>L*(1-2**(-n/12)),SZ=(i,x)=>(i-2.5)*(1.4+.7*Math.abs(x)/L)*.4,hw=x=>1.7+.65*Math.abs(x)/36;
const MT=(c,r=.6,m=0,map)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,map});
function tex(base,grain,rx,ry,n=170,a=.2){const c=document.createElement("canvas");c.width=512;c.height=256;const x=c.getContext("2d");x.fillStyle=base;x.fillRect(0,0,512,256);
  for(let i=0;i<n;i++){x.strokeStyle=grain;x.globalAlpha=Math.random()*a;x.lineWidth=Math.random()*2.2+.3;const y=Math.random()*256,j=()=>y+(Math.random()-.5)*7;x.beginPath();x.moveTo(0,y);x.bezierCurveTo(170,j(),340,j(),512,j());x.stroke()}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
function mesh(g,m,x=0,y=0,z=0,p=world){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o}
function link(a,b,r0,r1,m,p=world){const d=b.clone().sub(a),len=d.length(),o=new THREE.Mesh(new THREE.CylinderGeometry(r1,r0,len,14),m);
  o.position.copy(a.clone().add(b).multiplyScalar(.5));o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());o.castShadow=true;p.add(o)}

// All dimensions in half inches. 12" radius, 25.5" scale, .010–.046 strings.
const crown=z=>Math.sqrt(24*24-z*z)-24;
const fretHeight=.086;
function profile(material,rows,point,start=0,end=36){
 const pos=[],uv=[],idx=[],N=80;
 for(let a=0;a<=N;a++){
  const d=start+(end-start)*a/N;
  for(let j=0;j<=rows;j++){
   const [y,z]=point(j/rows,d);
   pos.push(-d,y,z);uv.push(d/12,j/rows);
   const i=a*(rows+1)+j;
   if(a*j)idx.push(i-rows-2,i-1,i,i-rows-2,i,i-rows-1);
  }
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 geo.setIndex(idx);geo.computeVertexNormals();material.side=THREE.DoubleSide;
 mesh(geo,material);
}
const rosewood=MT(0xffffff,.55,0,tex('#472b20','#170906',1,1,670,.53));
const maple=MT(0xffffff,.46,0,tex('#bb7643','#6b351a',1,1,490,.38));
profile(rosewood,48,(t,d)=>{const z=(2*t-1)*hw(d);return [crown(z),z]});
for(const side of [-1,1])profile(rosewood,2,(t,d)=>[THREE.MathUtils.lerp(crown(hw(d)),-.39,t),side*hw(d)]);
profile(maple,52,(t,d)=>[-.39-(1.34+d*.008)*Math.sin(t*Math.PI),hw(d)*Math.cos(t*Math.PI)]);
const ivory=MT(0xf4ebd5,.4),silver=MT(0xe1dbce,.24,.55);
profile(ivory,36,(t,d)=>{const z=(2*t-1)*hw(0);return [crown(z)+.15,z]},-.31,0);
mesh(new THREE.BoxGeometry(.31,.48,3.4),ivory,.155,-.15,0);
for(let f=1;f<=20;f++){
 const d=Df(f),points=[];
 for(let j=0;j<=32;j++){
  const z=(j/16-1)*(hw(d)-.025);points.push(V(-d,crown(z)+.005,z));
 }
 mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),36,fretHeight-.005,12,false),silver);
 if([3,5,7,9,12,15,17,19].includes(f)){
  const x=-(d+Df(f-1))/2;
  for(const z of f===12?[-.8,.8]:[0]){
   mesh(new THREE.CylinderGeometry(.224,.224,.019,40),ivory,x,crown(z),z).rotation.x=z/24;
   mesh(new THREE.CircleGeometry(.069,20),ivory,x+z*.5,-.22,-hw(-x)-.005).rotation.y=Math.PI;
  }
 }
}
/* headstock + tuners */
const hs=new THREE.Group();hs.position.set(.2,-.3,0);hs.rotation.z=-.24;world.add(hs);
{const s=new THREE.Shape(),B=(...a)=>s.bezierCurveTo(...a);s.moveTo(0,-1.9);s.lineTo(3,-2.7);s.lineTo(10,-3);B(12.5,-3,13.5,-1.5,13.5,0);B(13.5,1.5,12.5,3,10,3);s.lineTo(3,2.7);s.lineTo(0,1.9);s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:.9,bevelEnabled:false});g.rotateX(-Math.PI/2);g.translate(0,-.9,0);mesh(g,MT(0x1e120c,.4),0,0,0,hs)}
hs.updateMatrixWorld(true);
const sr=[.046,.036,.026,.017,.013,.010],segments=[];
const wireMaterials=[];
const radius=[0,.53,.55,.51,.445];

const rest=(i,d)=>.15+(.22+.013*(5-i))*d/L;
for(let i=0;i<6;i++){
 const side=i<3?-1:1,k=i<3?i:5-i,lx=3+k*3,pz=side*1.84;
 mesh(new THREE.CylinderGeometry(.18,.18,.94,24),silver,lx,.11,pz,hs);
 mesh(new THREE.BoxGeometry(.54,.36,1.1),ivory,lx,-.45,side*3.12,hs);
 const post=hs.localToWorld(V(lx,.48,pz)),nut=V(0,crown(SZ(i,0))+rest(i,0)+sr[i],SZ(i,0));
 const mat=MT(i<3?0xd8ad6e:0xf3f4f6,.29,.44);
 link(post,nut,sr[i],sr[i],mat);
 wireMaterials.push(mat);
}
function wireShape(i,stops){
 const points=[[0,rest(i,0)]];
 let previous=0;
 for(const {f,d} of stops.sort((a,b)=>a.d-b.d)){
  for(let n=previous+1;n<f;n++)points.push([Df(n),Math.max(fretHeight,THREE.MathUtils.lerp(points.at(-1)[1],.038,(Df(n)-points.at(-1)[0])/(d-points.at(-1)[0])))]);
  points.push([d,.038],[Df(f),fretHeight]);previous=f;
 }
 points.push([36.3,rest(i,36.3)]);
 for(let j=1;j<points.length;j++){
  const o=mesh(new THREE.CylinderGeometry(sr[i],sr[i],1,12),wireMaterials[i],0,0,0,fg);
  segments.push({o,i,a:points[j-1],b:points[j]});
 }
}
let handMesh,followers=[],downPose,lift;
function applyPress(p){

 for(const {o,i,a,b} of segments){
  const at=([d,h])=>{
    const open=rest(i,d),drop=Math.max(0,open-h);
    const y=h+Math.min(drop,.67*(1-p));
    return V(-d,crown(SZ(i,d))+sr[i]+y,SZ(i,d));
  };
  const A=at(a),B=at(b),dir=B.clone().sub(A);
  o.position.copy(A).lerp(B,.5);o.scale.y=dir.length();o.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());
 }
 const attr=handMesh.geometry.attributes.position;
 for(let i=0;i<lift.length;i++)attr.array[i*3+1]=downPose[i*3+1]+lift[i]*(1-p);
 attr.needsUpdate=true;
 for(const [o,y,w] of followers)o.position.y=y+w*(1-p);
}
/* ---- hand ---- */
const SK=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.61});
const NAIL=MT(0xe49689,.34),CLOTH=MT(0x101926,.98);

function sprite(draw,size){const c=document.createElement("canvas");c.width=c.height=96;draw(c.getContext("2d"));
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false}));s.scale.set(size,size,1);s.renderOrder=5;return s}
let fg=new THREE.Group();world.add(fg);
// Sample a smooth union locally around each anatomical volume.
function skinSurface(cx){
 const folds=[];
 const step=.092,n=132,m=125,l=160,plane=n*m,N=plane*l;
 const ox=cx-6.1,oy=-5.6,oz=-3.2;
 const field=new Float32Array(N).fill(2),blush=new Float32Array(N);
 function volume(a,b,r,s,blend,red=0,scale=[1,1,1]){
  const [u,v,w]=scale,dx=(b.x-a.x)/u,dy=(b.y-a.y)/v,dz=(b.z-a.z)/w;
  const inv=1/(dx*dx+dy*dy+dz*dz||1),pad=Math.max(r,s)+blend+.22;
  const range=(x,y,o,k,h)=>[Math.max(0,Math.floor((Math.min(x,y)-o-pad*k)/step)),Math.min(h,Math.ceil((Math.max(x,y)-o+pad*k)/step))];
  const [x0,x1]=range(a.x,b.x,ox,u,n),[y0,y1]=range(a.y,b.y,oy,v,m),[z0,z1]=range(a.z,b.z,oz,w,l);
  for(let z=z0;z<z1;z++)for(let y=y0;y<y1;y++){
   const Y=(oy+y*step-a.y)/v,Z=(oz+z*step-a.z)/w;
   for(let x=x0,i=z*plane+y*n+x;x<x1;x++,i++){
    const X=(ox+x*step-a.x)/u,t=Math.max(0,Math.min(1,(X*dx+Y*dy+Z*dz)*inv));
    const dist=Math.sqrt((X-t*dx)**2+(Y-t*dy)**2+(Z-t*dz)**2)-r-t*(s-r);
    const h=Math.max(0,Math.min(1,.5+.5*(field[i]-dist)/blend));
    field[i]+=h*(dist-field[i]-blend*(1-h));blush[i]+=h*(red-blush[i]);
   }
  }
 }
 // Surface nets with one vertex per boundary cell.
 function finish(){
  const pos=[],colors=[],faces=[],ids=new Int32Array(N),stride=[1,n,plane];
  const offsets=[0,1,n,n+1,plane,plane+1,plane+n,plane+n+1];
  for(let z=0;z<l-1;z++)for(let y=0;y<m-1;y++)for(let x=0,i=z*plane+y*n;x<n-1;x++,i++){
   const sign=field[i]<0;
   if((field[i+1]<0)===sign&&(field[i+n]<0)===sign&&(field[i+n+1]<0)===sign&&(field[i+plane]<0)===sign&&(field[i+plane+1]<0)===sign&&(field[i+plane+n]<0)===sign&&(field[i+plane+n+1]<0)===sign)continue;
   let X=0,Y=0,Z=0,count=0;
   for(let j=0;j<8;j++)for(let d=0;d<3;d++){
    if(j&(1<<d))continue;
    const a=field[i+offsets[j]],b=field[i+offsets[j]+stride[d]];
    if((a<0)===(b<0))continue;
    const t=a/(a-b);count++;X+=(j&1)+(d===0?t:0);Y+=((j>>1)&1)+(d===1?t:0);Z+=(j>>2)+(d===2?t:0);
   }
   const id=ids[i]=pos.length/3;
   pos.push(ox+(x+X/count)*step,oy+(y+Y/count)*step,oz+(z+Z/count)*step);
   const q=blush[i];colors.push(.62+.045*q,.302-.091*q,.185-.05*q);
   for(let d=0;d<3;d++){
    if((field[i+stride[d]]<0)===sign)continue;
    const a=stride[(d+1)%3],b=stride[(d+2)%3],A=ids[i-a],B=ids[i-b],C=ids[i-a-b];
    if(sign)faces.push(id,A,C,id,C,B);else faces.push(id,B,C,id,C,A);
   }
  }
  // Thin paired creases on the outer side of each bent joint.
  const offset=V(0,0,0);
  for(const [joint,tangent,out,radius] of folds)for(let i=0;i<pos.length;i+=3){
   offset.fromArray(pos,i).sub(joint);
   if(offset.lengthSq()>radius*radius*1.6)continue;
   const weight=Math.max(0,offset.dot(out)/radius-.42);
   const dist=Math.abs(offset.dot(tangent)+.12*offset.x*offset.x)-.088;
   const line=weight*Math.exp(-dist*dist/.0022);
   pos[i+1]-=.039*line*out.y;pos[i+2]-=.039*line*out.z;
   colors[i]-=.16*line;colors[i+1]-=.11*line;colors[i+2]-=.075*line;
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(faces);geo.computeVertexNormals();mesh(geo,SK,0,0,0,fg);
 }
 return {volume,finish,folds}
}
function buildFingers(){
 world.remove(fg);fg.traverse(o=>{if(o.isMesh)o.geometry.dispose();if(o.isSprite){o.material.map.dispose();o.material.dispose()}});
 fg=new THREE.Group();world.add(fg);
 const c={f:grip.frets,g:grip.fingers},gm=groupsOf(c),tips=[],centers=[];
 segments.length=0;followers=[];const stops=Array.from({length:6},()=>[]);
 const spread=[0,2.11,.71,-.69,-1.98];
 for(const [key,rows] of Object.entries(gm)){
  const k=+key,f=c.f[rows[0]],same=Object.keys(gm).filter(j=>c.f[gm[j][0]]===f);
  const gap=Math.min(.94,(Df(f)-Df(f-1)-.78)/Math.max(1,same.length-1));
  const x=-Df(f)+.48+(same.length-1-same.indexOf(key))*gap;
  const z=SZ(rows[0],x);
  tips[k]=V(x,crown(z)+.038+2*sr[rows[0]]+radius[k]*.83,z);
  for(let i=rows[0];i<=rows.at(-1);i++)stops[i].push({d:-x,f});
  centers.push(x-spread[k]);
 }

 const cx=centers.reduce((a,b)=>a+b)/centers.length;
 TG.x=cx-.31;
 const {volume:add,finish,folds}=skinSurface(cx),P=(x,y,z)=>V(cx+x,y,z);
 const wrist=P(-.45,-2.85,6.15),arm=P(-1.62,-4.05,7.48);
 add(wrist,arm,1.47,1.61,.36,0,[1.2,.84,.9]);
 add(P(-.3,-2,5.74),P(0,1.19,4.36),1.05,1.22,.62,0,[2.13,1.14,.94]);
 add(P(1.13,-1.52,4.99),P(1.86,.37,4.04),1.04,.8,.52,.2);
 add(P(-1.67,-.92,5.4),P(-2,1.04,4.58),.78,.77,.43,.15);
 const sleeveEnd=P(-12,-14,19);
 link(arm.clone().lerp(wrist,.28),sleeveEnd,1.96,2.54,CLOTH,fg);
 const cuff=mesh(new THREE.CylinderGeometry(2.02,2.02,1,64),CLOTH,arm.x,arm.y,arm.z,fg);
 cuff.quaternion.setFromUnitVectors(V(0,1,0),sleeveEnd.clone().sub(arm).normalize());
 // Opposing thumb wraps under the neck.
 const thumb=P(.68,-2.28+.008*cx,-.32),kn=P(2.18,-2.35,1.28),base=P(2.06,-1.44,3.65);
 add(P(1.05,-1.68,5.16),base,1.1,.84,.65);
 add(base,kn,.8,.63,.36,.12);add(kn,thumb,.63,.6,.2,.45);
 for(let k=1;k<=4;k++){
  const r=radius[k],bar=gm[k]?.length>1;
  const M=P(spread[k],k===4?1.39:1.82,3.97+(k-2)*.13);
  const T=tips[k]||P(spread[k]*1.18,k===4?1.4:1.62,k===4?1.32:.45);
  if(!tips[k]&&k===4&&tips[3])T.x=Math.min(T.x,tips[3].x-1.14);
  const D=T.clone().add(bar?V(0,.016,Math.min(1.38,(SZ(gm[k].at(-1),T.x)-T.z)*.78)):V((M.x-T.x)*.13,1.24*r/.53,.29));
  const K=bar?V(T.x,.546,Math.max(1.53,D.z+.43)):M.clone().lerp(D,.6);
  if(!bar){K.y=[0,3.35,3.73,3.49,2.99][k]-.22*Math.abs(M.x-T.x)+(!tips[k] ? .33 : 0);K.z=D.z+.9+(M.z-D.z)*.12}
  add(P(spread[k]*.83,.1,4.95),M,.82,r*1.24,.42,.17);
  // Shallow extensor ridges converge at the wrist.
  add(P(spread[k]*.5,-1.57,6.15),M.clone().add(V(0,-.15,.42)),.095,.19,.27,.09);
  const mid=M.clone().lerp(K,.56);
  add(M,mid,r*1.17,r,.24,.12);add(mid,K,r,r*1.02,.09,.45);
  add(K,D,r*.99,r*.84,.14,.34);add(D,T,r*.84,r*.86,.095,.78);
  const axis=T.clone().sub(D).normalize(),side=V(1,0,0).cross(axis).normalize(),width=axis.clone().cross(side);
  if(!bar){
   folds.push([D,axis,side,r*.84]);
   const tangent=D.clone().sub(M).normalize();
   folds.push([K,tangent,V(1,0,0).cross(tangent).normalize(),r]);
  }
  const center=D.clone().lerp(T,.78).addScaledVector(side,r*.735);
  const nail=mesh(new THREE.SphereGeometry(1,32,20),NAIL,center.x,center.y,center.z,fg);
  nail.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(width,axis,side));nail.scale.set(.62*r,.83*r,.178*r);
  if(tips[k]){
   const lb=sprite(x=>{x.fillStyle="#fffaf0";x.beginPath();x.arc(48,48,43,0,7);x.fill();x.fillStyle="#302820";x.font="600 60px sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText(k,48,51)},.59);
   lb.position.copy(D).lerp(K,.53).addScaledVector(side,.5);fg.add(lb);fingerLabels.set(k,lb)
  }
 }
 finish();
 handMesh=fg.children.at(-1);
 const attr=handMesh.geometry.attributes.position;
 downPose=attr.array.slice();lift=new Float32Array(attr.count);
 // Raise distal joints most, fading to zero at the knuckles and behind the neck.
 const travel=(x,y,z)=>{
  let proximity=0;
  tips.forEach((t,k)=>{
   const end=SZ(gm[k].at(-1),t.x);
   const distance=Math.hypot(x-t.x,z-THREE.MathUtils.clamp(z,t.z,end));
   proximity=Math.max(proximity,1-THREE.MathUtils.smoothstep(distance,.66,1.62));
  });
  return proximity*.67*THREE.MathUtils.smoothstep(y,-.65,-.03)*(1-THREE.MathUtils.smoothstep(y,1.28,3.65))*(1-THREE.MathUtils.smoothstep(z,1.67,3.8));
 };
 for(let j=0;j<attr.count;j++)lift[j]=travel(attr.getX(j),attr.getY(j),attr.getZ(j));
 for(const o of fg.children)if(o.material===NAIL||o.isSprite)followers.push([o,o.position.y,travel(o.position.x,o.position.y,o.position.z)]);
 stops.forEach((list,i)=>wireShape(i,list));applyPress(1);
}
let th=-2.63,ph=.91,base=26,zoom=.74;
function place(){const rad=base*zoom;cam.position.set(TG.x+rad*Math.sin(ph)*Math.sin(th),TG.y+rad*Math.cos(ph),TG.z+rad*Math.sin(ph)*Math.cos(th));cam.lookAt(TG)}
buildFingers();
// Keep the original metal finish available when the player hides the guide.
const metal = wireMaterials.map(m=>m.color.clone());
let activeString = 0, flashTimer;
const marks = [];
grip.frets.forEach((f,i)=>{
  if(f>0)return;
  const badge=sprite(ctx=>{
    ctx.fillStyle='#101824';
    ctx.beginPath();ctx.arc(48,48,46,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='white';ctx.font='bold 70px sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(f==null?'X':'O',48,51);
  },.54);
  badge.position.set(.48,.24,SZ(i,0));
  world.add(badge);
  marks.push({badge,i});
});
function paintStrings(){
  const tint=i=>grip.frets[i]==null?0xff3451:0x22baff;
  wireMaterials.forEach((m,i)=>{
    if(guideEnabled)m.color.set(tint(i));
    else m.color.copy(metal[i]);
    m.emissive.set(6-i===activeString ? 0xff8800 : guideEnabled ? tint(i) : 0);
    m.emissiveIntensity=6-i===activeString ? 2 : .85;
  });
  for(const {o,i} of segments){
    const width=guideEnabled ? Math.max(1.35,.052/sr[i]) : 1;
    o.scale.x=o.scale.z=width;
  }
  for(const {badge,i} of marks)badge.material.color.set(guideEnabled?tint(i):0xffffff);
}
paintStrings();
function draw(){
  place();
  R.render(scene,cam);
}
function size(){
  const w=cv.clientWidth,h=cv.clientHeight;
  if(!w||!h)return;
  R.setSize(w,h,false);
  cam.aspect=w/h;
  base=Math.max(24,25/cam.aspect);
  cam.updateProjectionMatrix();
  draw();
}
const observer=new ResizeObserver(size);
observer.observe(cv);
size();
let drag,frame;
cv.onpointerdown=e=>{
  drag=[e.clientX,e.clientY,th,ph];
  cv.setPointerCapture(e.pointerId);
};
cv.onlostpointercapture=()=>{drag=null;};
cv.onpointermove=e=>{
  if(!drag)return;
  th=drag[2]-(e.clientX-drag[0])*.009;
  ph=THREE.MathUtils.clamp(drag[3]-(e.clientY-drag[1])*.009,.02,3.12);
  draw();
};
return {
  setView(angle){
    [ph,th,zoom]=angle===0?[.02,0,.84]:angle===2?[1.38,-2.94,.74]:[.91,-2.63,.74];
    draw();
  },
  zoomBy(factor){zoom=THREE.MathUtils.clamp(zoom/factor,.39,1.25);draw();},
  setGuide(enabled){guideEnabled=enabled;paintStrings();draw();},
  highlight(s){
    activeString=s;
    clearTimeout(flashTimer);
    flashTimer=setTimeout(()=>{activeString=0;paintStrings();draw();},450);
    paintStrings();
    fingerLabels.forEach((label,k)=>label.material.color.set(grip.fingers[6-s]===k?0xff9922:0xffffff));
    draw();
  },
  press(p){
    cancelAnimationFrame(frame);
    applyPress(p);
    draw();
  },
  replay(update){
    cancelAnimationFrame(frame);
    const start=performance.now();
    function step(){
      const t=Math.min(1,(performance.now()-start)/880),a=Math.min(1,t*1.6);
      const p=.82*(a*a*(3-2*a))+.18*Math.max(0,(t-.625)/.375);
      applyPress(p);
      update(Math.round(100*p));
      draw();
      if(t<1)frame=requestAnimationFrame(step);
    }
    step();
  },
  dispose(){
    clearTimeout(flashTimer);
    cancelAnimationFrame(frame);
    observer.disconnect();
    const materials=new Set();
    scene.traverse(o=>{
      if(o.isMesh)o.geometry.dispose();
      if(o.material)materials.add(o.material);
    });
    materials.forEach(m=>{m.map?.dispose();m.dispose();});
    dl.shadow.dispose();
    R.dispose();
  }
};
}
