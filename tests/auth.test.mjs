import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const src=(await fs.readFile(new URL('../auth-client.mjs',import.meta.url),'utf8')).replace(/^import .*;\s*$/m,'');
function mock(hash='',error=null,callbackResult=null){
  const elements=new Map(), calls=[], data=new Map();
  const el=key=>{if(!elements.has(key))elements.set(key,{value:'',open:false,showModal(){this.open=true},close(){this.open=false}});return elements.get(key)};
  const u={id:'customer',email:'test@example.com'};
  let active=null;
  const localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const app={initial:()=>({}),replace(){},saveLocal(){},storageKey(){},read:()=>({})};
  const ctx={window:{studyApp:app,addEventListener(){}},document:{querySelector:el,addEventListener(){}},location:{hash,pathname:'/',search:''},history:{state:null,replaceState(){calls.push('clearHash')}},URLSearchParams,localStorage,setTimeout,clearTimeout,console,confirm:()=>false, getUser:async()=>active,login:async(email,password)=>{calls.push(['login',email,password]);if(error)throw error;return active=u},signup:async()=>u,logout:async()=>{},handleAuthCallback:async()=>{if(callbackResult)active=u;return callbackResult?{type:callbackResult,user:u}:null},acceptInvite:async(token,password)=>{calls.push(['invite',token,password]);return active=u},recoverPassword:async(token,password)=>{calls.push(['recover',token,password]);return active=u},requestPasswordRecovery:async(email)=>{calls.push(['request',email])},hydrateSession:async()=>active,getSettings:async()=>({disableSignup:false}),fetch:async(url,options)=>{if(url.includes('/session')){if(options?.method==='POST'){const b=JSON.parse(options.body);if(b.action==='login'){calls.push(['login',b.email,b.password]);if(error){return {ok:false,status:error.status||400,json:async()=>({error:error.message})}}active=u;}else if(b.action==='logout')active=null;}return {ok:true,json:async()=>({user:active})}}return {ok:true,json:async()=>({user:u,state:null,etag:null})}}};
  vm.runInNewContext(src,ctx);
  return {el,calls};
}
test('invitation and recovery set new password before opening account',async()=>{
  for(const [hash,kind] of [['#invite_token=sample','invite'],['#recovery_token=sample','recover']]){
    const {el,calls}=mock(hash);
    assert.equal(el('#account-dialog').open,true);
    assert.equal(el('#account-email').hidden,true);
    el('#account-password').value='testpassword';
    await el('#account-form').onsubmit({preventDefault(){}});
    assert.deepEqual(calls[0],[kind,'sample','testpassword']);
    assert.deepEqual(calls.find(c=>Array.isArray(c)&&c[0]==='login'),['login','test@example.com','testpassword']);
    assert.equal(el('#account-dialog').open,false);
    assert.equal(el('#account-button').textContent,'Аккаунт');
  }
});
test('password recovery request and meaningful login error',async()=>{
  const {el,calls}=mock('',{name:'AuthError',status:400,message:'Email not confirmed'});
  await new Promise(r=>setImmediate(r));
  el('#account-email').value='test@example.com';
  el('#account-password').value='badpassword';
  await el('#account-form').onsubmit({preventDefault(){}});
  assert.match(el('#account-message').textContent,/не подтверждена/);
  el('#account-forgot').onclick();
  assert.equal(el('#account-password').hidden,true);
  await el('#account-form').onsubmit({preventDefault(){}});
  assert.deepEqual(calls.find(c=>Array.isArray(c)&&c[0]==='request'),['request','test@example.com']);
  assert.match(el('#account-message').textContent,/придёт ссылка/);
});

test('confirmation callback confirms account and opens an authenticated session',async()=>{
  const {el}=mock('#confirmation_token=sample',null,'confirmation');
  await new Promise(r=>setImmediate(r));
  assert.equal(el('#account-button').textContent,'Аккаунт');
  assert.match(el('#account-message').textContent,/Почта подтверждена/);
  assert.equal(el('#sync-status').textContent,'В облаке');
});
test('expired confirmation links are not mislabelled as missing confirmation',async()=>{
  const {el}=mock('',{name:'AuthError',status:400,message:'confirmation token expired'});
  await new Promise(r=>setImmediate(r));
  el('#account-email').value='test@example.com';el('#account-password').value='wrong';
  await el('#account-form').onsubmit({preventDefault(){}});
  assert.match(el('#account-message').textContent,/истекла/);
});
