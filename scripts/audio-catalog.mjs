import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('public/lessons.js','utf8')+'\n'+fs.readFileSync('public/plan.js','utf8');
const app=fs.readFileSync('public/app.js','utf8');
const phrases=app.match(/const phrases=\[.*?\];/s)[0],dialogues=app.match(/const dialogues=\[.*?\];/s)[0];
const texts=vm.runInNewContext(source+'\n'+phrases+'\n'+dialogues+`\n[...new Set([...lessons.flatMap(l=>[...l.examples,...l.words].map(x=>x[0])),...winterLessons.flatMap(l=>[...l.examples,...l.words].map(x=>x[0])),...phrases.map(x=>x[0]),...dialogues.flatMap(d=>d[1].map(x=>x[0])), 'Hola, me llamo Karina. Estoy aprendiendo español. ¡Felices fiestas!'].map(x=>x.trim().normalize('NFC')).filter(Boolean))]`);
console.log(JSON.stringify(texts));
