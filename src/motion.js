export const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const phase=(p,a,b)=>clamp((p-a)/(b-a));
export const smooth=t=>t*t*(3-2*t);
// Preparation: local story progress 0..PREP_END scrubs the Cloud Glass frame sequence; after PREP_END the finished frame holds
// while the liquid wave and the glass handoff take over (the story is 640svh tall, see styles.css).
export const PREP_END=.66;
export const FRAME_W=1920,FRAME_H=1080;
export const frameIndex=(p,count)=>Math.max(0,Math.min(count-1,Math.round(phase(p,0,PREP_END)*(count-1))));
export function cover(w,h,iw,ih,mobile=false){const s=Math.max(w/iw,h/ih);return {x:w*(mobile?.5:.7)-iw*.7*s,y:(h-ih*s)/2,w:iw*s,h:ih*s};}
export function cupRect(w,h,media,p,mobile){const r=cover(media.w,media.h,1672,941,mobile);const start={x:r.x+1180/1672*r.w,y:media.y+r.y+417.5/941*r.h,w:360/1672*r.w,h:645/941*r.h};const t=smooth(phase(p,.82,1));const tw=mobile?Math.min(w*.32,170):Math.min(w*.24,350);return {x:lerp(start.x,w*(mobile?.5:.7),t),y:lerp(start.y,h*(mobile?.34:.51),t),w:lerp(start.w,tw,t),h:lerp(start.h,tw*645/360,t),rotation:lerp(0,-7,t)};}
