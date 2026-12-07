import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import paths from './frames.json';
import {clamp,phase,smooth,frameIndex,cover,cupRect} from './motion';
import FlavourStudio from './studio/FlavourStudio.jsx';
import SharedCup from './studio/SharedCup.jsx';
import LiquidFront from './studio/LiquidFront.jsx';
import {BagProvider,BagDrawer,BagIcon,useBag} from './studio/bag.jsx';
import {boundaryProgress,cupFlight,flightGeometry,legacyPlacement} from './studio/handoff.js';
import {frontGeometry,splitPolygons,sceneClip} from './studio/front.js';
import {cupBounds,CUP_FIT,FLAVOUR_BY_ID,TRANSITION_ASSETS} from './studio/data.js';
const asset=p=>import.meta.env.BASE_URL+p;
// With motion off the preparation stage rests on its finished still (film done, cup not yet lifted off).
const STATIC_P=.75;
const steps=[{at:0,label:'The cup',title:<>Every good sip<br/>starts here.</>,body:'One cup. A little ritual. Your kind of matcha.'},{at:.10,label:'Ice',title:<>First, a<br/><i>little ice.</i></>,body:'A fresh beginning. Watch it come together.'},{at:.23,label:'Milk',title:<>Make it<br/><i>smooth.</i></>,body:'Cold oat milk meets the ice.'},{at:.36,label:'Matcha',title:<>Here comes<br/><i>the green.</i></>,body:'Matcha pours. A beautiful swirl begins.'},{at:.48,label:'The finish',title:<>The finishing<br/><i>touch.</i></>,body:'Lid on. Straw in. A moment worth making.'},{at:.60,label:'Your moment',title:<>Made to stir<br/><i>your day.</i></>,body:'Iced matcha. Smooth oat milk. Your daily green ritual.'}];
function SiteHeader({headerRef,go,motionOff,toggleMotion}){
 const bag=useBag();
 return <header ref={headerRef} className="site-header flex w-full items-center justify-between px-6 py-6 md:px-14 md:py-8" data-zone="film" data-bag-inert=""><a href="#" onClick={e=>{e.preventDefault();go(0)}} className="wordmark" aria-label="STIR, back to start">STIR<span>Matcha & moments</span></a><nav className="flex items-center gap-5 md:gap-10" aria-label="Main navigation"><button onClick={()=>go(0)}>The ritual</button><button onClick={()=>go(1)}>Flavours</button><button className="motion-toggle" aria-pressed={motionOff} onClick={toggleMotion}>{motionOff?'Motion on':'Pause motion'}</button><button ref={bag.buttonRef} className="bag-button" data-bag-button="" aria-haspopup="dialog" aria-label={`Open bag, ${bag.count} ${bag.count===1?'item':'items'}`} onClick={bag.openBag}><BagIcon/><span aria-hidden="true">Bag ({bag.count})</span></button></nav></header>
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
 const keepPlace=useCallback(()=>{const r=studio.current?.pin?.getBoundingClientRect();anchorRef.current=r&&r.top<window.innerHeight*.85?'studio':'story'},[]);
 useEffect(()=>{const q=window.matchMedia('(prefers-reduced-motion: reduce)');const f=()=>{keepPlace();setReduced(q.matches)};q.addEventListener('change',f);return()=>q.removeEventListener('change',f)},[keepPlace]);
 const staticMode=reduced||motionOff;
 // Switching motion on/off changes the page height (the pinned story collapses). Keep the reader in the section they were in.
 useLayoutEffect(()=>{if(firstMode.current){firstMode.current=false;return}const a=anchorRef.current;anchorRef.current=null;if(!a)return;const pin=studio.current?.pin;window.scrollTo({top:a==='studio'&&pin?window.scrollY+pin.getBoundingClientRect().top:0,behavior:'instant'})},[staticMode]);
 // The studio reports its selected flavour: header colours follow it and the shared layer carries that cup into the studio.
 const onFlavour=useCallback(f=>{artRef.current=f;sharedCup.current?.setArt(f.cupSrc);const h=headerRef.current;if(h){h.style.setProperty('--hd-ink',f.palette.ink);h.style.setProperty('--hd-bg',f.palette.background)}},[]);
 useEffect(()=>{
 let disposed=false,raf=0,current=staticMode?STATIC_P:0,target=current,dirty=true,lastActive=-1,fetchCursor=0;
 const bitmaps=new Map(),pending=new Set(),blobs=new Array(paths.length),abort=new AbortController();let finalImage=null;
 const trim=()=>{while(bitmaps.size>20){const key=bitmaps.keys().next().value;bitmaps.get(key)?.close();bitmaps.delete(key)}};
 const request=async i=>{i=clamp(i,0,paths.length-1);if(bitmaps.has(i)||pending.has(i)||disposed)return;pending.add(i);try{const blob=blobs[i]||await fetch(asset(paths[i]),{signal:abort.signal}).then(r=>{if(!r.ok)throw Error('frame');return r.blob()});blobs[i]=blob;const b=await createImageBitmap(blob);if(disposed){b.close();return}bitmaps.set(i,b);trim();dirty=true;if(i===0)setReady(true)}catch(e){if(!disposed&&i===0){setError(true);setReady(true)}}finally{pending.delete(i)}};
 const prefetch=async()=>{while(fetchCursor<paths.length&&!disposed){const i=fetchCursor++;try{if(!blobs[i]){const r=await fetch(asset(paths[i]),{signal:abort.signal});if(r.ok)blobs[i]=await r.blob()}}catch{}}};
 request(0).then(()=>{if(!disposed){prefetch();prefetch();prefetch()}});
 fetch(asset('assets/final-scene.webp'),{signal:abort.signal}).then(r=>r.blob()).then(createImageBitmap).then(b=>{if(disposed)b.close();else{finalImage=b;dirty=true}}).catch(()=>{});
 function read(){if(!story.current)return;const rect=story.current.getBoundingClientRect();const distance=Math.max(1,story.current.offsetHeight-window.innerHeight);target=staticMode?STATIC_P:clamp(-rect.top/distance);dirty=true}
 // p=0 is the top of the story; p=1 is the moment the studio has fully covered the preparation stage.
 go.current=p=>{const el=p>=1?studio.current?.pin:story.current;if(!el)return;const top=window.scrollY+el.getBoundingClientRect().top;window.scrollTo({top:p>=1?top:top+p*(story.current.offsetHeight-window.innerHeight),behavior:staticMode?'instant':'smooth'})};
 function draw(){
 if(disposed)return;const delta=target-current;const moving=Math.abs(delta)>.00008;current=moving?current+delta*.16:target;
 if(dirty||moving){dirty=false;const p=current,w=stage.current.clientWidth,h=stage.current.clientHeight,mobile=w<760;const m={w,y:mobile?h*.29:0,h:mobile?h*.68:h};
 media.current.style.top=m.y+'px';media.current.style.height=m.h+'px';const cvs=canvas.current,dpr=Math.min(window.devicePixelRatio||1,1.5);if(cvs.width!==Math.round(w*dpr)||cvs.height!==Math.round(m.h*dpr)){cvs.width=Math.round(w*dpr);cvs.height=Math.round(m.h*dpr)}const ctx=cvs.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,m.h);
 const index=frameIndex(p,paths.length);request(index);for(let n=1;n<=2;n++){request(index+n);request(index-n)}let nearest=null,dist=Infinity;for(const [i,b]of bitmaps){if(Math.abs(i-index)<dist){dist=Math.abs(i-index);nearest=b}};
 if(nearest){const r=cover(w,m.h,nearest.width,nearest.height,mobile);ctx.drawImage(nearest,r.x,r.y,r.w,r.h)}
 const blend=smooth(phase(p,.67,.74));if(finalImage&&blend>0){const r=cover(w,m.h,finalImage.width,finalImage.height,mobile);ctx.globalAlpha=blend;ctx.drawImage(finalImage,r.x,r.y,r.w,r.h);ctx.globalAlpha=1}
 const hand=smooth(phase(p,.76,.82));media.current.style.opacity=1-hand;
 // Shared cup layer: the single owner of the travelling cup. Boundary progress b comes from the live studio position.
 const api=studio.current,layer=sharedCup.current;
 if(api&&layer){
 const ar=api.anchor.getBoundingClientRect(),sr=api.root.getBoundingClientRect(),k=(ar.height||756)/756;
 if(staticMode){layer.hide();liquid.current?.hide();api.apply({b:1,k,top:0,docked:true,pinActive:false,sceneClip:''})}
 else{
 const b=boundaryProgress(sr.top,h),sg=stage.current.getBoundingClientRect(),s=cupRect(w,h,m,0,mobile);
 const legacy={cx:sg.left+s.x,cy:sg.top+s.y,w:s.w,h:s.h};
 const anchor={cx:ar.left+ar.width/2,cy:ar.top+ar.height/2,w:ar.width,h:ar.height},art=artRef.current,bounds=cupBounds(art);
 const geo=flightGeometry({legacy,anchor,bounds,fit:CUP_FIT[art.id]}),fl=cupFlight(b,geo,k);
 // The liquid front: one cream wave edge, a pure function of b and the live studio top. It splits the two cup renders
 // (old above, new below) so they are never visible together, and reveals the receiving scene through its edge.
 const cupVis=bb=>{const f=cupFlight(bb,geo,k);return{cx:f.cx,cy:f.cy,rot:f.rot,visH:(bounds.y1-bounds.y0)/bounds.ch*anchor.h*f.scale,visW:(bounds.x1-bounds.x0)/bounds.cw*anchor.w*f.scale}};
 // While the front crosses the label, the band bulges to at least the label's height (a cream hump over the cup), so the
 // preparation label and the studio label can never both be visible as fragments either side of the seam.
 const cv=cupVis(b),labelY=cv.cy+.08*cv.visH,D=.235*cv.visH;
 let front=frontGeometry({b,W:w,H:h,top:sr.top});
 {const d=Math.abs(front.yAt(cv.cx)-labelY),bell=1-smooth(phase(d,.35*D,1.05*D)),amp=Math.max(0,1.3*D-front.thickness)*bell;if(amp>1)front=frontGeometry({b,W:w,H:h,top:sr.top,bump:{x:cv.cx,sigma:.62*cv.visW,amp}})}
 const mode=front.minY>h+30?'old':front.maxY<-30?'new':'split';
 if(hand>0&&!fl.docked&&ar.width>0)layer.update({opacity:hand,box:{w:anchor.w,h:anchor.h},transform:`translate3d(${fl.cx-anchor.w/2}px,${fl.cy-anchor.h/2}px,0) rotate(${fl.rot}deg) scale(${fl.scale})`,legacyBox:legacyPlacement({legacy,anchor,bounds,fit:CUP_FIT[art.id]}),split:{mode,...(mode==='split'?splitPolygons(front,w,h):{})}});
 else layer.hide();
 const lq=liquid.current;
 if(lq){if(hand>0&&b<.995){lq.update({b,W:w,H:h,geo:front,cupAt:cupVis,mobile})}else lq.hide()}
 const pr=api.pin.getBoundingClientRect(),pinActive=window.matchMedia('(min-width:1024px)').matches;
 api.apply({b,k,top:sr.top,docked:fl.docked,pinActive,pinTop:pr.top,pinH:pr.height,stageH:h,q:clamp(-pr.top/Math.max(1,pr.height-h)),sceneClip:b<1?sceneClip(front,sr.top,160):''});
 }
 }
 copy.current.style.opacity=1-phase(p,.75,.82);copy.current.style.pointerEvents=p>.80?'none':'auto';copy.current.inert=p>.80;
 progress.current.style.transform=`scaleX(${staticMode?1:p})`;let a=0;for(let i=0;i<steps.length;i++)if(p>=steps[i].at)a=i;if(a!==lastActive){lastActive=a;setActive(a)}
 }
 raf=requestAnimationFrame(draw);
 }
 read();raf=requestAnimationFrame(draw);window.addEventListener('scroll',read,{passive:true});window.addEventListener('resize',read);window.addEventListener('pageshow',read);return()=>{disposed=true;abort.abort();cancelAnimationFrame(raf);window.removeEventListener('scroll',read);window.removeEventListener('resize',read);window.removeEventListener('pageshow',read);for(const b of bitmaps.values())b.close();finalImage?.close();sharedCup.current?.hide();liquid.current?.hide()};
 },[staticMode]);
 // Header colours follow whatever it sits over: the green film, the selected flavour's studio, or the pale footer.
 useEffect(()=>{
 let raf=0;const run=()=>{raf=0;const h=headerRef.current,root=studio.current?.root;if(!h||!root)return;const r=root.getBoundingClientRect(),edge=h.offsetHeight*.5;const zone=r.top>edge?'film':r.bottom>edge?'studio':'end';const solid=(zone==='studio'&&r.top<-8)||zone==='end';if(h.dataset.zone!==zone)h.dataset.zone=zone;if(h.dataset.solid!==String(solid))h.dataset.solid=String(solid)};
 const queue=()=>{if(!raf)raf=requestAnimationFrame(run)};queue();window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queue);
 return()=>{cancelAnimationFrame(raf);window.removeEventListener('scroll',queue);window.removeEventListener('resize',queue)};
 },[]);
 // Predecode the liquid artwork so it never pops in mid-scroll.
 useEffect(()=>{const idle=window.requestIdleCallback||(cb=>setTimeout(cb,300)),cancel=window.cancelIdleCallback||clearTimeout;const h=idle(()=>{for(const a of Object.values(TRANSITION_ASSETS)){const i=new Image();i.decoding='async';i.src=asset(a.src);i.decode?.().catch(()=>{})}});return()=>cancel(h)},[]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),4200);return()=>clearTimeout(t)},[toast]);
 return <BagProvider announce={setToast}>
 <SiteHeader headerRef={headerRef} go={p=>go.current(p)} motionOff={motionOff} toggleMotion={()=>{keepPlace();setMotionOff(v=>!v)}}/>
 <main data-motion={staticMode?'static':'full'} data-bag-inert="">
 <section ref={story} className={`story ${staticMode?'static':''}`} aria-label="Scroll to prepare your matcha">
 <div ref={stage} className="stage">
 <div className="green-ground"/>
 <div ref={media} className="film"><img className="poster" src={asset('assets/poster.webp')} alt=""/><canvas ref={canvas} aria-hidden="true"/></div>
 <div ref={copy} className="hero-copy">
 <p className="eyebrow">The STIR ritual</p>
 <div className="copy-stack">{steps.map((s,i)=><div key={s.label} className={`copy-step ${active===i?'is-active':''}`} aria-hidden={active!==i} inert={active!==i}><h1>{s.title}</h1><p className="body-copy">{s.body}</p>{i===5?<button className="cream-button mt-7" onClick={()=>go.current(1)}>Make it yours</button>:<button className="scroll-cue" onClick={()=>go.current(steps[Math.min(i+1,5)].at)}><span className="scroll-icon"/> {i===0?'Scroll to prepare':'Keep scrolling'}</button>}</div>)}</div>
 </div>
 <div className="bottom-bar"><span className="step-name">{String(active+1).padStart(2,'0')} / {steps[active].label}</span><div className="progress-track"><div ref={progress}/></div><button onClick={()=>go.current(1)}>Skip to your cup</button></div>
 {!ready&&<div className="loading" role="status"><span/>Preparing your ritual…</div>}
 {error&&<p className="asset-error">Animation could not load. You can still skip to your cup.</p>}
 </div></section>
 <FlavourStudio ref={studio} staticMode={staticMode} onFlavour={onFlavour}/>
 <section className="end-note"><span>STIR</span><p>A little ritual. A moment of your own.</p><button onClick={()=>go.current(0)}>Back to the beginning</button></section>
 </main>
 <LiquidFront ref={liquid}/>
 <SharedCup ref={sharedCup}/>
 <BagDrawer/>
 <InertWhenBagOpen/>
 <div className={`toast ${toast?'show':''}`} role="status">{toast}</div>
 </BagProvider>
}
