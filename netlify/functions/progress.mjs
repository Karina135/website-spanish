import { getUser, verifyRequestOrigin } from '@netlify/identity';
import { getStore } from '@netlify/blobs';

const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const text=(x,max)=>typeof x==='string'&&x.length<=max;
const date=x=>text(x,10)&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!Number.isNaN(Date.parse(x));
const stringList=(x,max,check)=>Array.isArray(x)&&x.length<=max&&x.every(check);
const seasonal=new Set(['winter','greetings','gifts','table','plans','year']);
const custom=x=>object(x)&&text(x.id,100)&&text(x.title,120)&&x.title.trim()&&date(x.date)&&text(x.content,12000)&&text(x.examples,6000)&&text(x.task,2000)&&text(x.answer,12000)&&typeof x.done==='boolean'&&Number.isFinite(x.updated);
const audio=x=>object(x)&&['es-ES','es-MX','es-US'].includes(x.locale)&&typeof x.rate==='number'&&x.rate>=0.65&&x.rate<=1.05&&text(x.voiceURI,400);
const valid=s=>object(s)&&Array.isArray(s.completed)&&s.completed.every(x=>Number.isInteger(x)&&x>=0&&x<24)&&Array.isArray(s.known)&&s.known.every(x=>typeof x==='string')&&object(s.reviews)&&object(s.days)&&Array.isArray(s.notes)&&object(s.answers)&&object(s.writing)&&(!s.theme||['light','dark','spain'].includes(s.theme))&&(!Object.hasOwn(s,'planStart')||date(s.planStart))&&(!Object.hasOwn(s,'decemberDone')||stringList(s.decemberDone,15,x=>date(x)&&x>='2026-12-17'&&x<='2026-12-31'))&&(!Object.hasOwn(s,'seasonalDone')||stringList(s.seasonalDone,6,x=>seasonal.has(x)))&&(!Object.hasOwn(s,'customLessons')||stringList(s.customLessons,150,custom))&&(!Object.hasOwn(s,'audioPrefs')||audio(s.audioPrefs));
export default async function handler(req){
  try {
    if(!['GET','PUT'].includes(req.method))return reply({error:'Method not allowed'},405);
    if(req.method==='PUT'){try{verifyRequestOrigin(req)}catch{return reply({error:'Invalid request origin'},403)}}
    const user=await getUser();
    if(!user?.id)return reply({error:'Authentication required'},401);
    const store=getStore('mi-espanol-progress');
    const key='user-'+user.id;
    if(req.method==='GET'){
      const entry=await store.getWithMetadata(key,{type:'json',consistency:'strong'});
      return reply({state:entry?.data??null,etag:entry?.etag??null,user:{id:user.id,email:user.email}});
    }
    if(!req.headers.get('content-type')?.includes('application/json')) return reply({error:'JSON required'},415);
    const text=await req.text();
    if(text.length>2000000)return reply({error:'Data too large'},413);
    let body;try{body=JSON.parse(text)}catch{return reply({error:'Invalid JSON'},400)}
    if(!object(body)||!valid(body.state)||!(body.etag===null||typeof body.etag==='string'))return reply({error:'Invalid progress data'},400);
    const clean={};
    for(const field of ['completed','known','reviews','days','notes','answers','writing','theme','placement','placementDraft','planStart','decemberDone','seasonalDone','customLessons','audioPrefs'])if(Object.hasOwn(body.state,field))clean[field]=body.state[field];
    const result=await store.setJSON(key,clean,body.etag?{onlyIfMatch:body.etag}:{onlyIfNew:true});
    if(!result.modified)return reply({error:'Progress changed on another device'},409);
    return reply({etag:result.etag});
  }catch(error){console.error('Progress API failure:',error?.name);return reply({error:'Cloud storage unavailable'},503)}
}
