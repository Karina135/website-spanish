import { getUser, login, signup, logout, handleAuthCallback, acceptInvite, requestPasswordRecovery, recoverPassword, getSettings, hydrateSession } from '@netlify/identity';
const app=window.studyApp, endpoint='/.netlify/functions/progress', sessionEndpoint='/.netlify/functions/session';
const button=document.querySelector('#account-button'), status=document.querySelector('#sync-status'), dialog=document.querySelector('#account-dialog'), form=document.querySelector('#account-form'), message=document.querySelector('#account-message'), email=document.querySelector('#account-email'), password=document.querySelector('#account-password'), submit=document.querySelector('#account-submit'), switchMode=document.querySelector('#account-switch'), logoutBtn=document.querySelector('#account-logout'), retryBtn=document.querySelector('#account-retry');
const guestKey='mi-espanol-karisha-v1';
let user=null,mode='login',inviteToken=null,recoveryToken=null,etag=null,loaded=false,dirty=false,busy=false,timer,revision=0,conflict=false,transitioning=false,retryDelay=2000,retryTimer=null;
const cacheKey=id=>guestKey+':account:'+id;
const metaKey=id=>cacheKey(id)+':sync';
const readJSON=key=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}};
const setJSON=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}};
const setStatus=txt=>{
  const compact=txt==='В облаке'?'В облаке':/конфликт/i.test(txt)?'Конфликт':/синхронизац|сохранение|загрузка/i.test(txt)&&!/локально|устройстве|недоступ/i.test(txt)?'Синхронизация':/недоступ/i.test(txt)?'Нет связи':/локально|устройстве/i.test(txt)?'Локально':txt;
  status.textContent=compact;status.title=txt;status.setAttribute?.('aria-label',txt);
  status.dataset&&(status.dataset.state=compact==='В облаке'?'synced':compact==='Нет связи'||compact==='Конфликт'?'error':'local');
};
const setMessage=(txt)=>message.textContent=txt;
const forgot=document.querySelector('#account-forgot'), passwordLabel=document.querySelector('label[for=account-password]'), showPassword=document.querySelector('#show-password'), showPasswordLabel=document.querySelector('#show-password-label'), externalLink=document.querySelector('#account-external');
let identitySettings=null;
showPassword.onchange=()=>{password.type=showPassword.checked?'text':'password'};
function resetPasswordVisibility(){showPassword.checked=false;password.type='password';}
const revealStandalone=()=>{externalLink.hidden=false;};
const clearHash=()=>history.replaceState(history.state,'',location.pathname+location.search);
const updateUI=()=>{
  const tokenFlow=!!(inviteToken||recoveryToken), resetRequest=mode==='reset-request';
  button.textContent=user?'Аккаунт':'Войти';
  document.querySelector('#account-title').textContent=user?'Мой аккаунт':inviteToken?'Создать пароль':recoveryToken?'Новый пароль':resetRequest?'Восстановление пароля':mode==='signup'?'Регистрация':'Вход в аккаунт';
  document.querySelector('#account-info').textContent=user?user.email||'Вы вошли в аккаунт':tokenFlow?'Придумай новый пароль (не менее 8 символов).':resetRequest?'Введи email своего аккаунта.':'Войди в аккаунт Mi Español. Это отдельный аккаунт, не пароль от Netlify.';
  form.hidden=!!user;logoutBtn.hidden=!user;retryBtn.hidden=!user;switchMode.hidden=!!user||tokenFlow||(identitySettings?.disableSignup&&mode==='login');
  forgot.hidden=!!user||tokenFlow||mode!=='login';
  email.hidden=tokenFlow;email.required=!tokenFlow;document.querySelector('label[for=account-email]').hidden=tokenFlow;
  password.hidden=resetRequest;passwordLabel.hidden=resetRequest;showPasswordLabel.hidden=resetRequest||!!user;password.required=!resetRequest;resetPasswordVisibility();
  password.minLength=tokenFlow||mode==='signup'?8:1;
  password.autocomplete=tokenFlow||mode==='signup'?'new-password':'current-password';
  submit.textContent=inviteToken?'Принять приглашение':recoveryToken?'Сохранить пароль':resetRequest?'Отправить письмо':mode==='signup'?'Создать аккаунт':'Войти';
  switchMode.textContent=mode!=='login'?'Вернуться ко входу':'Нет аккаунта? Зарегистрироваться';
};
function authError(e){
  const msg=String(e?.message||'').toLowerCase(), code=Number(e?.status||0);
  if(msg==='session_cookie_missing'){revealStandalone();return 'Вход выполнен, но встроенный браузер блокирует сохранение сессии. Открой платформу в отдельной вкладке и войди там.'}
  if(msg==='email_not_confirmed')return 'Почта ещё не подтверждена. Открой письмо регистрации от Netlify или нажми «Забыли пароль?». Проверь папку Спам.';
  if(msg==='invalid_credentials')return 'Email или пароль аккаунта Mi Español неверные. Если раньше не регистрировалась на платформе, выбери «Зарегистрироваться». Если аккаунт уже есть, нажми «Забыли пароль?».';
  if(msg==='login_refused')return 'Netlify не разрешил вход. Проверь, подтверждён ли email, или воспользуйся восстановлением пароля.';
  if(msg==='origin_refused'){revealStandalone();return 'Встроенный браузер не пропустил защищённый запрос. Открой платформу в отдельной вкладке.';}
  if(e?.name==='MissingIdentityError'||code===404)return 'Сервис Identity недоступен на этом адресе. Открой основной сайт проекта на Netlify и проверь, что Identity подключена.';
  if(/expired|invalid token|token.*invalid|token.*not found|invalid.*confirmation|confirmation.*invalid|otp.*expired/.test(msg)||((inviteToken||recoveryToken)&&[400,401,403,422].includes(code)))return 'Ссылка недействительна или истекла. Запроси новое приглашение или письмо для восстановления.';
  if(/not confirmed|unconfirmed|not verified|unverified|email.*confirm/.test(msg))return 'Почта ещё не подтверждена. Открой последнее письмо Netlify на этом же сайте или восстанови пароль. Проверь папку «Спам».';
  if(/already|registered|exists/.test(msg))return 'Такой аккаунт уже есть. Войди или нажми «Забыли пароль?».';
  if(code===429)return 'Слишком много попыток. Подожди и попробуй позже.';
  if(/network|failed to fetch|fetch failed|timed out|timeout|identity_unavailable|session_unavailable/.test(msg)||code>=500)return 'Сервис входа временно недоступен. Проверь интернет и повтори попытку.';
  if(/password.*(short|weak|least)|minimum/.test(msg))return 'Пароль слишком короткий. Придумай пароль не менее 8 символов.';
  if(/[a-z]*credential|invalid grant|invalid_grant|invalid login|invalid email|invalid password/.test(msg)||[400,401,403,422].includes(code))return 'Неверный email или пароль либо пароль ещё не установлен. Воспользуйся восстановлением пароля.';
  return 'Не удалось выполнить действие'+(code?' (код '+code+')':'')+'. Проверь адрес сайта и настройки Identity.';
}
async function sessionRequest(action,body={}){
  const res=await fetch(sessionEndpoint,{method:action?'POST':'GET',credentials:'same-origin',cache:'no-store',...(action?{headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body})}:{})});
  let data;try{data=await res.json()}catch{data={error:'session_unavailable'}};
  if(!res.ok){const e=new Error(data.error||'session_unavailable');e.status=res.status;throw e;}
  return data.user??null;
}
async function signIn(address,secret){
  // Login through the Netlify server so the protected account and progress use the same session.
  let signed;
  try{signed=await sessionRequest('login',{email:address,password:secret});}
  catch(e){if(e.status!==503)throw e;signed=await login(address,secret);}
  if(!signed?.id)throw new Error('session_unavailable');
  const verified=await sessionRequest();
  if(verified?.id!==signed.id){throw new Error('session_cookie_missing');}
  try{await hydrateSession();}catch{}
  return verified;
}
function persistMeta(){if(user)setJSON(metaKey(user.id),{etag,dirty,loaded});}
function scheduleRetry(){clearTimeout(retryTimer);if(!user||(!dirty&&loaded)||conflict||globalThis.navigator?.onLine===false)return;retryTimer=setTimeout(async()=>{try{if(loaded)await flush();else await fetchProgress()}catch{setStatus('Облако недоступно · локально');scheduleRetry()}},retryDelay);retryDelay=Math.min(retryDelay*2,60000)}
function markDirty(){if(!user||transitioning)return;dirty=true;revision++;persistMeta();setStatus('Сохранено на устройстве');clearTimeout(timer);timer=setTimeout(loaded?flush:()=>fetchProgress().catch(()=>{setStatus('Облако недоступно · локально');scheduleRetry()}),650)}
window.progressSync={save:markDirty};
async function request(method='GET',body){
  const res=await fetch(endpoint,{method,credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})});
  if(!res.ok){const error=new Error('HTTP '+res.status);error.code=res.status;throw error}return res.json();
}
function useState(s){app.replace(s);app.saveLocal()}
async function fetchProgress({force=false}={}){
  if(!user)return;
  const currentId=user.id;
  const remote=await request();
  if(user?.id!==currentId||remote.user?.id!==currentId)throw Error('Account mismatch');
  const local=readJSON(cacheKey(currentId)),meta=readJSON(metaKey(currentId));
  if(dirty&&local&&remote.state&&JSON.stringify(local)===JSON.stringify(remote.state)){etag=remote.etag;loaded=true;dirty=false;conflict=false;persistMeta();setStatus('В облаке');document.querySelector('#conflict-actions').hidden=true;return;}
  if(dirty&&local&&!force&&remote.etag!==etag&&remote.etag!==meta?.etag){
    conflict=true;setStatus('Конфликт копий');setMessage('На другом устройстве есть более новая облачная копия. Скачай локальную резервную копию перед выбором.');document.querySelector('#conflict-actions').hidden=false;return;
  }
  conflict=false;document.querySelector('#conflict-actions').hidden=true;
  if(dirty&&local&&!force){etag=remote.etag;loaded=true;persistMeta();await flush();return;}
  etag=remote.etag;loaded=true;dirty=false;
  if(remote.state){useState(remote.state)}
  else if(local&&!force){useState(local);dirty=true}
  else {
    const guest=readJSON(guestKey);
    const hasGuest=guest&&(guest.completed?.length||guest.known?.length||guest.notes?.length||Object.keys(guest.days||{}).length||guest.placement||Object.keys(guest.writing||{}).length||guest.customLessons?.length||guest.decemberDone?.length||guest.seasonalDone?.length||guest.placementDraft);
    if(!force&&hasGuest&&confirm('Перенести учебный прогресс этого браузера в новый аккаунт?')){useState(guest);dirty=true}
    else useState(app.initial());
  }
  persistMeta();setStatus(dirty?'Сохранение…':'В облаке');if(dirty)await flush();
}
async function flush(){
  if(!user||!dirty||!loaded||busy||conflict||transitioning)return;
  clearTimeout(timer);busy=true;let id=user.id,version=revision;
  try {
    setStatus('Синхронизация…');const snapshot=app.read();const result=await request('PUT',{state:snapshot,etag});
    if(user?.id!==id)return;etag=result.etag;dirty=revision!==version;persistMeta();setStatus(dirty?'Сохранение…':'В облаке');retryDelay=2000;clearTimeout(retryTimer);
  }catch(e){
    if(e.code===409){
      try{const remote=await request();if(remote.user?.id===id&&remote.state&&JSON.stringify(remote.state)===JSON.stringify(app.read())){etag=remote.etag;dirty=false;persistMeta();setStatus('В облаке');return}}catch{}
      conflict=true;setStatus('Конфликт копий');document.querySelector('#conflict-actions').hidden=false;setMessage('Прогресс изменён на другом устройстве. Скачай резервную копию, затем выбери, какую версию оставить.')}
    else {setStatus('Облако недоступно · локально');scheduleRetry()}
  }finally{busy=false;if(dirty&&loaded&&!conflict&&revision!==version)timer=setTimeout(flush,650)}
}
async function enter(u){
  if(!u?.id)return;
  transitioning=true;user=u;etag=null;loaded=false;dirty=false;conflict=false;revision=0;app.storageKey(cacheKey(u.id));
  const saved=readJSON(cacheKey(u.id)),meta=readJSON(metaKey(u.id));
  if(saved){useState(saved);dirty=!!meta?.dirty;etag=meta?.etag??null;}
  else app.replace(app.initial());
  transitioning=false;updateUI();setStatus('Загрузка прогресса…');
  try{await fetchProgress()}catch(e){setStatus('Облако недоступно · локально');if(e.code===401||e.code===403){revealStandalone();setMessage('Аккаунт открыт, но защищённая сессия не сохранилась. Открой платформу в отдельной вкладке и войди снова. Локальные данные сохранены.');}else setMessage('Подключение к облаку не удалось. Данные этого аккаунта сохраняются на устройстве; синхронизация повторится автоматически.');scheduleRetry()}
}
function guestMode(){clearTimeout(timer);clearTimeout(retryTimer);retryDelay=2000;user=null;loaded=false;dirty=false;conflict=false;transitioning=false;app.storageKey(guestKey);app.replace(readJSON(guestKey)||app.initial());updateUI();setStatus('Локально');document.querySelector('#conflict-actions').hidden=true;}
button.onclick=()=>{updateUI();if(!dialog.open)dialog.showModal();};
document.querySelector('#account-close').onclick=()=>dialog.close();
switchMode.onclick=()=>{mode=mode==='login'?'signup':'login';setMessage('');updateUI()};
forgot.onclick=()=>{mode='reset-request';setMessage('');updateUI()};
form.onsubmit=async e=>{
  e.preventDefault();submit.disabled=true;setMessage('Подключение…');
  try{
    let u;
    if(inviteToken||recoveryToken){
      const newPassword=password.value;
      const verified=inviteToken?await acceptInvite(inviteToken,newPassword):await recoverPassword(recoveryToken,newPassword);
      inviteToken=null;recoveryToken=null;clearHash();mode='login';
      if(verified?.email)email.value=verified.email;
      updateUI();
      // SDK v2.0.1 doesn't guarantee the nf_jwt cookie for these two flows.
      // Normal login establishes the complete Netlify browser/server session.
      try{u=await signIn(verified.email,newPassword)}
      catch(e){setMessage('Пароль установлен. Теперь войди с новым паролем. '+authError(e));return}
    }
    else if(mode==='reset-request'){await requestPasswordRecovery(email.value.trim());mode='login';updateUI();setMessage('Если аккаунт существует, на почту придёт ссылка для создания нового пароля. Проверь также спам.');return}
    else if(mode==='signup'){await signup(email.value.trim(),password.value);u=await sessionRequest();if(!u){setMessage('Подтверди email по ссылке из письма, затем войди.');password.value='';return}}
    else u=await signIn(email.value.trim(),password.value);
    password.value='';await enter(u??await sessionRequest());if(user&&loaded&&!conflict&&!dirty){setMessage('Вход выполнен. Прогресс в облаке.');dialog.close()}else if(!user)setMessage('Не удалось получить сессию. Попробуй войти снова.');
  }catch(e){setMessage(authError(e))}
  finally{submit.disabled=false;password.value='';resetPasswordVisibility()}
};
logoutBtn.onclick=async()=>{
  if(busy){setMessage('Дождись завершения синхронизации.');return}
  await flush();
  if(dirty&&!confirm('Не все данные отправлены в облако. Локальная копия останется на этом устройстве. Выйти?'))return;
  try{await sessionRequest('logout');try{await logout()}catch{}guestMode();dialog.close();setMessage('')}catch{setMessage('Не удалось выйти. Повтори попытку.')}
};
retryBtn.onclick=async()=>{retryBtn.disabled=true;try{if(conflict){setMessage('Сначала выбери копию для сохранения.');return}if(!loaded)await fetchProgress();else if(dirty)await flush();else await fetchProgress();}catch{setStatus('Облако недоступно · локально');setMessage('Не удалось синхронизировать. Попробуй позже.')}finally{retryBtn.disabled=false}};
document.querySelector('#keep-cloud').onclick=async()=>{if(!confirm('Заменить локальную копию облачной?'))return;try{await fetchProgress({force:true});setMessage('Загружена облачная копия.')}catch{setMessage('Не удалось загрузить облачную копию.')}};
document.querySelector('#keep-local').onclick=async()=>{if(!confirm('Заменить облачную копию данными этого устройства?'))return;try{const remote=await request();if(remote.user?.id!==user?.id)throw Error();etag=remote.etag;loaded=true;conflict=false;dirty=true;persistMeta();document.querySelector('#conflict-actions').hidden=true;await flush()}catch{setMessage('Не удалось отправить локальную копию.')}}
window.addEventListener('online',()=>{if(user){if(loaded)flush();else fetchProgress().catch(()=>{setStatus('Облако недоступно · локально');scheduleRetry()})}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&dirty&&loaded&&!busy&&!conflict)flush()});
window.addEventListener('beforeunload',()=>{if(user&&dirty&&loaded&&!busy&&!conflict){const body=JSON.stringify({state:app.read(),etag});if(body.length<60000)fetch(endpoint,{method:'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json'},body,keepalive:true}).catch(()=>{})}});
(async()=>{
  updateUI();
  if(typeof getSettings==='function')getSettings().then(v=>{identitySettings=v;updateUI()}).catch(()=>{});
  try{const params=new URLSearchParams(location.hash.slice(1));inviteToken=params.get('invite_token');recoveryToken=params.get('recovery_token');if(inviteToken||recoveryToken){updateUI();dialog.showModal();return}let cb=null;if(location.hash)cb=await handleAuthCallback();const u=await sessionRequest();if(cb?.user&&!u)throw new Error('session_cookie_missing');if(u){try{await hydrateSession()}catch{}await enter(u);if(cb?.type==='confirmation'){setMessage('Почта подтверждена. Вход выполнен.');if(!dialog.open)dialog.showModal()}}else setStatus('Локально · войди для синхронизации')}
  catch(e){setStatus('Локально · вход недоступен');setMessage(authError(e));if(location.hash&&!dialog.open)dialog.showModal()}
})();
