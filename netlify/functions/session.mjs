import { getUser, login, logout, refreshSession, verifyRequestOrigin } from '@netlify/identity';
const respond=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const safeUser=u=>u?.id?{id:u.id,email:u.email}:null;
export default async function handler(req){
 try{
  if(req.method==='GET'){
   let u=await getUser();
   if(!u){try{if(await refreshSession())u=await getUser()}catch{}}
   return respond({user:safeUser(u)});
  }
  if(req.method!=='POST')return respond({error:'method_not_allowed'},405);
  try{verifyRequestOrigin(req)}catch{return respond({error:'origin_refused'},403)}
  if(!req.headers.get('content-type')?.includes('application/json'))return respond({error:'invalid_request'},415);
  let body;try{body=await req.json()}catch{return respond({error:'invalid_request'},400)}
  if(body?.action==='logout'){await logout();return respond({user:null})}
  if(body?.action!=='login'||typeof body.email!=='string'||typeof body.password!=='string'||body.email.length>320||body.password.length>1024||!body.email.trim()||!body.password)return respond({error:'invalid_request'},400);
  try{
   const u=await login(body.email.trim(),body.password);
   if(!safeUser(u))return respond({error:'session_unavailable'},503);
   return respond({user:safeUser(u)});
  }catch(err){
   const msg=String(err?.message||'').toLowerCase(),code=Number(err?.status||0);
   if(/not confirmed|unconfirmed|not verified|unverified|email.*confirm/.test(msg))return respond({error:'email_not_confirmed'},400);
   if(code===429||/rate limit|too many/.test(msg))return respond({error:'rate_limited'},429);
   if([400,401,422].includes(code)||/credential|invalid grant|invalid_grant|invalid password|invalid email|invalid login|user not found/.test(msg))return respond({error:'invalid_credentials'},401);
   if(code===403)return respond({error:'login_refused'},403);
   if(code===404||err?.name==='MissingIdentityError')return respond({error:'identity_unavailable'},503);
   console.error('Identity login failed',err?.name,code||'no-status');
   return respond({error:'identity_unavailable'},503);
  }
 }catch(err){console.error('Identity session failed',err?.name);return respond({error:'session_unavailable'},503)}
}
