// @ts-nocheck
// The 3D seal: glass block, token, lattice floor. get() returns 0..1 through the story:
// 0 sealed, .15-.44 attack, .5-.72 the waiting clock, 1 opened.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),sm=x=>x*x*(3-2*x),seg=(q,a,b)=>sm(cl((q-a)/(b-a))),mix=(a,b,k)=>a+(b-a)*k;
export function mountScene(stage,get,story=false,head=false,onSlow=()=>{}){
const snap=location.search.includes('hq');
const still=matchMedia('(prefers-reduced-motion: reduce)');
const R=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.05;R.domElement.setAttribute('aria-hidden','true');stage.prepend(R.domElement);
const BG=0x050505,S=new T.Scene();S.background=new T.Color(BG);S.fog=new T.Fog(BG,10,23);const C=new T.PerspectiveCamera(34,1,.1,60);
const E=new T.Scene();E.background=new T.Color(0x020202);const pan=(x,y,z,w,h,c)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(...c),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);E.add(m)};
pan(0,8,-5,12,1.6,[9,9,9]);pan(-9,3,1,1,9,[7,7,7.4]);pan(9,4,2,.8,8,[6,6,6]);pan(3,6,8,5,.7,[5,5,5]);pan(0,-6,0,9,9,[.8,.55,.05]);
S.environment=new T.PMREMGenerator(R).fromScene(E,.015).texture;
const YEL=0xffb800,core=new T.PointLight(YEL,95,15,1.7);core.position.set(0,1.6,0);S.add(core);const rim=new T.DirectionalLight(0xffffff,1.1);rim.position.set(-5,7,-6);S.add(rim);
// lattice floor
const N=43,G=.66,n2=N*N,floor=new T.InstancedMesh(new RoundedBoxGeometry(.6,5,.6,1,.05),new T.MeshStandardMaterial({color:0x17171a,metalness:.82,roughness:.33,envMapIntensity:.55}),n2);floor.instanceMatrix.setUsage(T.DynamicDrawUsage);floor.frustumCulled=false;S.add(floor);
const cells=[];for(let i=0;i<n2;i++){const x=(i%N-(N-1)/2)*G,z=((i/N|0)-(N-1)/2)*G,d=Math.hypot(x,z),h=Math.sin(i*127.1+(i/N|0)*311.7)*43758.5;cells.push([x,z,d,h-Math.floor(h)])}
// near blocks first, so hidden ones behind them are skipped by the depth test
cells.sort((a,b)=>(b[1]+b[0]*.3)-(a[1]+a[0]*.3));
// glass block: eight pieces
const glass=new T.MeshPhysicalMaterial({color:0xffffff,transmission:1,thickness:1.1,ior:1.42,roughness:.035,metalness:0,envMapIntensity:1.35,attenuationColor:new T.Color(0xffe7a0),attenuationDistance:5});
const block=new T.Group();S.add(block);const pg=new RoundedBoxGeometry(1.26,1.26,1.26,4,.1),pcs=[];for(const x of[-1,1])for(const y of[-1,1])for(const z of[-1,1]){const m=new T.Mesh(pg,glass);m.userData.d=new T.Vector3(x,y,z);block.add(m);pcs.push(m)}
// token
const coin=new T.Group();S.add(coin);const gold=new T.MeshPhysicalMaterial({color:0xffc21a,metalness:1,roughness:.2,emissive:0xff9d00,emissiveIntensity:.42,envMapIntensity:1.5,clearcoat:1});
const prof=[[0,-.1],[.68,-.1],[.7,-.16],[.86,-.16],[.9,-.12],[.9,.12],[.86,.16],[.7,.16],[.68,.1],[0,.1]].map(a=>new T.Vector2(...a)),body=new T.Mesh(new T.LatheGeometry(prof,96),gold);body.rotation.x=Math.PI/2;coin.add(body);
const pts=[];for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){const x=a*.165+b*.0825,y=b*.143;if(Math.hypot(x,y)<.54)pts.push([x,y])}
const dots=new T.InstancedMesh(new T.SphereGeometry(.05,14,10),new T.MeshBasicMaterial({color:new T.Color(2.2,1.75,.7)}),pts.length*2);pts.forEach(([x,y],i)=>{dots.setMatrixAt(i*2,new T.Matrix4().makeTranslation(x,y,.1));dots.setMatrixAt(i*2+1,new T.Matrix4().makeTranslation(x,y,-.1))});coin.add(dots);
// 48 hour ring
const off=new T.Color(0x34343a),on=new T.Color(1.5,.92,.05),ring=new T.InstancedMesh(new RoundedBoxGeometry(.2,.3,.95,2,.06),new T.MeshBasicMaterial({color:0xffffff}),48);ring.frustumCulled=false;for(let i=0;i<48;i++)ring.setColorAt(i,off);S.add(ring);
// stolen keys
const steel=new T.MeshStandardMaterial({color:0xd8d8de,metalness:1,roughness:.2,envMapIntensity:1.6}),keys=[],kg=[[new T.TorusGeometry(.28,.075,14,36),[-.95,0,0],0],[new T.CylinderGeometry(.06,.06,1.3,16),[-.05,0,0],Math.PI/2],[new T.BoxGeometry(.11,.28,.08),[.52,-.15,0],0],[new T.BoxGeometry(.11,.2,.08),[.32,-.11,0],0]];
for(let i=0;i<15;i++){const g=new T.Group();for(const [geo,pos,rz] of kg){const m=new T.Mesh(geo,steel);m.position.set(...pos);m.rotation.z=rz;g.add(m)}const a=i*2.4,y=.12+.62*((i*.618)%1);g.userData={d:new T.Vector3(Math.cos(a)*Math.sqrt(1-y*y),y,Math.sin(a)*Math.sqrt(1-y*y)),t:.15+.17*(i/15)};S.add(g);keys.push(g)}
const shield=new T.Mesh(new T.IcosahedronGeometry(2.35,3),new T.MeshBasicMaterial({color:new T.Color(2,1.4,.2),wireframe:true,transparent:true,opacity:0,depthWrite:false}));S.add(shield);
// sparks
const dn=260,dp=new Float32Array(dn*3);for(let i=0;i<dn;i++){dp[i*3]=(Math.random()-.5)*17;dp[i*3+1]=Math.random()*7;dp[i*3+2]=(Math.random()-.5)*15}const dg=new T.BufferGeometry();dg.setAttribute('position',new T.BufferAttribute(dp,3));const dust=new T.Points(dg,new T.PointsMaterial({color:0xffd98a,size:.028,transparent:true,opacity:.6,depthWrite:false}));S.add(dust);
const rt=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:2}),comp=new EffectComposer(R,rt),bloom=new UnrealBloomPass(new T.Vector2(4,4),.42,.75,.86);comp.addPass(new RenderPass(S,C));comp.addPass(bloom);comp.addPass(new OutputPass());
// quality levels: 0 full, 1 lighter. If 1 is still slow, onSlow() swaps in the pre-rendered frames.
let W=1,H=1,tier=0;
function size(){W=stage.clientWidth;H=stage.clientHeight;const d=Math.min(devicePixelRatio,[1.5,1][tier]);R.transmissionResolutionScale=[.6,.35][tier];R.setPixelRatio(d);comp.setPixelRatio(d);R.setSize(W,H,false);comp.setSize(W,H);C.aspect=W/H}
const ro=new ResizeObserver(size);ro.observe(stage);size();
//        q   camera          look        shift x,y (wide)
const cam=[[0,[0,3.9,13.2],[0,4.15,0],0,0],[.09,[.5,3.7,12.8],[0,4,0],0,0],[.2,[5.6,2.5,8.6],[0,1.9,0],.21,0],[.38,[7.6,3.2,6.2],[0,1.7,0],.21,0],[.49,[1.2,16.2,5.6],[0,.6,0],.2,.02],[.7,[-1.2,15.8,6.2],[0,.6,0],.2,.02],[.82,[-4.4,3,10],[0,2,0],.2,0],[1,[-2.2,3.2,11.8],[0,2.2,0],.2,0]];
const side=[[0,[3.6,3,9.4],[0,1.75,0],0,0],[.4,[5,3.2,8.6],[0,1.75,0],0,0],[.5,[1.2,15,5.6],[0,.6,0],0,0],[.72,[-1.2,15,5.6],[0,.6,0],0,0],[1,[-2.2,3.4,9.8],[0,1.9,0],0,0]];
const v=new T.Vector3(),M=new T.Matrix4(),Q=new T.Quaternion(),U=new T.Vector3(1,1,1),X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),V=new T.Vector3();
let mx=0,my=0,ax=0,ay=0,p=get(),s=p,t0=null;const pm=e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5};addEventListener('pointermove',pm,{passive:true});
function draw(ms){t0??=ms;p=get();const q0=p;const quiet=still.matches||snap,t=snap?2+q0*16:quiet?2:(ms-t0)/1000;s=quiet?p:s+(p-s)*.09;ax+=(mx-ax)*.05;ay+=(my-ay)*.05;const q=s,wide=story&&W>860,intro=quiet?1:1-(1-cl(t/2.4))**4;
 let i=0;const cs=story?cam:side;while(i<cs.length-2&&q>cs[i+1][0])i++;const a=cs[i],b=cs[i+1],k=sm(cl((q-a[0])/(b[0]-a[0]))),far=!story?Math.max(1.12,1.18/C.aspect):wide?Math.max(1,1.5/C.aspect):mix(1.3,1.55,seg(q,.1,.17));
 v.set(...a[1]).lerp(V.set(...b[1]),k);const L=[0,1,2].map(j=>mix(a[2][j],b[2][j],k));v.x+=quiet?0:ax*1.6;v.y-=quiet?0:ay*.8;C.position.set(L[0]+(v.x-L[0])*far,L[1]+(v.y-L[1])*far+(1-intro)*3,L[2]+(v.z-L[2])*far+(1-intro)*5);C.lookAt(...L);const dist=C.position.distanceTo(block.position);S.fog.near=dist-1;S.fog.far=dist+12;
 const hw=head&&W>860,sx=hw?.23:wide?mix(a[3],b[3],k):0,sy=head?(hw?-.04:-.2):!story?0:wide?mix(a[4],b[4],k):mix(.04,-.17,seg(q,.1,.17));C.setViewOffset(W,H,-sx*W,-sy*H,W,H);
 const hit=q>.15&&q<.44?(q-.2)*22:-9,open=seg(q,.78,.92),wait=cl((q-.48)/.22),rs=seg(q,.42,.5)*(1-seg(q,.72,.79));
 for(let c=0;c<n2;c++){const [x,z,d,r]=cells[c],away=cl((d-2.1)/4),wave=Math.sin(d*1.15-t*1.1)*.17+Math.sin(x*.7+t*.5)*Math.cos(z*.6-t*.4)*.2,e=d-hit,rip=hit>0?Math.exp(-e*e*1.4)*.85*(1-hit/8):0,o2=d-open*12,burst=open>0&&open<1?Math.exp(-o2*o2*.8)*.9:0;
  let y=away*(wave+r*(.5+d*.075))-(1-away)*.12;y=mix(y,-.35+r*.12,rs*cl((6.4-d)/1.6));y+=rip+burst;y=mix(-3.2-d*.25,y,cl(intro*1.9-d*.07));M.makeTranslation(x,y-2.5,z);floor.setMatrixAt(c,M)}floor.instanceMatrix.needsUpdate=true;
 const bob=Math.sin(t*.9)*.08,by=1.75+bob;block.position.y=by+(1-intro)*2.5;block.rotation.set(.12*Math.sin(t*.4),.62+t*.13+q*2.4,0);for(const m of pcs)m.position.copy(m.userData.d).multiplyScalar(.64+open*1.15+.012*Math.sin(t*1.3+m.userData.d.x)),m.rotation.set(open*m.userData.d.y*.7,open*m.userData.d.x*.9,0);
 coin.position.y=block.position.y+open*.35;coin.rotation.set(rs*-1.35,Math.sin(t*.55)*.55+Math.atan2(C.position.x,C.position.z)*(1-rs),0);coin.scale.setScalar(1+open*.55);core.position.y=coin.position.y;core.intensity=(82+13*Math.sin(t*1.7))*intro*(1-open*.35)*(1-rs*.62);gold.emissiveIntensity=.42+open*.12;
 ring.visible=rs>.01;if(ring.visible){for(let j=0;j<48;j++){const an=j/48*Math.PI*2,l=j/48<wait;Q.setFromAxisAngle(Y,-an);V.set(Math.sin(an)*4.15,-.6+rs*(l?1.15:.75),-Math.cos(an)*4.15);U.set(1,1,l?1.2:.8).multiplyScalar(rs);M.compose(V,Q,U);ring.setMatrixAt(j,M);ring.setColorAt(j,l?on:off)}ring.instanceMatrix.needsUpdate=true;ring.instanceColor.needsUpdate=true}
 let flash=0;for(const g of keys){const {d,t:tt}=g.userData,z=(q-tt)/.055,fall=cl((q-tt-.055)/.12);g.visible=z>-.2&&fall<1&&q<.46;if(!g.visible)continue;const inn=cl(z)**2,rad=mix(11,3.05,inn)+fall*1.8;g.position.set(d.x*rad,1.75+d.y*rad*.8+fall*.7-fall*fall*7,d.z*rad);Q.setFromUnitVectors(X,V.copy(d).negate());g.quaternion.copy(Q);g.rotateX(fall*7+g.id);g.rotateZ(fall*5);if(z>1)flash=Math.max(flash,1-fall*2.4)}
 shield.position.y=block.position.y;shield.rotation.y=t*.1;shield.material.opacity=cl(flash)*.2;shield.visible=flash>0;shield.scale.setScalar(1+(1-flash)*.05);
 dust.rotation.y=t*.02;dust.position.y=Math.sin(t*.2)*.3;
 comp.render()}
let last=0,acc=0,cnt=0,raf=0,dead=false;const loop=ms=>{if(dead)return;raf=requestAnimationFrame(loop);const r=stage.getBoundingClientRect();if(!ms||document.hidden||r.bottom<=0||r.top>innerHeight){last=0;return}
 // lower the resolution on slower machines so scrolling stays smooth
 if(last&&!snap){acc+=ms-last;if(++cnt===24){const slow=acc/cnt>26;acc=cnt=0;if(slow&&tier){onSlow();return}if(slow){tier=1;size()}}}last=ms;draw(ms)};loop(0);
const stop=()=>{dead=true;cancelAnimationFrame(raf);ro.disconnect();removeEventListener('pointermove',pm);S.traverse(o=>{o.geometry?.dispose();[].concat(o.material||[]).forEach(x=>x.dispose())});rt.dispose();comp.dispose();R.dispose();R.forceContextLoss();R.domElement.remove()};stop.frame=()=>{draw(0);return R.domElement.toDataURL('image/webp',.6)};return stop;
}
