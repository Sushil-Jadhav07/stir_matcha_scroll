import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import paths from './frames.json';
import {clamp,phase,frameIndex,cover,PREP_END,FRAME_W,FRAME_H} from './motion';
import FlavourStudio from './studio/FlavourStudio.jsx';
import SharedCup from './studio/SharedCup.jsx';
import MixingDesk from './mixer/MixingDesk.jsx';
import StoryAccordion from './story/StoryAccordion.jsx';
import Footer from './Footer.jsx';
import LiquidFront from './studio/LiquidFront.jsx';
import {BagProvider,BagDrawer,BagIcon,useBag} from './studio/bag.jsx';
import {cupFlight,flightGeometry} from './studio/handoff.js';
import {frontGeometry,splitPolygons,sceneClip} from './studio/front.js';
import {ART,cupBounds,FINAL_FIT,FLAVOUR_BY_ID,TRANSITION_ASSETS} from './studio/data.js';
const asset=p=>import.meta.env.BASE_URL+p;
// With motion off the preparation stage rests on the finished frame (269 of 269).
const STATIC_P=PREP_END;
// Copy changes at the real milestones of the supplied Cloud Glass sequence (frame index / 268): ice falls from ~frame 20, milk pours
// from ~55, matcha from ~128, the drink is finished by ~190 and then only settles slightly.
const at=f=>+(f/268*PREP_END).toFixed(3);
const steps=[{at:0,label:'The glass',title:<>Every good sip <br/>starts here.</>,body:'One glass. A little ritual. Your kind of matcha.'},{at:at(18),label:'Ice',title:<>First, a <br/><i>little ice.</i></>,body:'A fresh beginning. Watch it come together.'},{at:at(62),label:'Milk',title:<>Make it <br/><i>smooth.</i></>,body:'Cold oat milk meets the ice.'},{at:at(128),label:'Matcha',title:<>Here comes <br/><i>the green.</i></>,body:'Matcha pours. A beautiful swirl begins.'},{at:at(190),label:'The finish',title:<>The finishing <br/><i>touch.</i></>,body:'Stirred, swirled and ready. A moment worth making.'},{at:at(225),label:'Your moment',title:<>Made to stir <br/><i>your day.</i></>,body:'Iced matcha. Smooth oat milk. Your daily green ritual.'}];
function SiteHeader({headerRef,go}){
 const bag=useBag();
 return <header ref={headerRef} className="site-header flex w-full items-center justify-between px-6 py-6 md:px-14 md:py-8" data-zone="film" data-bag-inert=""><a href="#" onClick={e=>{e.preventDefault();go(0)}} className="wordmark" aria-label="STIR, back to start">STIR<span>Matcha & moments</span></a><nav className="flex items-center gap-5 md:gap-10" aria-label="Main navigation"><button onClick={()=>go(0)}>The ritual</button><button onClick={()=>go(1)}>Flavours</button><a className="nav-link" href="/cafe-lab">Café</a><button ref={bag.buttonRef} className="bag-button" data-bag-button="" aria-haspopup="dialog" aria-label={`Open bag, ${bag.count} ${bag.count===1?'item':'items'}`} onClick={bag.openBag}><BagIcon/><span aria-hidden="true">Bag ({bag.count})</span></button></nav></header>
}
function InertWhenBagOpen(){
 const {open}=useBag();
 useEffect(()=>{const nodes=document.querySelectorAll('[data-bag-inert]');nodes.forEach(n=>{n.inert=open});return()=>nodes.forEach(n=>{n.inert=false})},[open]);
 return null;
}
export default function App(){
 const anchorRef=useRef(null),firstMode=useRef(true);
 const story=useRef(),canvas=useRef(),media=useRef(),headerRef=useRef(),studio=useRef(),sharedCup=useRef(),liquid=useRef(),artRef=useRef(FLAVOUR_BY_ID.classic),copy=useRef(),progress=useRef(),stage=useRef(),go=useRef(()=>{});
 const [active,setActive]=useState(0),[ready,setReady]=useState(false),[error,setError]=useState(false),[reduced,setReduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches),[motionOff,setMotionOff]=useState(false),[toast,setToast]=useState('');
const [mixRequest,setMixRequest]=useState(null);
 // "Create your own mix": hand the selected flavour to the Mixing Desk (which starts a fresh, empty mix) and scroll there.
 const openMixer=useCallback(id=>{setMixRequest({id,n:Date.now()});requestAnimationFrame(()=>document.getElementById('mixer')?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'}))},[]);
 const keepPlace=useCallback(()=>{const r=studio.current?.pin?.getBoundingClientRect();anchorRef.current=r&&r.top<window.innerHeight*.85?'studio':'story'},[]);
 useEffect(()=>{const q=window.matchMedia('(prefers-reduced-motion: reduce)');const f=()=>{keepPlace();setReduced(q.matches)};q.addEventListener('change',f);return()=>q.removeEventListener('change',f)},[keepPlace]);
 const staticMode=reduced||motionOff;
 // Switching motion on/off changes the page height (the pinned story collapses). Keep the reader in the section they were in.
 useLayoutEffect(()=>{if(firstMode.current){firstMode.current=false;return}const a=anchorRef.current;anchorRef.current=null;if(!a)return;const pin=studio.current?.pin;window.scrollTo({top:a==='studio'&&pin?window.scrollY+pin.getBoundingClientRect().top:0,behavior:'instant'})},[staticMode]);
 // The studio reports its selected flavour: header colours follow it and the shared layer carries that cup into the studio.
 const onFlavour=useCallback(f=>{artRef.current=f;sharedCup.current?.setArt(f.cupSrc);const h=headerRef.current;if(h){h.style.setProperty('--st-ink',f.palette.ink);h.style.setProperty('--st-bg',f.palette.background)}},[]);
 useEffect(()=>{
 let disposed=false,raf=0,current=staticMode?STATIC_P:0,target=current,dirty=true,lastActive=-1,fetchCursor=0;
 // Boundary progress for the handoff, damped towards the live scroll position so the cup and wave glide (time-based, so it
 // feels the same at any refresh rate). It converges exactly, so the resting frame depends only on scroll position.
 let bTarget=null,bNow=null,lastTime=0;
 const bitmaps=new Map(),pending=new Set(),blobs=new Array(paths.length),abort=new AbortController();let want=-1;
 const trim=()=>{while(bitmaps.size>20){const key=bitmaps.keys().next().value;bitmaps.get(key)?.close();bitmaps.delete(key)}};
 const request=async i=>{i=clamp(i,0,paths.length-1);if(bitmaps.has(i)||pending.has(i)||disposed)return;pending.add(i);try{const blob=blobs[i]||await fetch(asset(paths[i]),{signal:abort.signal}).then(r=>{if(!r.ok)throw Error('frame');return r.blob()});blobs[i]=blob;const b=await createImageBitmap(blob);if(disposed){b.close();return}bitmaps.set(i,b);trim();dirty=true;if(i===want)setReady(true)}catch(e){if(!disposed&&i===want){setError(true);setReady(true)}}finally{pending.delete(i)}};
 const prefetch=async()=>{while(fetchCursor<paths.length&&!disposed){const i=fetchCursor++;try{if(!blobs[i]){const r=await fetch(asset(paths[i]),{signal:abort.signal});if(r.ok)blobs[i]=await r.blob()}}catch{}}};
 // The scene is revealed once the frame for the CURRENT scroll position is decoded (frame 0 on a normal load, a later one on restore).
 function read(){if(!story.current)return;const rect=story.current.getBoundingClientRect();const distance=Math.max(1,story.current.offsetHeight-window.innerHeight);target=staticMode?STATIC_P:clamp(-rect.top/distance);const api=studio.current;if(api&&stage.current)bTarget=1-api.root.getBoundingClientRect().top/Math.max(1,stage.current.clientHeight);dirty=true}
 // p=0 is the top of the story; p=1 is the moment the studio has fully covered the preparation stage.
 go.current=p=>{const el=p>=1?studio.current?.pin:story.current;if(!el)return;const top=window.scrollY+el.getBoundingClientRect().top;window.scrollTo({top:p>=1?top:top+p*(story.current.offsetHeight-window.innerHeight),behavior:staticMode?'instant':'smooth'})};
 function draw(now=performance.now()){
 if(disposed)return;const dt=Math.min(64,Math.max(0,now-lastTime));lastTime=now;
 let bMoving=false;if(bTarget!==null){const gap=bNow===null?0:bTarget-bNow;if(bNow===null||Math.abs(gap)>1.2||Math.abs(gap)<.0006){bMoving=bNow!==bTarget;bNow=bTarget}else{bNow+=gap*(1-Math.exp(-dt/105));bMoving=true}}
 const delta=target-current;const moving=Math.abs(delta)>.00008;current=moving?current+delta*.16:target;
 if(dirty||moving||bMoving){dirty=false;const p=current,w=stage.current.clientWidth,h=stage.current.clientHeight,mobile=w<760;const m={w,y:mobile?h*.34:0,h:mobile?h*.62:h};
 media.current.style.top=m.y+'px';media.current.style.height=m.h+'px';const cvs=canvas.current,dpr=Math.min(window.devicePixelRatio||1,1.5);if(cvs.width!==Math.round(w*dpr)||cvs.height!==Math.round(m.h*dpr)){cvs.width=Math.round(w*dpr);cvs.height=Math.round(m.h*dpr)}const ctx=cvs.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,m.h);
 const index=frameIndex(p,paths.length);request(index);for(let n=1;n<=2;n++){request(index+n);request(index-n)}let nearest=null,dist=Infinity;for(const [i,b]of bitmaps){if(Math.abs(i-index)<dist){dist=Math.abs(i-index);nearest=b}};
 // One source-to-stage transform for every frame (never stretched). The glass is baked into the right side of each frame.
 const r=cover(w,m.h,FRAME_W,FRAME_H,mobile);if(nearest)ctx.drawImage(nearest,r.x,r.y,r.w,r.h);
 // Shared glass layer: the single owner of the travelling glass. Boundary progress b comes from the live studio position.
 const api=studio.current,layer=sharedCup.current;let bRaw=-9;
 if(api&&layer){
 const ar=api.anchor.getBoundingClientRect(),sr=api.root.getBoundingClientRect(),k=(ar.height||ART.cupH)/ART.cupH;
 if(staticMode){layer.hide();liquid.current?.hide();api.apply({b:1,k,top:0,docked:true,pinActive:false,sceneClip:''});bRaw=1}
 else{
 bRaw=bNow??1-sr.top/h;const b=clamp(bRaw),sg=stage.current.getBoundingClientRect();
 // The finished frame's own glass cannot move: the transparent Classic glass is registered over it (FINAL_FIT), using the same
 // source-to-viewport transform as the canvas, and travels from there.
 const frame={left:sg.left+r.x,top:sg.top+m.y+r.y,s:r.w/FRAME_W};
 const anchor={cx:ar.left+ar.width/2,cy:ar.top+ar.height/2,w:ar.width,h:ar.height},art=artRef.current,bounds=cupBounds(art);
 const geo=flightGeometry({frame,anchor,fit:FINAL_FIT}),fl=cupFlight(b,geo,k);
 const cupVis=bb=>{const f=cupFlight(bb,geo,k);return{cx:f.cx,cy:f.cy,rot:f.rot,visH:(bounds.y1-bounds.y0)/bounds.ch*anchor.h*f.scale,visW:(bounds.x1-bounds.x0)/bounds.cw*anchor.w*f.scale}};
 // The liquid wave: a pure function of the (unclamped) progress. Its seam splits the film glass (above) from the transparent glass
 // (below) so they are never blended, reveals the receiving scene, and is covered by the wave itself.
 const cv=cupVis(b),front=frontGeometry({b:bRaw,W:w,H:h,label:{x:cv.cx,y:cv.cy+.03*cv.visH,d:.17*cv.visH}});
 const mode=front.minY>h+30?'old':front.maxY<-30?'new':'split';
 const live=bRaw>-.6&&!fl.docked&&ar.width>0;
 if(live)layer.update({box:{w:anchor.w,h:anchor.h},transform:`translate3d(${fl.cx-anchor.w/2}px,${fl.cy-anchor.h/2}px,0) rotate(${fl.rot}deg) scale(${fl.scale})`,split:{mode,...(mode==='split'?splitPolygons(front,w,h):{})}});
 else layer.hide();
 const lq=liquid.current;
 if(lq){if(bRaw>-.6)lq.update({b:bRaw,W:w,H:h,geo:front,cupAt:cupVis,mobile});else lq.hide()}
 const pr=api.pin.getBoundingClientRect(),pinActive=window.matchMedia('(min-width:1024px)').matches;
 api.apply({b,k,top:sr.top,docked:fl.docked,pinActive,pinTop:pr.top,pinH:pr.height,stageH:h,q:clamp(-pr.top/Math.max(1,pr.height-h)),sceneClip:bRaw>-.6&&bRaw<.995?sceneClip(front,sr.top):''});
 }
 }
 const fade=staticMode?0:phase(bRaw,-.36,-.12);
 copy.current.style.opacity=1-fade;copy.current.style.pointerEvents=fade>.5?'none':'auto';copy.current.inert=fade>.5;
 progress.current.style.transform=`scaleX(${staticMode?1:clamp(p/PREP_END)})`;let a=0;for(let i=0;i<steps.length;i++)if(p>=steps[i].at)a=i;if(a!==lastActive){lastActive=a;setActive(a)}
 }
 raf=requestAnimationFrame(draw);
 }
 read();want=frameIndex(target,paths.length);request(want).then(()=>{if(!disposed){prefetch();prefetch();prefetch()}});raf=requestAnimationFrame(draw);window.addEventListener('scroll',read,{passive:true});window.addEventListener('resize',read);window.addEventListener('pageshow',read);return()=>{disposed=true;abort.abort();cancelAnimationFrame(raf);window.removeEventListener('scroll',read);window.removeEventListener('resize',read);window.removeEventListener('pageshow',read);for(const b of bitmaps.values())b.close();sharedCup.current?.hide();liquid.current?.hide()};
 },[staticMode]);
 // Header colours follow whatever it sits over: the green film, the selected flavour's studio, or the pale footer.
 useEffect(()=>{
 let raf=0;const run=()=>{raf=0;const h=headerRef.current,root=studio.current?.root;if(!h||!root)return;const r=root.getBoundingClientRect(),edge=h.offsetHeight*.5;let zone=r.top>edge?'film':r.bottom>edge?'studio':'end';let solid=(zone==='studio'&&r.top<-8)||zone==='end';const mx=document.getElementById('mixer')?.getBoundingClientRect();const ft=document.querySelector('.site-footer')?.getBoundingClientRect();const sy=document.querySelector('.stir-story')?.getBoundingClientRect();if(zone==='end'&&ft&&ft.top<edge){zone='footer';solid=true}else if(zone==='end'&&sy&&sy.top<edge&&sy.bottom>edge){zone='story';solid=sy.top<-8}else if(zone==='end'&&mx&&mx.bottom>edge){zone='mixer';solid=mx.top<-8}if(h.dataset.zone!==zone)h.dataset.zone=zone;if(h.dataset.solid!==String(solid))h.dataset.solid=String(solid)};
 const queue=()=>{if(!raf)raf=requestAnimationFrame(run)};queue();window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queue);
 return()=>{cancelAnimationFrame(raf);window.removeEventListener('scroll',queue);window.removeEventListener('resize',queue)};
 },[]);
 // Predecode the liquid artwork so it never pops in mid-scroll.
 useEffect(()=>{const idle=window.requestIdleCallback||(cb=>setTimeout(cb,300)),cancel=window.cancelIdleCallback||clearTimeout;const h=idle(()=>{for(const a of Object.values(TRANSITION_ASSETS)){const i=new Image();i.decoding='async';i.src=asset(a.src);i.decode?.().catch(()=>{})}});return()=>cancel(h)},[]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),4200);return()=>clearTimeout(t)},[toast]);
 return <BagProvider announce={setToast}>
 <SiteHeader headerRef={headerRef} go={p=>go.current(p)}/>
 <main data-motion={staticMode?'static':'full'} data-bag-inert="">
 <section ref={story} className={`story ${staticMode?'static':''}`} aria-label="Scroll to prepare your matcha">
 <div ref={stage} className="stage">
 <div className="green-ground"/>
 <div ref={media} className="film" role="img" aria-label="A STIR Cloud Glass filled with ice, oat milk and matcha"><img className="poster" src={asset(paths[0])} alt=""/><canvas ref={canvas} aria-hidden="true"/></div>
 <div ref={copy} className="hero-copy">
 <p className="eyebrow">The STIR ritual</p>
 <div className="copy-stack">{steps.map((s,i)=><div key={s.label} className={`copy-step ${active===i?'is-active':''}`} aria-hidden={active!==i} inert={active!==i}><h1>{s.title}</h1><p className="body-copy">{s.body}</p>{i===5?<button className="cream-button mt-7" onClick={()=>go.current(1)}>Make it yours</button>:<button className="scroll-cue" onClick={()=>go.current(steps[Math.min(i+1,5)].at)}><span className="scroll-icon"/> {i===0?'Scroll to prepare':'Keep scrolling'}</button>}</div>)}</div>
 </div>
 <div className="bottom-bar"><span className="step-name">{String(active+1).padStart(2,'0')} / {steps[active].label}</span><div className="progress-track"><div ref={progress}/></div><button onClick={()=>go.current(1)}>Skip to your cup</button></div>
 {!ready&&<div className="loading" role="status"><span/>Preparing your ritual…</div>}
 {error&&<p className="asset-error">Animation could not load. You can still skip to your cup.</p>}
 </div></section>
 <FlavourStudio ref={studio} staticMode={staticMode} onFlavour={onFlavour} onMix={openMixer}/>
 <MixingDesk staticMode={staticMode} request={mixRequest}/>
 <StoryAccordion/>
 <Footer go={p=>go.current(p)} onFlavour={openMixer}/>
 </main>
 <LiquidFront ref={liquid}/>
 <SharedCup ref={sharedCup}/>
 <BagDrawer/>
 <InertWhenBagOpen/>
 <div className={`toast ${toast?'show':''}`} role="status">{toast}</div>
 </BagProvider>
}
