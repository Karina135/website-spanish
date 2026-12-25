import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import vm from 'node:vm';
const source=(await fs.readFile(new URL('../netlify/functions/session.mjs',import.meta.url),'utf8')).replace(/^import .*;\s*$/m,'').replace('export default async function handler','async function handler');
let active=null,attempts=0;
const ctx={Response, console:{error(){}},getUser:async()=>active,refreshSession:async()=>null,logout:async()=>{active=null},verifyRequestOrigin:req=>{if(req.headers.get('origin')!==new URL(req.url).origin)throw Error()},login:async(email,password)=>{attempts++;if(password==='bad')throw Object.assign(new Error('invalid_grant'),{status:400});if(password==='unconfirmed')throw Object.assign(new Error('Email not confirmed'),{status:400});return active={id:'one',email,metadata:'never return'}}};
const handler=vm.runInNewContext(source+'\nhandler',ctx);
const post=(origin,body)=>new Request('https://example.test/.netlify/functions/session',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});
test('Session endpoint requires same origin and returns verified minimal user only',async()=>{
 active=null;let res=await handler(post('https://other.test',{action:'login',email:'test@example.test',password:'good'}));assert.equal(res.status,403);assert.equal(attempts,0);
 res=await handler(post('https://example.test',{action:'login',email:'test@example.test',password:'bad'}));assert.equal(res.status,401);assert.equal((await res.json()).error,'invalid_credentials');
 res=await handler(post('https://example.test',{action:'login',email:'test@example.test',password:'unconfirmed'}));assert.equal((await res.json()).error,'email_not_confirmed');
 res=await handler(post('https://example.test',{action:'login',email:'test@example.test',password:'good'}));assert.equal(res.status,200);assert.deepEqual(await res.json(),{user:{id:'one',email:'test@example.test'}});
 res=await handler(new Request('https://example.test/.netlify/functions/session'));assert.equal((await res.json()).user.id,'one');
 res=await handler(post('https://example.test',{action:'logout'}));assert.deepEqual(await res.json(),{user:null});
});
