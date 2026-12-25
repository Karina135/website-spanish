import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';

test('Progress API: authentication, isolation, validation, conflict protection', async()=>{
  const db=new Map();let user=null,sequence=0,originAllowed=true;
  const getUser=async()=>user;
  const verifyRequestOrigin=()=>{if(!originAllowed)throw Error()};
  const getStore=()=>({
    getWithMetadata:async key=>db.get(key)||null,
    setJSON:async(key,data,opts)=>{
      const prior=db.get(key);
      if((opts.onlyIfNew&&prior)||(opts.onlyIfMatch&&prior?.etag!==opts.onlyIfMatch))return{modified:false};
      const etag=String(++sequence);db.set(key,{data:structuredClone(data),etag});return{modified:true,etag}
    }
  });
  const source=(await fs.readFile(new URL('../netlify/functions/progress.mjs',import.meta.url),'utf8')).replace(/^import .*;\s*$/gm,'').replace('export default async function handler','async function handler');
  const handler=vm.runInNewContext(source+'\nhandler',{Response,getUser,verifyRequestOrigin,getStore,console});
  const request=(method='GET',body)=>handler(new Request('https://example.netlify.app/.netlify/functions/progress',{method,...(body?{body:JSON.stringify(body),headers:{'Content-Type':'application/json'}}:{})}));
  const state={completed:[1,3],known:['hola'],reviews:{hola:{due:'2026-12-10'}},days:{'2026-12-09':[1]},notes:[{title:'Test'}],answers:{1:{0:1}},writing:{1:'Hola'},theme:'spain',placement:{answers:[1]},placementDraft:null,planStart:'2026-12-17',decemberDone:['2026-12-17'],seasonalDone:['winter'],audioPrefs:{locale:'es-ES',rate:0.9,voiceURI:''},customLessons:[{id:'lesson-1',title:'Viajes',date:'2027-01-05',content:'Voy a viajar',examples:'Hola | Привет',task:'Practicar',answer:'Hola',done:false,updated:100}]};
  assert.equal((await request()).status,401);
  user={id:'alice',email:'alice@example.com'};
  assert.equal((await (await request()).json()).state,null);
  let result=await request('PUT',{state,etag:null});assert.equal(result.status,200);let etag=(await result.json()).etag;
  const fetched=await(await request()).json();assert.deepEqual(fetched.state,state);
  assert.equal((await request('PUT',{state,etag:null})).status,409);
  const next={...state,theme:'dark'};
  assert.equal((await request('PUT',{state:next,etag})).status,200);
  assert.equal((await(await request()).json()).state.theme,'dark');
  originAllowed=false;assert.equal((await request('PUT',{state,etag})).status,403);originAllowed=true;
  assert.equal((await request('PUT',{state:{},etag:null})).status,400);
  assert.equal((await request('PUT',{state:{...state,seasonalDone:['bad']},etag:null})).status,400);
  assert.equal((await request('PUT',{state:{...state,audioPrefs:{locale:'ru-RU',rate:1,voiceURI:''}},etag:null})).status,400);
  assert.equal((await request('PUT',{state:{...state,customLessons:[{title:'bad'}]},etag:null})).status,400);
  user={id:'bob',email:'bob@example.com'};
  assert.equal((await(await request()).json()).state,null);
  assert.equal((await request('PUT',{state,etag:null})).status,200);
  user={id:'alice',email:'alice@example.com'};assert.equal((await(await request()).json()).state.theme,'dark');
});
