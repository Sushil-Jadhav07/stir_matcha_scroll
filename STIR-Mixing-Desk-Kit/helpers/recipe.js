// Pure recipe logic; integrate with the existing React state and renderer.
export const CAPACITY_ML = 250;
export const LIMITS = {matcha:80,milk:250,fruit:80};
export function setIngredient(current,key,requested){
 if (!(key in LIMITS)) throw new Error('Unknown ingredient');
 const other=Object.keys(LIMITS).filter(k=>k!==key).reduce((s,k)=>s+(Number(current[k])||0),0);
 const value=Math.min(LIMITS[key],Math.max(0,CAPACITY_ML-other),Math.max(0,Math.round((Number(requested)||0)/5)*5));
 return {...current,[key]:value};
}
export function totalMl(recipe){return Object.keys(LIMITS).reduce((s,k)=>s+(Number(recipe[k])||0),0);}
export function isReady(recipe){return totalMl(recipe)===CAPACITY_ML && recipe.matcha>0 && recipe.milk>0;}
export function volumeToY(ml,geometry){
 const profile=geometry.radiusProfile;
 const radius=y=>{for(let i=1;i<profile.length;i++){if(y<=profile[i][0]){const [a,ra]=profile[i-1],[b,rb]=profile[i];return ra+(rb-ra)*(y-a)/(b-a);}}return profile.at(-1)[1];};
 const samples=[];let v=0;
 for(let y=geometry.bottomY;y>=geometry.topY;y--){v+=Math.PI*radius(y)**2;samples.push([y,v]);}
 const target=Math.max(0,Math.min(1,ml/CAPACITY_ML))*v;
 return samples.find(s=>s[1]>=target)?.[0]??geometry.topY;
}
