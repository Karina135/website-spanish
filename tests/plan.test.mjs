import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const files=['lessons.js','placement.js','plan.js','audio-manifest.js','voice.js','app.js'];
const src=(await Promise.all(files.map(f=>fs.readFile(new URL('../public/'+f,import.meta.url),'utf8')))).join('\n');
function appMock(){
 const storage=new Map(),elements=new Map(),handlers={},synth={getVoices:()=>[{lang:'ru-RU',name:'Default Russian',voiceURI:'ru'},{lang:'es-MX',name:'Google español',voiceURI:'mx'},{lang:'es-ES',name:'Traditional Spanish',voiceURI:'old'},{lang:'es-ES',name:'Spanish Natural',voiceURI:'natural'}],addEventListener(){},cancel(){},speak(u){this.last=u}};
 function el(k){if(!elements.has(k))elements.set(k,{value:'',innerHTML:'',textContent:'',style:{},classList:{add(){},remove(){},toggle(){}},dataset:{}});return elements.get(k)}
 const document={body:el('body'),documentElement:el('html'),querySelector:el,querySelectorAll:()=>[],addEventListener:(name,fn)=>handlers[name]=fn};
 const window={scrollTo(){},speechSynthesis:synth};
 const audioClips=[];class Audio{constructor(src){this.src=src;audioClips.push(this)}play(){this.played=true;return Promise.resolve()}pause(){this.paused=true}};const context=vm.createContext({document,window,Audio,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},console,Date,speechSynthesis:synth,SpeechSynthesisUtterance:class{constructor(text){this.text=text}},setTimeout:()=>1,clearTimeout(){},confirm:()=>true});
 vm.runInContext(src,context);
 return{context,el,storage,synth,audioClips,run:s=>vm.runInContext(s,context),api:window.studyApp}
}
test('December plan, seasonal lessons, and custom lesson data survive app hydration',()=>{
 const m=appMock();
 assert.match(m.el('#app').innerHTML,/Мой декабрь/);
 m.run("go('plan')");
 assert.equal((m.el('#app').innerHTML.match(/data-december=/g)||[]).length,15);
 m.run("planChange({dataset:{december:'2026-12-17'},checked:true})");
 assert.equal(JSON.stringify(m.api.read().decemberDone),'["2026-12-17"]');
 m.run("planClick({customNew:'1'})");
 m.el('#custom-title').value='Mi viaje';m.el('#custom-date').value='2027-01-05';m.el('#custom-content').value='Viajar';m.el('#custom-examples').value='Hola | Привет';m.el('#custom-task').value='Escribe';
 m.run("planClick({customSave:'1'})");
 const id=m.api.read().customLessons[0].id;
 m.run("planInput({dataset:{customWriting:"+JSON.stringify(id)+"},value:'Hola'});planClick({customComplete:"+JSON.stringify(id)+"})");
 m.run("planClick({winter:'greetings'});planInput({dataset:{seasonWriting:'greetings'},value:'¡Felices fiestas!'});planClick({winterComplete:'greetings'})");
 const data=m.api.read();assert.equal(data.customLessons[0].done,true);assert.equal(data.customLessons[0].answer,'Hola');assert.equal(data.writing['winter-greetings'],'¡Felices fiestas!');assert.equal(data.seasonalDone[0],'greetings');
 const stored=JSON.parse(m.storage.get('mi-espanol-karisha-v1'));
 assert.equal(stored.customLessons[0].id,id);
 m.api.replace(stored);assert.equal(m.api.read().customLessons[0].answer,'Hola');
 m.run("go('plan')");assert.match(m.el('#app').innerHTML,/Mi viaje/);m.run("go('chart')");assert.match(m.el('#app').innerHTML,/Дополнительный прогресс/);m.run("go('words')");assert.match(m.el('#app').innerHTML,/Новогодняя лексика/);
});
test('Fixed Spanish MP3 plays without a system voice, stop cancels it and all built-ins have audio',()=>{
 const m=appMock();m.run("go('audio');speak('Hola, me llamo Karina. Estoy aprendiendo español. ¡Felices fiestas!')");
 assert.match(m.el('#app').innerHTML,/Español de España/);assert.doesNotMatch(m.el('#app').innerHTML,/voice-locale/);
 assert.equal(m.audioClips.length,1);assert.match(m.audioClips[0].src,/^\/audio\/[a-f0-9]+\.mp3$/);assert.equal(m.audioClips[0].played,true);
 m.run("stopVoice()");assert.equal(m.audioClips[0].paused,true);
 assert.equal(m.run("[...lessons.flatMap(l=>[...l.examples,...l.words].map(x=>x[0])),...winterLessons.flatMap(l=>[...l.examples,...l.words].map(x=>x[0])),...phrases.map(x=>x[0]),...dialogues.flatMap(d=>d[1].map(x=>x[0]))].every(p=>Object.hasOwn(spanishAudio,p.trim().normalize('NFC')))"),true);
 assert.equal(m.run("speak('Frase nueva sin grabación.')"),false);
});
