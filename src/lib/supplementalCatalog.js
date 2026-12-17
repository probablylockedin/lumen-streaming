const KITSU="https://kitsu.io/api/edge";
const SHIKIMORI="https://shikimori.one/api";
const cache=new Map();
const clean=s=>String(s||"").toLocaleLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
const titleNames=m=>[m?.title?.english,m?.title?.romaji,m?.title?.native,m?.title?.userPreferred].filter(Boolean);
async function getJson(url,headers={}){const r=await fetch(url,{headers:{Accept:"application/json",...headers}});if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}
function chooseMatch(items,names,field){const targets=names.map(clean).filter(Boolean);return items.map(item=>{const a=item.attributes||item;const candidates=field==="kitsu"?[a.canonicalTitle,...Object.values(a.titles||{})]:[a.name,a.russian];const score=Math.max(0,...candidates.filter(Boolean).map(v=>targets.includes(clean(v))?3:targets.some(t=>clean(v).includes(t)||t.includes(clean(v))?1:0)));return {item,score};}).sort((a,b)=>b.score-a.score)[0];}
export async function fetchSupplementalCatalog(media){
 const key=media.id+":"+media.type;if(cache.has(key))return cache.get(key);
 const task=(async()=>{
  const type=media.type==="MANGA"?"manga":"anime",names=titleNames(media);
  const [kitsuResult,shikiResult]=await Promise.allSettled([
   getJson(KITSU+"/"+type+"?filter%5Btext%5D="+encodeURIComponent(names[0]||names[1]||"")+"&page%5Blimit%5D=8"),
   getJson(SHIKIMORI+"/"+(type==="anime"?"animes":"mangas")+"?search="+encodeURIComponent(names[0]||names[1]||"")+"&limit=8")
  ]);
  let kitsu=null,shikimori=null;
  if(kitsuResult.status==="fulfilled"){
   const match=chooseMatch(kitsuResult.value.data||[],names,"kitsu");
   if(match?.score>=2){
    const id=match.item.id;
    try{kitsu=await getJson(KITSU+"/"+type+"/"+id+"?include=genres,categories,characters,staff,mappings");}
    catch{kitsu={data:match.item};}
   }
  }
  if(shikiResult.status==="fulfilled"){
   const match=chooseMatch(shikiResult.value||[],names,"shiki");
   if(match?.score>=2){
    const id=match.item.id;
    const [details,roles]=await Promise.allSettled([
     getJson(SHIKIMORI+"/"+(type==="anime"?"animes":"mangas")+"/"+id),
     getJson(SHIKIMORI+"/"+(type==="anime"?"animes":"mangas")+"/"+id+"/roles")
    ]);
    shikimori={...(details.status==="fulfilled"?details.value:{...match.item}),roles:roles.status==="fulfilled"?roles.value:[]};
   }
  }
  return {kitsu,shikimori};
 })();
 cache.set(key,task);
 try{return await task;}catch(e){cache.delete(key);throw e;}
}
