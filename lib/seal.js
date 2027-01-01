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
let set='',n=0,imgs=[],s=get(),W=1,H=1,raf=0,dead=false,key='',at=-99,tick=0;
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
// keep the frames around the current one decoded, so drawing never waits for a decode mid-scroll
const around=f=>{for(let i=0;i<n;i++){const m=imgs[i];if(!m?.ok)continue;if(Math.abs(i-f)<=8){if(!m.bmp&&!m.busy){m.busy=true;createImageBitmap(m).then(b=>{m.busy=false;if(dead||Math.abs(i-at)>12)b.close();else{m.bmp=b;key=''}},()=>{m.busy=false;m.raw=true})}}else if(m.bmp&&Math.abs(i-f)>12){m.bmp.close();m.bmp=null}}};
const has=i=>imgs[i]?.ok&&(imgs[i].bmp||imgs[i].raw);
const near=f=>{for(let d=0;d<n;d++){if(has(f-d))return f-d;if(has(f+d))return f+d}return-1};
const put=(im,a)=>{const m=im.bmp||im;const k=Math.max(W/m.width,H/m.height);x.globalAlpha=a;x.drawImage(m,(W-m.width*k)/2,(H-m.height*k)/2,m.width*k,m.height*k)};
function size(){const [fw,fh]=story?(innerWidth>860?[1280,720]:[560,1120]):head?(innerWidth>860?[1440,700]:[560,900]):[900,760],d=Math.min(devicePixelRatio,1.5,Math.max(fw/stage.clientWidth,fh/stage.clientHeight));W=el.width=Math.round(stage.clientWidth*d);H=el.height=Math.round(stage.clientHeight*d);x.imageSmoothingQuality='high';key='';pick()}
const ro=new ResizeObserver(size);ro.observe(stage);size();
const loop=()=>{if(dead)return;raf=requestAnimationFrame(loop);const r=stage.getBoundingClientRect();if(document.hidden||r.bottom<=0||r.top>innerHeight)return;
 const p=get();s=still.matches?p:s+(p-s)*.14;if(Math.abs(p-s)<.0006)s=p;
 const f=s*(n-1);if(!story&&!head)load(Math.round(f));
 if(Math.round(f)!==at||++tick%20===0){at=Math.round(f);around(at)}
 const a=near(Math.floor(f)),b=has(Math.floor(f)+1)&&a===Math.floor(f)&&s!==p?Math.floor(f)+1:-1,mix=b<0?0:Math.round((f-a)*8)/8,k=a+'/'+mix;
 if(a<0||k===key)return;key=k;put(imgs[a],1);if(mix)put(imgs[b],mix)};loop();
return()=>{dead=true;cancelAnimationFrame(raf);ro.disconnect();imgs.forEach(m=>m.bmp?.close());el.remove()};
}
