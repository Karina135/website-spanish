/* Fixed voice, recorded ahead of time with Piper es_ES-sharvard-medium, speaker F.
   The built-in course never depends on installed system speech voices. */
const voiceSample='Hola, me llamo Karina. Estoy aprendiendo español. ¡Felices fiestas!';
let currentAudio=null, voiceSequence=0;
function voiceStatus(message){const node=document.querySelector('#voice-status');if(node)node.textContent=message;}
function stopVoice(){voiceSequence++;if(currentAudio){currentAudio.pause();currentAudio=null;}voiceStatus('Готово к прослушиванию.');}
function speak(text){
 const phrase=String(text??'').trim().normalize('NFC');
 const filename=spanishAudio[phrase];
 if(!filename){toast('Для этого нового примера аудиозапись пока не добавлена.');return false;}
 stopVoice();const id=voiceSequence;
 const clip=new Audio('/audio/'+filename);currentAudio=clip;clip.preload='auto';
 clip.onplaying=()=>{if(id===voiceSequence)voiceStatus('Воспроизводится…');};
 clip.onended=()=>{if(id===voiceSequence){currentAudio=null;voiceStatus('Готово к прослушиванию.');}};
 const fail=()=>{if(id===voiceSequence&&currentAudio===clip){currentAudio=null;voiceStatus('Не удалось загрузить аудио. Повтори попытку.');toast('Не удалось воспроизвести запись. Проверь подключение к интернету.');}};
 clip.onerror=fail;voiceStatus('Загрузка записи…');
 try{const result=clip.play();if(result?.catch)result.catch(fail);}catch{fail();}
 return true;
}
function audioPage(){return heading('Озвучка','Один понятный испанский голос для занятий.')+
 '<section class="panel voice-panel"><h2>Español de España</h2><p class="theory">Женский голос с произношением Испании и комфортным учебным темпом. Аудиозаписи уже встроены в курс: ничего устанавливать не нужно.</p><div class="example voice-example"><div><b>Hola, me llamo Karina. Estoy aprendiendo español. ¡Felices fiestas!</b><small>Привет, меня зовут Карина. Я изучаю испанский. Счастливых праздников!</small></div></div><p class="notehint" id="voice-status" role="status" aria-live="polite">'+(currentAudio?'Воспроизводится…':'Готово к прослушиванию.')+'</p><div class="rowbuttons"><button class="btn" data-say="'+esc(voiceSample)+'">Послушать пример</button><button class="btn secondary" data-voice-stop="1">Остановить</button></div></section>'+
 '<section class="panel" style="margin-top:16px"><h2>Слушай в каждом уроке</h2><p class="theory">Нажимай на значок динамика рядом со словами и фразами. Все основные и новогодние уроки, словарь, карточки и диалоги озвучены.</p><button class="btn secondary" data-nav="words">Открыть словарь</button></section>'}
function audioChange(){return false;}
