// @ts-nocheck
// Chooses how to show the 3D seal. Fast graphics get the live scene (scene.js). Integrated
// graphics get frames rendered from that same scene, so it looks the same and scrolls smoothly.
const FRAMES={wide:110,tall:80,side:44,head:11,headtall:11},STILLS=[0,3,6,10];
export function mountSeal(stage,get,{story=false,head=false}={}){
let off,gone=false;
const slow=()=>{off?.();off=gone?null:frames(stage,get,story,head)};
if(location.search.includes('hq')||!weak())import('./scene.js').then(m=>{if(gone)return;try{off=m.mountScene(stage,get,story,head,slow)}catch{slow()}});else slow();
return()=>{gone=true;off?.()};
}
function weak(){
if(/[?&]frames/.test(location.search))return true;
const g=document.createElement('canvas').getContext('webgl');if(!g)return true;
const e=g.getExtension('WEBGL_debug_renderer_info'),n=e?String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)):'';g.getExtension('WEBGL_lose_context')?.loseContext();
return/Intel|SwiftShader|llvmpipe|Basic Render/i.test(n);
}
function frames(stage,get,story,head){
const el=document.createElement('canvas'),x=el.getContext('2d',{alpha:false}),still=matchMedia('(prefers-reduced-motion: reduce)');stage.prepend(el);
let set='',n=0,imgs=[],s=get(),W=1,H=1,raf=0,dead=false,key='';
const load=i=>new Promise(r=>{if(imgs[i]||dead)return r();const m=imgs[i]=new Image(),a=imgs;m.onload=()=>{m.ok=true;if(a===imgs)key='';r()};m.onerror=r;m.src=`/seal/${set}/${i}.webp`});
async function pick(){
 const wide=innerWidth>860,want=story?(wide?'wide':'tall'):head?(wide?'head':'headtall'):'side';if(want===set)return;
 set=want;n=FRAMES[set];imgs=[];key='';
 const at=Math.round(get()*(n-1));if(!story){load(head?STILLS.reduce((a,b)=>Math.abs(b-at)<Math.abs(a-at)?b:a):at);if(head)return}else await load(at);
 // rough pass first so fast scrolling always has a picture, then fill in
 const mine=set,order=[];for(const step of[16,8,4,2,1])for(let i=0;i<n;i+=step)if(!order.includes(i))order.push(i);
 if(!story)return;
 for(let i=0;i<order.length&&!dead&&set===mine;i+=6)await Promise.all(order.slice(i,i+6).map(load));
}
const near=f=>{for(let d=0;d<n;d++){if(imgs[f-d]?.ok)return f-d;if(imgs[f+d]?.ok)return f+d}return-1};
const put=(m,a)=>{const k=Math.max(W/m.width,H/m.height);x.globalAlpha=a;x.drawImage(m,(W-m.width*k)/2,(H-m.height*k)/2,m.width*k,m.height*k)};
function size(){const d=Math.min(devicePixelRatio,1.5);W=el.width=Math.round(stage.clientWidth*d);H=el.height=Math.round(stage.clientHeight*d);x.imageSmoothingQuality='high';key='';pick()}
const ro=new ResizeObserver(size);ro.observe(stage);size();
const loop=()=>{if(dead)return;raf=requestAnimationFrame(loop);const r=stage.getBoundingClientRect();if(document.hidden||r.bottom<=0||r.top>innerHeight)return;
 const p=get();s=still.matches?p:s+(p-s)*.14;if(Math.abs(p-s)<.0006)s=p;
 const f=s*(n-1);if(!story&&!head)load(Math.round(f));
 const a=near(Math.floor(f)),b=imgs[Math.floor(f)+1]?.ok&&a===Math.floor(f)&&s!==p?Math.floor(f)+1:-1,mix=b<0?0:Math.round((f-a)*8)/8,k=a+'/'+mix;
 if(a<0||k===key)return;key=k;put(imgs[a],1);if(mix)put(imgs[b],mix)};loop();
return()=>{dead=true;cancelAnimationFrame(raf);ro.disconnect();el.remove()};
}
