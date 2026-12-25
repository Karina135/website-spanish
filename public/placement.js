// Independent placement questions, one per course topic. The first option is the answer key.
const placementQuestions=[
["Как ответить на «Mucho gusto»?","Igualmente.","Hasta mañana.","No tengo."],
["В каком слове ударение обозначено графически?","música","amigo","casa"],
["Выбери правильную форму «красные дома».","las casas rojas","los casas rojos","la casas roja"],
["Mi hermana ___ médica, pero hoy ___ cansada.","es / está","está / es","tiene / está"],
["Elena y yo ___ en una oficina.","trabajamos","trabajan","trabajo"],
["Mis amigos ___ en Barcelona.","viven","vivimos","vive"],
["___ no vienes hoy? — Porque tengo trabajo.","¿Por qué","¿Dónde","¿Cuándo"],
["Cada mañana Ana ___ a las siete.","se levanta","te levanta","levantan"],
["В ресторане ты хочешь попросить меню.","La carta, por favor.","La llave, por favor.","La estación, por favor."],
["En esta calle ___ una farmacia. La farmacia ___ cerca.","hay / está","está / hay","es / hay"],
["Что означает «El sábado vamos a visitar a mi abuela»?","В субботу мы собираемся навестить бабушку.","В субботу мы навещали бабушку.","Бабушка посетит нас в субботу."],
["No entiendo. ¿___ repetirlo, por favor?","Puede","Necesita","Tengo"],
["Esta semana ___ tres películas.","he visto","he veído","has visto"],
["El año pasado nosotros ___ a México.","viajamos","viajaron","viajábamos mañana"],
["De pequeña, Marta ___ al parque todos los días.","iba","fue","va"],
["Mientras yo ___, sonó el teléfono.","cocinaba","cociné mañana","cocinaré"],
["A Carlos le ___ las novelas, pero prefiere la poesía.","gustan","gusta","gusto"],
["Este tren es ___ rápido que el autobús.","más","tan","mucho de"],
["Tengo un examen mañana. ___ estudiar esta noche.","Tengo que","Tengo de","Soy que"],
["¿Has visto a Paula? — Sí, ___ vi ayer.","la","le doy","lo"],
["Lee: «Trabajo por mi cuenta. Ayer tuve dos reuniones y mañana entregaré un diseño». ¿Qué hizo ayer?","Tuvo dos reuniones.","Entregó un diseño.","Empezó a trabajar por su cuenta."],
["В магазине обувь мала. Что ты скажешь?","¿Tiene una talla más grande?","¿Tiene una cuenta más grande?","¿Cuánto cuesta el hotel?"],
["No tenía mucho tiempo, ___ terminé el trabajo.","pero","porque","también de"],
["Lee: «El viernes perdí el tren porque salí tarde. Mañana voy a salir antes». ¿Por qué perdió el tren?","Porque salió tarde.","Porque el tren salió mañana.","Porque llegó demasiado pronto."]
];
const placementOrder=i=>[[1,3,2],[2,1,3],[3,2,1]][i%3];
const validAttempt=a=>a&&Array.isArray(a.answers)&&a.answers.length===24&&a.answers.every(x=>x===null||[0,1,2,3].includes(x));
function placementSummary(answers){
  const correct=answers.filter(x=>x===1).length, a1=answers.slice(0,12).filter(x=>x===1).length,a2=answers.slice(12).filter(x=>x===1).length;
  const foundation=answers.slice(0,6).filter(x=>x===1).length;
  const level=foundation<4||a1<7?'Начальный (A0–A1)':a1<10?'A1 в процессе':a2<9?'Уверенная база A1':'Ориентир A2';
  const weak=answers.map((x,i)=>x!==1?i:null).filter(x=>x!==null);
  return {correct,a1,a2,foundation,level,weak,skipped:answers.filter(x=>x===0).length};
}
function validResult(){return validAttempt(state.placement)&&state.placement.answers.every(x=>x!==null)}
function recommendationIds(){
  if(!validResult())return [];
  const result=state.placement,weak=placementSummary(result.answers).weak,reviewed=Array.isArray(result.reviewed)?result.reviewed:[];
  if(weak.length)return weak.filter(i=>!reviewed.includes(i));
  return [23].filter(i=>!reviewed.includes(i));
}
function recommendationPanel(){
  if(!validResult())return '<section class="panel placement-panel"><div><p class="eyebrow">PRUEBA DE NIVEL</p><h2>С какого урока начать?</h2><p class="muted">Пройди 24 вопроса без подсказок. Подберу темы по твоим ответам, не меняя уже пройденные уроки.</p></div><button class="btn" data-nav="level">'+(validAttempt(state.placementDraft)?'Продолжить тест':'Определить мой уровень')+'</button></section>';
  const summary=placementSummary(state.placement.answers),ids=recommendationIds();
  return '<section class="panel personal-panel"><div class="sectionhead"><div><p class="eyebrow">TU RUTA PERSONAL</p><h2>Твой персональный маршрут</h2><p class="muted" style="margin:0">'+esc(summary.level)+' · '+summary.correct+'/24 правильных ответа</p></div><button class="btn secondary" data-nav="level">Результаты</button></div>'+(ids.length?'<div class="recommend-list">'+ids.slice(0,3).map((id,i)=>'<button class="lessonrow" data-lesson="'+id+'"><span class="num">'+String(id+1).padStart(2,'0')+'</span><span class="lessontext"><b>'+esc(lessons[id].title)+'</b><small style="display:block">'+(state.completed.includes(id)?'Повтори тему':'Рекомендуем изучить')+'</small></span><span class="check">Открыть</span></button>').join('')+'</div><button class="textlink" style="margin-top:12px;padding:0" data-nav="level">Весь персональный план ('+ids.length+')</button>':'<p class="muted">Все рекомендации отработаны. Продолжай курс или пройди тест заново.</p>')+'</section>';
}
function placementPage(){
  const draft=state.placementDraft,result=state.placement;
  if(validAttempt(draft)){
    let index=Math.min(23,Math.max(0,Number(draft.index)||0)),q=placementQuestions[index],answer=draft.answers[index],answered=draft.answers.filter(x=>x!==null).length;
    return heading('Тест на уровень','Выбирай ответ самостоятельно. Если не знаешь, так и отметь: это поможет подобрать уроки.')+
    '<section class="panel placement-test"><div class="sectionhead"><span class="muted">Вопрос '+(index+1)+' из 24</span><span class="pill">'+answered+'/24 отвечено</span></div>'+bar(answered/24*100)+
    '<div class="question-body"><p class="eyebrow">PRUEBA DE NIVEL · '+(index<12?'A1':'A2')+'</p><h2>'+esc(q[0])+'</h2><div class="options">'+placementOrder(index).map(j=>'<button class="option placement-option '+(answer===j?'selected':'')+'" data-pl-answer="'+j+'" aria-pressed="'+(answer===j)+'">'+esc(q[j])+'</button>').join('')+'<button class="option placement-option '+(answer===0?'selected':'')+'" data-pl-answer="0" aria-pressed="'+(answer===0)+'">Не знаю / пропустить</button></div></div>'+
    '<div class="placement-controls"><button class="btn secondary" data-pl-prev="1" '+(index===0?'disabled':'')+'>Предыдущий</button><button class="btn" data-pl-next="1" '+(answer===null?'disabled':'')+'>'+(index===23?'Получить результат':'Следующий вопрос')+'</button></div><p class="notehint" style="margin-top:14px">Ответы сохраняются автоматически. Правильные ответы появятся после окончания теста.</p></section>';
  }
  if(validResult()){
    const s=placementSummary(result.answers),ids=recommendationIds(),allWeak=s.weak.length?s.weak:[23];
    return heading('Твой результат','Диагностика грамматики, лексики и понимания коротких текстов. Это ориентир, не официальный экзамен CEFR.')+
    '<div class="placement-result"><div><p class="eyebrow">RESULTADO</p><h1>'+esc(s.level)+'</h1><p>'+s.correct+' правильных из 24 · '+s.skipped+' пропущено</p></div><div class="score-circle" style="--score:'+Math.round(s.correct/24*100)+'%"><strong>'+Math.round(s.correct/24*100)+'%</strong></div></div>'+
    '<div class="reportgrid"><section class="panel"><h2>База A1</h2><p class="muted">'+s.a1+' из 12 вопросов</p>'+bar(s.a1/12*100)+'</section><section class="panel"><h2>Темы A2</h2><p class="muted">'+s.a2+' из 12 вопросов</p>'+bar(s.a2/12*100)+'</section></div>'+
    '<section class="panel personal-panel"><div class="sectionhead"><h2>Персональные уроки</h2><span class="pill">'+(allWeak.length-ids.length)+' / '+allWeak.length+' отработано</span></div><p class="muted">'+(s.weak.length?'Я собрала темы, в которых были ошибки или пропуски. Начни с первых в списке.':'Ты ответила на всё правильно. Закрепи материал итоговой практикой и проверь устную речь.')+'</p><div class="recommend-list">'+allWeak.map(id=>'<button class="lessonrow" data-lesson="'+id+'"><span class="num">'+String(id+1).padStart(2,'0')+'</span><span class="lessontext"><b>'+esc(lessons[id].title)+'</b><small style="display:block">'+(!ids.includes(id)?'Отработано':state.completed.includes(id)?'Повторить пройденный урок':'Изучить урок')+'</small></span><span class="check">'+(!ids.includes(id)?'✓':'Открыть')+'</span></button>').join('')+'</div></section>'+
    '<section class="panel personal-panel"><h2>Разбор ответов</h2>'+placementQuestions.map((q,i)=>'<details class="result-item"><summary><span class="'+(result.answers[i]===1?'passed':'missed')+'">'+(result.answers[i]===1?'✓':result.answers[i]===0?'–':'×')+'</span> '+esc(q[0])+'</summary><p class="muted">Твой ответ: '+esc(result.answers[i]===0?'Не знаю':q[result.answers[i]])+'</p><p>Правильно: <b>'+esc(q[1])+'</b></p><button class="textlink" data-lesson="'+i+'">Разобрать тему в уроке</button></details>').join('')+'</section>'+
    '<div class="rowbuttons"><button class="btn" data-pl-start="1">Пройти тест заново</button><button class="btn secondary" data-nav="home">К моему плану</button></div>';
  }
  return heading('Тест на уровень','Узнай, что ты уже умеешь, и с чего лучше начинать курс.')+'<section class="panel placement-intro"><div class="placement-icon">¿?</div><h2>Проверим твой испанский</h2><p class="theory">24 вопроса от базового A1 до тем A2: грамматика, словарь и понимание текста. За 10–15 минут ты получишь персональную последовательность уроков по темам, где пока есть пробелы.</p><div class="test-facts"><span>24 вопроса</span><span>10–15 минут</span><span>A1–A2</span></div><p class="notehint">Тест не оценивает аудирование и разговорную речь. Не пользуйся переводчиком; можно выбрать «Не знаю». Уже пройденные уроки не удаляются.</p><button class="btn" data-pl-start="1">Начать тест</button></section>';
}
function placementClick(d){
  if(d.plStart){state.placementDraft={answers:Array(24).fill(null),index:0};save();go('level');return true}
  if(d.plAnswer!==undefined&&validAttempt(state.placementDraft)){let a=state.placementDraft;a.answers[a.index]=Number(d.plAnswer);save();render();return true}
  if(d.plPrev&&validAttempt(state.placementDraft)){state.placementDraft.index=Math.max(0,state.placementDraft.index-1);save();render();return true}
  if(d.plNext&&validAttempt(state.placementDraft)){let a=state.placementDraft;if(a.answers[a.index]===null)return true;if(a.index<23){a.index++;save();render();window.scrollTo({top:0,behavior:'instant'})}else if(a.answers.every(x=>x!==null)){state.placement={answers:[...a.answers],date:today,reviewed:[]};state.placementDraft=null;log();go('level')}return true}
  if(d.plReview!==undefined&&validResult()){const id=+d.plReview;if(!state.placement.reviewed.includes(id))state.placement.reviewed.push(id);log();render();toast('Тема отмечена как отработанная');return true}
  return false;
}
function recordPlacementReview(id){if(validResult()&&recommendationIds().includes(id)){state.placement.reviewed??=[];state.placement.reviewed.push(id)}}
function themeApply(){
  const t=['light','dark','spain'].includes(state.theme)?state.theme:'light';document.documentElement.dataset.theme=t;
  const select=$('#theme-select');if(select)select.value=t;
  document.querySelector('meta[name=theme-color]').content=t==='dark'?'#192023':t==='spain'?'#faf5eb':'#f3f5f2';
}
