/* Profiler i appen. Hver profil har sin egen log i telefonens lager, låst med en kode. */
(function(){
  if (!window.Native){   // siden er åbnet i en browser og ikke i appen: sig det, og stop, før resten af appen læses
    const da=/^(da|nb|nn|no)/i.test(navigator.language||''), a=document.getElementById('app');
    document.documentElement.lang=da?'da':'en'; a.className='noapp';
    a.innerHTML='<h1>Workouts</h1><p>'+(da?'Workouts er en app til Android. Åbn den på din telefon.':'Workouts is an Android app. Open it on your phone.')+'</p><p>'+(da?'Denne side bruges kun af appen til at hente nyt indhold.':'This page is only used by the app to get new content.')+'</p>';
    window.stop(); return;
  }
  const N=window.Native, C=window.Cloud||null, $=(q,r)=>(r||document).querySelector(q), en=()=>{ try { if (me&&STATE&&STATE.settings&&STATE.settings.language) return STATE.settings.language==='en'; } catch(e){} try { return N.lang()==='en'; } catch(e){ return false; } };   // i appen gælder det sprog, man har valgt
  const T=(a,b)=>en()?b:a, esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const listOf=k=>{ try { const p=JSON.parse(N.load(k)); return Array.isArray(p)?p:null; } catch(e){ return null; } };
  /* Listen over profiler ligger to steder (version 55), så en ødelagt fil ikke gør, at appen glemmer, hvem der træner */
  const readP=()=>listOf('profiles')||listOf('profiles-kopi')||[], writeP=p=>{ const s=JSON.stringify(p), ok=N.save('profiles',s); if (ok) N.save('profiles-kopi',s); return ok; };
  let me=null, box=null, tries=0, lockUntil=0;
  const rnd=n=>{ const a=new Uint8Array(n); crypto.getRandomValues(a); return a; }, hex=a=>[...a].map(x=>x.toString(16).padStart(2,'0')).join('');
  const mk=(v)=>{ const salt=hex(rnd(16)); return {salt,h:N.hash(v,salt)}; }, ok=(v,x)=>N.hash(v,x.salt)===x.h;
  const key=k=>me.id+((/-(rest|typed|draft|byg)$/.exec(k)||['-data'])[0]);
  /* Testdata: fem ugers eksempler oven på profilens eget program. Findes kun i hukommelsen: intet gemmes på telefonen eller i skyen,
     og næste start af appen viser altid den rigtige log. */
  let demo=false;
  function demoState(){
    let st=null; try { st=JSON.parse(N.load(me.id+'-data')); } catch(e){}
    if (!st||!Array.isArray(st.program)||!st.program.some(d=>d.exercises.length)) st={...JSON.parse(document.getElementById('state-data').textContent),settings:st&&st.settings||{language:en()?'en':'da'}};
    const KG={'squat':70,'benchpress':60,'hip thrust':80,'romanian deadlift':70,'single leg rdl':16,'leg extension':45,'leg curl':35,'lat pulldown':50,'shoulder press':18,'lateral raise':8,'bent over rows':50,'seatet rows':50,'triceps pushdown':25,'incline dumbbells':22,'chest flyes':14,'face pull':20,'skullcrusher':20,'preacher curl':20,'hammer curls':12,'bicep curl cable':20,'rear delt fly':8,'cable crunch':30,'calv raise':60,'adduktor':50,'abduktor':50};
    const WEEKS=5, EQ0={bar:40,db:12,cable:20,machine:40,kb:16,bw:0}, today=todayISO(), monday=plusDays(today,-wdIndex(today));
    Object.assign(st,{log:[],goals:[],maxes:[{ex:'Squat',kg:95,date:plusDays(monday,-3)}],measures:[[plusDays(monday,-35),36,101,83.5,57],[plusDays(monday,-21),36.3,101.5,83.2,57.4],[plusDays(monday,-7),36.5,102.3,83.3,57.9],[today,36.8,102.8,83,58.2]].map(([date,arm,chest,waist,thigh])=>({date,arm,chest,waist,thigh})),currentWeek:WEEKS+1,bodyweight:[78,78.4,78.3,78.9,79.2].map((kg,i)=>({week:i+1,kg}))}); delete st.week; restoreSwaps(st,true);
    for (let w=1;w<=WEEKS+1;w++) st.program.forEach((d,di)=>{
      const date=plusDays(monday,(w-WEEKS-1)*7+ALL_WEEKDAYS.indexOf(d.day)); if (date>=today) return;
      d.exercises.forEach((x,xi)=>{
        const lib=findLib(x.name), kind=x.kind||guessKind(x.name), k0=kind==='bw'?0:KG[x.name.toLowerCase()]??(lib?EQ0[lib.eq]:20)??20, top=x.target||8;
        const step=k0>=40?2.5:k0>=16?2:1, flat=(di+xi)%4===3, up=k0&&!flat&&(di+xi)%2===0;   // nogle øvelser stiger i vægt, nogle i reps, og nogle står stille
        const n=w-1, kg=k0+(up?step*(k0>=40?n:Math.floor(n/2)):0), more=flat?[0,1,0,0,1,1][n]:up?(k0>=40?[0,0,0,-1,0,0][n]:n%2):[0,1,1,2,3,3][n];   // uge 4 er lidt tungere
        for (let s=1;s<=(x.sets||3);s++) st.log.push({w,day:d.day,ex:x.name,s,r:Math.max(1,top+2-s+more),k:kg,t:top,p:d.title,date});
      });
    });
    st.updatedAt=new Date().toISOString(); return JSON.stringify(st);
  }
  window.AppStore={
    getItem:k=>demo?(/-(rest|typed|draft|byg)$/.test(k)||!k.startsWith('workoutmaxing-kopi')?null:demoState()):me&&k.startsWith('workoutmaxing-kopi')?(N.load(key(k))||null):null,
    setItem:(k,v)=>{ if (demo) return; if (!me||!N.save(key(k),v)) throw new Error('save'); if (C&&me.uid&&key(k).endsWith('-data')) C.saved(v); },
    removeItem:k=>{ if (demo) return; if (me) N.remove(key(k)); }
  };
  /* Felterne, hvor man vælger og gentager en ny kode, har et øje i siden: koden kan læses, så længe man holder det inde (Jons ønske) */
  const EYE='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const field=(id,l,type,ac)=>{ const i=`<input class="field" id="${id}" name="${id}" type="${type}" autocomplete="${ac||'off'}" autocapitalize="off" spellcheck="false">`; return `<label for="${id}">${l}</label>${type==='password'&&/^[px]-c?[12]$/.test(id)?`<div class="peek">${i}<button type="button" data-peek="${id}" aria-pressed="false" aria-label="${T('Hold inde for at vise','Hold to show')}: ${l}">${EYE}</button></div>`:i}`; };
  let peeking=null;
  function peek(b,on){
    if (on&&peeking&&peeking!==b) peek(peeking,false);   // kun ét felt ad gangen
    const i=b&&document.getElementById(b.dataset.peek); if (!i||(i.type==='text')===on) return; const a=i.selectionStart, z=i.selectionEnd;
    i.type=on?'text':'password'; b.setAttribute('aria-pressed',on); if (document.activeElement===i) try { i.setSelectionRange(a,z); } catch(e){}   // markøren bliver, hvor den var
    peeking=on?b:null;
  }
  const peekBtn=e=>e.target.closest&&e.target.closest('[data-peek]'), unpeek=()=>peek(peeking,false);
  document.addEventListener('pointerdown',e=>{ const b=peekBtn(e); if (!b||e.button) return; try { b.setPointerCapture(e.pointerId); } catch(x){} peek(b,true); });
  document.addEventListener('mousedown',e=>{ if (peekBtn(e)) e.preventDefault(); });      // tastaturet bliver fremme
  document.addEventListener('contextmenu',e=>{ if (peekBtn(e)) e.preventDefault(); });   // et langt tryk må ikke åbne en menu
  ['pointerup','pointercancel'].forEach(n=>document.addEventListener(n,unpeek)); window.addEventListener('blur',unpeek); document.addEventListener('visibilitychange',unpeek);
  document.addEventListener('submit',unpeek,true);
  document.addEventListener('click',e=>{ const b=peekBtn(e); if (b&&!e.detail) peek(b,peeking!==b); });   // med tastatur kan man ikke holde inde: tryk viser og skjuler
  function show(html){ if (!box){ box=document.createElement('div'); box.className='gate'; document.body.appendChild(box); box.addEventListener('submit',e=>{ e.preventDefault(); act(e.target.dataset.do); }); box.addEventListener('click',e=>{ const b=e.target.closest('button[data-go]'); if (b){ e.preventDefault(); go(b.dataset.go,b.dataset.id); } }); } box.innerHTML=`<div class="gate-in"><h1>Workouts</h1>${html}<p class="err" role="alert"></p></div>`; scrollTo(0,0); const f=box.querySelectorAll('input'); if (f.length===1) f[0].focus(); }  // tastaturet må ikke dække en lang formular
  const err=m=>{ $('.err',box).textContent=m; }, val=id=>$('#'+id,box).value;
  const mail=v=>v.trim().toLowerCase(), PW=8;
  const why=e=>{ const c=String(e&&e.code||e); return /invalid-credential|wrong-password|user-not-found/.test(c)?T('Forkert e-mail eller adgangskode.','Wrong email or password.'):/already-in-use/.test(c)?T('Der findes allerede en konto med den e-mail. Log ind i stedet.','An account with that email already exists. Log in instead.'):/invalid-email|missing-email/.test(c)?T('E-mailen ser ikke rigtig ud.','That email does not look right.'):/weak-password|password-does-not/.test(c)?T('Vælg en stærkere adgangskode.','Choose a stronger password.'):/too-many/.test(c)?T('For mange forsøg. Prøv igen lidt senere.','Too many attempts. Try again later.'):/network|unavailable/.test(c)?T('Ingen forbindelse til internettet.','No internet connection.'):T('Det lykkedes ikke. Prøv igen.','That did not work. Please try again.'); };
  let working=false;
  async function net(er,f){ if (working) return; working=true; er(T('Vent et øjeblik…','One moment…')); try { await f(); } catch(e){ console.warn('konto',e&&e.code||e); er(why(e)); } finally { working=false; } }
  const newId=()=>'p'+hex(rnd(6));
  const pwOk=(a,b)=>a.length<PW?T('Adgangskoden skal være på mindst 8 tegn.','The password must be at least 8 characters.'):a!==b?T('De to adgangskoder er ikke ens.','The two passwords do not match.'):'';
  let sel=null;
  // Den allerførste skærm siger, hvad appen kan (version 52)
  const pitch=()=>readP().length?'':`<p class="pitch">${T('Få et styrkeprogram, der passer til dig, og se hvor meget du skal løfte hver gang.','Get a strength program that fits you, and see how much to lift each time.')}</p>`;
  function go(v,id){
    const P=readP(), back=P.length||C&&v!=='start'?`<button class="link-btn" data-go="${P.length?'list':'start'}">${T('Tilbage','Back')}</button>`:'';
    /* Version 57: helt ny på telefonen. Log ind står lige så tydeligt som Opret konto */
    if (v==='start') show(`${pitch()}<p>${T('Med en konto følger din log med på alle dine telefoner.','With an account your log follows you to all your phones.')}</p>${N.tip?N.tip():''}<button class="btn-primary" data-go="acc">${T('Log ind','Log in')}</button><button class="btn-primary" data-go="join">${T('Opret konto','Create account')}</button>`);
    if (v==='join') show(`<form data-do="join"><p>${T('Opret en konto, så følger din log med på alle dine telefoner.','Create an account and your log follows you to all your phones.')}</p>${field('p-name',T('Navn','Name'),'text')}${field('p-m',T('E-mail','Email'),'email','username')}${field('p-c1',T('Adgangskode, mindst 8 tegn','Password, at least 8 characters'),'password','new-password')}${field('p-c2',T('Gentag adgangskoden','Repeat the password'),'password','new-password')}<button class="btn-primary">${T('Opret konto','Create account')}</button></form><button class="link-btn" data-go="acc">${T('Jeg har en konto','I have an account')}</button>${back}`);
    if (v==='acc') show(`<form data-do="acc"><p>${T('Log ind med din konto.','Log in to your account.')}</p>${field('p-m',T('E-mail','Email'),'email','username')}${field('p-c',T('Adgangskode','Password'),'password','current-password')}<button class="btn-primary">${T('Log ind','Log in')}</button></form><button class="link-btn" data-go="mail">${T('Glemt adgangskode?','Forgot password?')}</button><button class="link-btn" data-go="join">${T('Opret konto','Create account')}</button>${back}`);
    if (v==='mail'){ const mine=box&&$('form[data-do="login"]',box)&&sel&&sel.uid?sel.email:''; show(`<form data-do="mail"><p>${mine?T('Vi sender et link til en ny adgangskode til din e-mail.','We will send a link to a new password to your email.'):T('Skriv din e-mail, så sender vi et link til en ny adgangskode.','Enter your email and we will send a link to a new password.')}</p>${field('p-m',T('E-mail','Email'),'email','username')}<button class="btn-primary">${T('Send link','Send link')}</button></form><button class="link-btn" data-go="${mine?'login':'acc'}"${mine?` data-id="${sel.id}"`:''}>${T('Tilbage','Back')}</button>`); if (mine) $('#p-m',box).value=mine; } if (id&&v==='login') sel=P.find(p=>p.id===id);
    if (v==='list') show(`<p>${T('Hvem skal træne?','Who is training?')}</p><div class="who">${P.map(p=>`<button data-go="login" data-id="${p.id}"><i>${esc(p.name.slice(0,1).toUpperCase())}</i>${esc(p.name)}</button>`).join('')}</div><button class="link-btn" data-go="${C?'acc':'new'}">${C?T('+ Log ind eller opret','+ Log in or create'):T('+ Ny profil','+ New profile')}</button>`);
    if (v==='new') show(`<form data-do="create">${C?'':pitch()}<p>${P.length?T('Opret en ny profil.','Create a new profile.'):T('Opret din profil. Din log bliver gemt på denne telefon.','Create your profile. Your log is saved on this phone.')}</p>${field('p-name',T('Navn','Name'),'text')}${field('p-c1',T('Kode, mindst 4 tegn','Code, at least 4 characters'),'password','new-password')}${field('p-c2',T('Gentag koden','Repeat the code'),'password','new-password')}<button class="btn-primary">${T('Opret profil','Create profile')}</button></form>${C?`<button class="link-btn" data-go="acc">${T('Brug en konto','Use an account')}</button>`:''}${back}`);
    if (v==='login') show(`<form data-do="login"><p>${T('Hej','Hi')} <b>${esc(sel.name)}</b></p>${field('p-c',sel.uid?T('Adgangskode','Password'):T('Kode','Code'),'password','current-password')}<button class="btn-primary">${T('Log ind','Log in')}</button></form>${sel.uid||C?`<button class="link-btn" data-go="${sel.uid?'mail':'forgot'}">${sel.uid?T('Glemt adgangskode?','Forgot password?'):T('Glemt kode?','Forgot code?')}</button> `:''}<button class="link-btn" data-go="list">${T('Skift profil','Switch profile')}</button>`);
    /* Version 57: en profil fra før, uden mail. Den flyttes over på en konto, så loggen bliver, og en glemt kode herefter går via mailen */
    if (v==='forgot'||v==='forgot-old'){ const old=v==='forgot-old'; show(`<form data-do="${v}"><p><b>${esc(sel.name)}</b> ${T('har ingen e-mail, så vi kan ikke sende dig et link.','has no email, so we cannot send you a link.')} ${old?T('Log ind med din konto, så bliver loggen lagt over på den.','Log in with your account and the log is moved to it.'):T('Skriv din e-mail, og vælg en ny adgangskode. Hele din log følger med.','Enter your email and choose a new password. Your whole log comes along.')}</p>${field('p-m',T('E-mail','Email'),'email','username')}${old?field('p-c',T('Adgangskode','Password'),'password','current-password'):field('p-c1',T('Ny adgangskode, mindst 8 tegn','New password, at least 8 characters'),'password','new-password')+field('p-c2',T('Gentag adgangskoden','Repeat the password'),'password','new-password')}<button class="btn-primary">${old?T('Log ind','Log in'):T('Gem og åbn min log','Save and open my log')}</button></form><button class="link-btn" data-go="${old?'forgot':'forgot-old'}">${old?T('Opret konto','Create account'):T('Jeg har en konto','I have an account')}</button><button class="link-btn" data-go="login" data-id="${sel.id}">${T('Tilbage','Back')}</button>`); }
    if (v==='broken'){ const K=copies(), sets=n=>`${n} ${T('sæt','sets')}`;
      show(`<h2>${T('Din log kunne ikke læses','Your log could not be read')}</h2><p>${K.length?T('Filen på telefonen er ødelagt. Appen gemmer en kopi for hver dag, så du kan fortsætte fra en af dem. Det, du har logget efter kopien, mangler.','The file on your phone is damaged. The app keeps a copy for each day, so you can continue from one of them. Anything you logged after the copy is missing.'):T('Filen på telefonen er ødelagt, og der er ingen kopi på telefonen. Har du downloadet dine data, kan du starte tomt og uploade dem under Mere.','The file on your phone is damaged, and there is no copy on the phone. If you have downloaded your data, you can start empty and upload it under More.')}</p>${K.length?`<div class="olds">${K.map((k,i)=>`<button data-go="copy" data-id="${esc(k.d)}">${i?'':T('Fortsæt fra ','Continue from ')}${i?dayTxt(k.d):en()?dayTxt(k.d):dayTxt(k.d).toLowerCase()}<small>${sets(k.n)}${i?'':T(', den nyeste',', the latest')}</small></button>`).join('')}</div>`:''}${badRaw?`<button class="link-btn" data-go="keepbad">${T('Download den ødelagte fil','Download the damaged file')}</button>`:''}<button class="link-btn" data-go="empty">${T('Start med en tom log','Start with an empty log')}</button>`); }
    if (v==='copy') useCopy(id);
    if (v==='keepbad') N.saveBackup('workouts-oedelagt.json',badRaw);
    if (v==='empty') show(`<h2>${T('Start med en tom log?','Start with an empty log?')}</h2><p>${T('Kopierne bliver på telefonen et par uger og kan hentes under Mere.','The copies stay on your phone for a couple of weeks and can be opened under More.')}</p><button class="btn-primary" data-go="broken">${T('Tilbage','Back')}</button><button class="link-btn" data-go="empty-yes">${T('Ja, start tomt','Yes, start empty')}</button>`);
    if (v==='empty-yes'){ N.remove(me.id+'-data'); blank=me.id; enter(); }
  }
  const two=()=>{ const a=val('p-c1'); if (a.length<4){ err(T('Koden skal være på mindst 4 tegn.','The code must be at least 4 characters.')); return null; } if (a!==val('p-c2')){ err(T('De to koder er ikke ens.','The two codes do not match.')); return null; } return a; };
  function wait(){ const s=Math.ceil((lockUntil-Date.now())/1000); if (s>0){ err(T(`For mange forsøg. Vent ${s} sekunder.`,`Too many attempts. Wait ${s} seconds.`)); return true; } return false; }
  function bad(m){ if (++tries>=5){ lockUntil=Date.now()+30000; tries=0; wait(); } else err(m); }
  function act(v){
    const P=readP();
    if (v==='create'){
      const name=val('p-name').trim().slice(0,30); if (!name) return err(T('Skriv et navn.','Enter a name.')); if (P.some(p=>p.name.toLowerCase()===name.toLowerCase())) return err(T('Navnet er allerede i brug.','That name is taken.'));
      const c=two(); if (!c) return; sel={id:'p'+hex(rnd(6)),name,code:mk(c),lock:false};
      if (!writeP([...P,sel])) return err(T('Profilen kunne ikke gemmes.','Could not save the profile.')); enter(); }
    if (v==='login'){
      if (wait()) return; const c=val('p-c'), p=sel;
      if (ok(c,p.code)){ tries=0; enter(); if (C&&p.uid) C.signIn(p.id,p.email,c).then(()=>C.now(),()=>{}); return; }
      if (!C||!p.uid) return bad(T('Forkert kode.','Wrong code.'));
      net(err,async()=>{ const uid=await C.signIn(p.id,p.email,c); if (uid!==p.uid) throw 0; p.code=mk(c); upd(p); enter(); }); } // adgangskoden er skiftet på en anden telefon
    if (v==='join'){
      const name=val('p-name').trim().slice(0,30), m=mail(val('p-m')), c=val('p-c1'); if (!name) return err(T('Skriv et navn.','Enter a name.')); const x=pwOk(c,val('p-c2')); if (x){ $('#p-c1',box).focus(); return err(x); }
      net(err,async()=>{ const id=newId(), uid=await C.signUp(id,m,c); add({id,name,uid,email:m,code:mk(c),lock:false,fresh:true}); }); }
    if (v==='acc'){
      const m=mail(val('p-m')), c=val('p-c');
      net(err,async()=>{ const old=P.find(p=>p.email===m), id=old?old.id:newId(), uid=await C.signIn(id,m,c); if (old&&old.uid===uid){ old.code=mk(c); upd(old); sel=old; enter(); } else add({id:old?newId():id,name:m.split('@')[0].slice(0,30),uid,email:m,code:mk(c),lock:false,auto:true}); }); }
    if (v==='mail') net(err,async()=>{ await C.forgot('mail',mail(val('p-m'))); err(T('Findes kontoen, er der nu sendt en e-mail. Se også i spam.','If the account exists, an email has been sent. Check spam too.')); });
    if (v==='forgot'||v==='forgot-old'){
      const m=mail(val('p-m')), old=v==='forgot-old', c=val(old?'p-c':'p-c1'), x=old?'':pwOk(c,val('p-c2')); if (x) return err(x); if (P.some(p=>p.email===m)) return err(T('Kontoen er allerede på denne telefon som en anden profil.','That account is already on this phone as another profile.'));
      net(err,async()=>{ const p=sel, uid=old?await C.signIn(p.id,m,c):await C.signUp(p.id,m,c); Object.assign(p,{uid,email:m,code:mk(c)}); delete p.rec; if (!upd(p)) throw new Error('save'); tries=0; lockUntil=0; enter(); toast(T('Din log er flyttet til din konto.','Your log was moved to your account.')); }); }
  }
  const upd=p=>writeP(readP().map(x=>x.id===p.id?p:x));
  function add(p){ if (!writeP([...readP(),p])) throw new Error('save'); sel=p; enter(); }
  /* Skyen: hvad den må se, og hvad der sker, når der kommer noget nyt fra en anden telefon. */
  const typing=()=>{ const a=document.activeElement; return !!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.closest('#app')&&!/^f-(kg|reps)$/.test(a.id)&&a.type!=='checkbox'); };
  const hooks={ state:()=>STATE, busy:()=>!!(editDraft||noteDraft||importPending||sheetMode==='fix'||typing()), changed:()=>{ const e=$('#cloud-status'), r=$('.cloud-row'); if (e) e.innerHTML=statusText(); if (r) r.textContent=statusText(true); if (me&&me.fresh&&C.status().joined){ delete me.fresh; upd(me); } if (setupShown==='wait') render(); else autoWeek(); if (window.appFile) appFile(); },
    applied(){
      ensureDefaults(STATE); const top=STATE.log.reduce((m,e)=>Math.max(m,e.w),0); if (top>STATE.currentWeek) STATE.currentWeek=top; const n=STATE.settings.profileName; if (n&&n!==me.name){ me.name=n; delete me.auto; upd(me); }
      persistAsync(); if (hooks.busy()) return; if (setupShown&&!setupMode()) currentTab=defaultTabForToday();   // programmet kom fra kontoen
      applyTheme(); document.documentElement.lang=lang(); const d=STATE.program.find(x=>x.day===currentTab); if (!d&&!PAGES.includes(currentTab)) currentTab=defaultTabForToday(); if (!d||!d.exercises[focus.ex]) focus.day=null;
      const k=$('#f-kg'), r=$('#f-reps'), o=k&&[k.value,r.value,document.activeElement&&document.activeElement.id]; render();
      if (o&&d&&$('#f-kg')&&(o[2]==='f-kg'||o[2]==='f-reps')){ $('#f-kg').value=o[0]; $('#f-reps').value=o[1]; $('#'+o[2]).focus(); paintBar(); } } };
  function link(){
    if (!C||!me.uid) return; const raw=N.load(me.id+'-data'); const good=!!readable(raw);
    if (!good) N.remove(me.id+'-cloud');            // loggen mangler på telefonen: hent den fra kontoen i stedet for at slette den der
    C.open(me,hooks);
    if (!N.load(me.id+'-cloud')){ if (!me.auto&&!STATE.settings.profileName) STATE.settings.profileName=me.name; if (good) N.save(me.id+'-foerkonto',raw); C.saved(JSON.stringify(STATE)); }
    C.now();
  }
  const statusText=plain=>{ const x=C.status(), at=x.last?new Date(x.last).toLocaleString(en()?'en-GB':'da-DK',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
    if (x.s==='signin'&&plain) return T('Du skal logge ind igen','You need to log in again'); if (x.s==='offline'&&plain) return T('Ingen forbindelse','No connection'); if (x.s==='error'&&plain) return T('Ikke synkroniseret','Not synced');
    if (x.s==='signin') return `${T('Du skal logge ind igen, før loggen kan synkroniseres.','Log in again to sync your log.')} <button type="button" class="link-btn" data-app="again">${T('Log ind','Log in')}</button>`;
    if (x.s==='sync') return T('Synkroniserer…','Syncing…'); if (x.s==='offline') return T('Ingen forbindelse. Loggen er gemt på telefonen og sendes senere.','No connection. Your log is saved on this phone and will be sent later.');
    if (x.s==='error') return T('Synkroniseringen lykkedes ikke. Loggen er gemt på telefonen, og appen prøver igen.','Sync failed. Your log is saved on this phone and the app will try again.');
    if (plain&&at){ const d=new Date(x.last), same=d.toDateString()===new Date().toDateString(), f=o=>d.toLocaleString(en()?'en-GB':'da-DK',o); return same?T('Synkroniseret kl. ','Synced at ')+f({hour:'2-digit',minute:'2-digit'}):T('Synkroniseret ','Synced ')+f({day:'numeric',month:'short'}); }
    return at?T('Sidst synkroniseret ','Last synced ')+at:T('Venter på at synkronisere.','Waiting to sync.'); };
  let opened=Date.now(); document.addEventListener('visibilitychange',()=>{ if (!document.hidden) opened=Date.now(); });
  let begin=null, upNext=false;   // upNext: der blev trykket Upload under testdata
  /* Helt ny i appen: er der hentet en nyere version, skiftes der med det samme, så ingen skal lukke og åbne appen. Kun når der ikke er noget at miste */
  function newest(){ if (!N.updateReady||!N.updateReady()||N.load(me.id+'-data')) return false; N.applyUpdate(); return true; }
  const untouched=()=>box?![...box.querySelectorAll('input')].some(i=>i.value):!!me&&setupMode()==='ask'&&!suPath&&!mkView&&!sheet.open&&!mkAny();
  /* Kan loggen på telefonen ikke læses (version 55), må appen ikke starte tom og gemme oven i den. Er loggen på en konto, hentes den derfra. Ellers vælger man en kopi.
     Den ødelagte fil bliver lagt til side som <profil>-oedelagt. */
  let refetch=false, badRaw='', blank='';
  const readable=raw=>{ try { const s=JSON.parse(raw); return s&&typeof s.updatedAt==='string'&&Array.isArray(s.log)&&Array.isArray(s.program)&&s.settings&&typeof s.settings==='object'?s:null; } catch(e){ return null; } };
  const copies=()=>{ let B=[]; try { B=JSON.parse(N.backups(me.id)||'[]'); } catch(e){} const out=[]; for (const d of B){ if (out.length===3) break; const s=readable(N.backup(me.id,d)); if (s) out.push({d,n:s.log.length}); } return out; };
  function broken(){
    if (blank===me.id) return false; const raw=N.load(me.id+'-data'); if (raw?readable(raw):!me.uid&&N.backups(me.id).length<3) return false;
    let joined=false; try { joined=!!JSON.parse(N.load(me.id+'-cloud')).joined; } catch(e){}
    if (me.uid&&(joined||!raw&&!copies().length)){ if (raw){ N.save(me.id+'-oedelagt',raw); N.remove(me.id+'-data'); } refetch=joined; return false; }   // link() henter loggen fra kontoen
    badRaw=raw; if (raw) N.save(me.id+'-oedelagt',raw); go('broken'); return true;
  }
  const dayTxt=d=>{ const x=new Date(d+'T12:00'); if (isNaN(x)) return d; const s=x.toLocaleDateString(en()?'en-GB':'da-DK',{weekday:'long',day:'numeric',month:'long'}); return s[0].toUpperCase()+s.slice(1); };
  function useCopy(d){
    const raw=N.backup(me.id,d); if (!readable(raw)) return;
    N.remove(me.id+'-data'); if (!N.save(me.id+'-data',raw)) return err(T('Kopien kunne ikke gemmes. Telefonen er måske fuld.','The copy could not be saved. Your phone may be full.'));   // fjernes først, så den ødelagte fil ikke bliver dagens kopi
    enter(); toast(T('Din log er tilbage.','Your log is back.'));
  }
  /* Version 57: en profil uden mail kan ikke få hjælp, hvis koden glemmes. Den bliver spurgt én gang, og ellers står det på Mere */
  function addMail(){
    if (!C||demo||me.uid||me.spurgt||refetch||upNext||!STATE||!STATE.log.length||sheet.open) return; me.spurgt=true; upd(me); sheetMode='mere';
    openSheet(T('Tilføj din e-mail','Add your email'),`<p>${T('Så kan du få et link på mail, hvis du glemmer din kode, og bruge samme log på flere telefoner. Hele din log følger med.','Then you can get a link by email if you forget your code, and use the same log on several phones. Your whole log comes along.')}</p><div class="opts mopt"><button type="button" data-app="link-new">${T('Opret konto','Create account')}</button><button type="button" data-app="link-old">${T('Jeg har en konto','I have an account')}</button></div><button type="button" class="link-btn" data-action="close-sheet">${T('Ikke nu','Not now')}</button>`);
  }
  function enter(){ me=sel; if (me.recNew){ delete me.recNew; upd(me); } if (me.lock){ me.lock=false; upd(me); } N.setSession(me.id); N.save('last',me.id); if (newest()) return; if (!demo&&broken()) return; if (box){ box.remove(); box=null; } opened=Date.now(); begin(); if (blank===me.id){ blank=''; touch(); } if (!demo) link(); if (window.appFile) appFile(); addMail(); if (refetch){ refetch=false; openSheet(T('Loggen på telefonen kunne ikke læses','The log on this phone could not be read'),`<p>${T('Den bliver hentet fra din konto i stedet. Det, du har logget siden sidste synkronisering, kan mangle.','It is fetched from your account instead. Anything you logged since the last sync may be missing.')}</p><button type="button" class="btn-primary" data-action="close-sheet">OK</button>`); } if (upNext&&!demo){ upNext=false; currentTab='Indstillinger'; render(); N.openBackup(); } }
  /* Ruderne bag linjerne på Mere (version 56) */
  function accountSheet(){
    const row=(k,l)=>`<button type="button" data-app="${k}"><b>${l}</b></button>`, out=row('logout',T('Log ud eller skift profil','Log out or switch profile')); sheetMode='mere';
    if (me.uid&&C) openSheet(esc(me.name),`<p class="macc">${esc(me.email)}<br><span id="cloud-status" role="status">${statusText()}</span></p><div class="optlist">${row('sync',T('Synkronisér nu','Sync now'))}${row('code',T('Skift adgangskode','Change password'))}${out}</div>`);
    else openSheet(esc(me.name),`${C?`<p>${T('Vil du bruge samme log på flere telefoner? Flyt profilen over på en konto. Hele din log følger med.','Want the same log on several phones? Move this profile to an account. Your whole log comes along.')}</p><div class="opts mopt"><button type="button" data-app="link-new">${T('Opret konto','Create account')}</button><button type="button" data-app="link-old">${T('Jeg har en konto','I have an account')}</button></div>`:''}<div class="optlist">${row('code',T('Skift kode','Change code'))}${out}</div>`);
  }
  function copiesSheet(){ sheetMode='mere'; openSheet(T('Automatiske kopier','Automatic copies'),`<p>${T('Appen gemmer en kopi på telefonen for hver dag, du har brugt den. Vælg en dag for at hente den. Du bliver spurgt, før noget bliver skiftet ud.','The app saves a copy on this phone for each day you used it. Choose a day to bring it back. You are asked before anything is replaced.')}</p><div class="optlist">${Profiles.copies().map(b=>`<button type="button" data-app="auto" data-v="${esc(b)}"><b>${esc(dayTxt(b))}</b></button>`).join('')}</div>`); }
  function demoSheet(){ sheetMode='mere'; openSheet(T('Testdata','Test data'),`<p>${T('Se appen med fem ugers eksempler. Din egen log bliver ikke ændret, og testdata forsvinder, når du trykker Afslut eller lukker appen helt.','See the app with five weeks of examples. Your own log is not changed, and the test data disappears when you tap Exit or fully close the app.')}</p><button type="button" class="btn-primary" data-app="demo-on">${T('Vis testdata','Show test data')}</button>`); }
  window.Profiles={
    inside:()=>!!me&&!box,
    start(cb){
      begin=cb; demo=N.load('testdata')==='1'; if (demo) N.remove('testdata'); upNext=N.load('aabn-upload')==='1'; if (upNext) N.remove('aabn-upload'); const P=readP(), id=N.session()||N.load('last'); sel=P.find(p=>p.id===id);
      if (P.length&&!listOf('profiles-kopi')) writeP(P); if (sel) return enter();   // "Kræv kode, hver gang" er fjernet i version 55. Havde man den slået til, skrives koden én sidste gang, for 'last' var ikke gemt
      if (!P.length) go(C?'start':'new'); else if (P.length===1) go('login',P[0].id); else go('list');
    },
    demo:()=>demo,
    /* Må ugen starte selv? Er profilen på en konto, kan en anden telefon være længere fremme. Derfor skal kontoen være hentet, siden appen blev åbnet,
       eller i hvert fald siden den gamle uge begyndte (mon), så den anden telefon højst kan være nået til den samme nye uge. */
    weekOk(mon){ if (!C||!me||!me.uid) return true; const x=C.status(); if (!x.joined) return false; return x.s==='ok'&&x.last>=opened || x.last>=dateOf(mon).getTime()-432e5&&todayISO()<plusDays(mon,14); },
    /* Logget ind på en konto, der ikke er hentet endnu: vent med spørgsmålene, for kontoen har nok et program */
    fetching:()=>!!(C&&me&&me.uid&&!me.fresh&&!C.status().joined),
    fetchState:()=>C.status().s,
    banner(){ return !demo?'':`<div class="demo-bar" role="status"><span>${T('Testdata. Din egen log er ikke rørt.','Test data. Your own log is untouched.')}</span><button type="button" data-app="demo-off">${T('Afslut','Exit')}</button></div>`; },
    demoBtn(){ return demo?'':mRow('data-app="demo"','demo',T('Vis testdata','Show test data')); },
    copies:()=>demo?[]:JSON.parse(N.backups(me.id)||'[]'),
    /* Download og upload står øverst i Indstillinger og bliver stående under testdata. Download giver altid den rigtige log. */
    data(){
      const btn=(k,p,l)=>`<button type="button" data-app="${k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>${l}</button>`;
      return `<h2 class="mhead">${T('Dine data','Your data')}</h2><p class="lede-small">${demo?T('Download gemmer din rigtige log, ikke testdata. Upload afslutter testdata først.','Download saves your real log, not the test data. Upload exits the test data first.'):T('Gem alt i én fil, eller hent det ind igen.','Save everything in one file, or bring it back.')}</p>
        <div class="dbtns">${btn('save','M12 4v11M7 10.5l5 5 5-5M5 20h14',T('Download data','Download data'))}${btn('open','M12 16V5M7 9.5l5-5 5 5M5 20h14',T('Upload data','Upload data'))}</div>`;
    },
    /* Før upload: vis, hvad der er i kopien, og hvad der er i appen nu */
    askReset(){
      if (demo) return; const n=STATE.log.length;
      openSheet(T('Slet hele din log?','Delete your whole log?'),`<p>${T(`Alle ${n} sæt, dine 1-rep PR\'er og din kropsvægt bliver slettet${me.uid?', også på din konto og dine andre telefoner':''}. Det kan ikke fortrydes.`,`All ${n} sets, your 1-rep PRs and your bodyweight will be deleted${me.uid?', also in your account and on your other phones':''}. This cannot be undone.`)}</p><p>${T('Dit program, dine mål, dine kropsmål og dine noter bliver. Vil du gemme loggen først, så tryk på Download data.','Your program, goals, body measurements and notes stay. To save your log first, tap Download data.')}</p><div class="dbtns ask"><button type="button" class="keep" data-app="reset-no" autofocus>${T('Behold min log','Keep my log')}</button><button type="button" class="kill" data-app="reset-yes">${T('Slet hele loggen','Delete whole log')}</button></div>`);
    },
    compare(p){
      const info=s=>{ const L=s.log||[], d=L.map(e=>e.date||'').sort().pop(); return `${L.length} ${T('sæt','sets')}${d?`, ${T('senest','latest')} ${new Date(d+'T12:00').toLocaleDateString(en()?'en-GB':'da-DK',{day:'numeric',month:'short',year:'numeric'})}`:''}`; };
      return `<dl class="cmp"><div><dt>${T('Kopien','The copy')}</dt><dd>${esc(info(p))}</dd></div><div><dt>${T('I appen nu','In the app now')}</dt><dd>${esc(info(STATE))}</dd></div></dl>`;
    },
    /* Linjen med profilen på Mere. Resten ligger i ruden bag den (accountSheet) */
    row(){ return mRow('data-app="account"','user',esc(me.name),{sub:me.uid&&C?`<span class="cloud-row">${statusText(true)}</span>`:T('Kun på denne telefon','Only on this phone')}); },
    /* Skriv et forslag til den, der laver appen. Kræver en konto, så ingen udefra kan fylde databasen */
    feedback(){ return demo||!C?'':mRow('data-app="feedback"','idea',T('Skriv et forslag','Write a suggestion')); },
    /* Kun app 1.3 og nyere kan selv lede efter nyt og skifte uden genstart. */
    update(){ return !N.checkUpdate?'':mRow('data-app="update"','upd',N.updateReady()?T('Brug den nye version nu','Use the new version now'):T('Søg efter opdatering','Check for updates')); },
    logout(){ N.setSession(''); N.remove('last'); location.reload(); }
  };
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-app]'); if (!b) return; const a=b.dataset.app;
    if (a==='account') accountSheet(); if (a==='copies') copiesSheet(); if (a==='demo') demoSheet();
    if (a==='logout') Profiles.logout();
    if (a==='reset-no') sheet.close();
    if (a==='reset-yes'&&!demo){ sheet.close(); resetLog(); }
    if (a==='demo-on'){ if (C) C.close(); N.setSession(me.id); if (N.save('testdata','1')){ scrollTo(0,0); location.reload(); } }
    if (a==='demo-off'){ scrollTo(0,0); location.reload(); }
    if (a==='save'){ savingSheet=false; shSaving=false; const raw=demo?N.load(me.id+'-data'):JSON.stringify(STATE); if (!raw){ toast(T('Du har ikke logget noget endnu.','You have not logged anything yet.')); return; } N.saveBackup('workouts-'+me.name.replace(/[^\p{L}\p{N}]+/gu,'-')+'-'+todayISO()+'.json',raw); }
    if (a==='open'){ shPick=false; if (!demo) N.openBackup(); else if (N.save('aabn-upload','1')){ scrollTo(0,0); location.reload(); } }
    if (a==='auto'){ const raw=N.backup(me.id,b.dataset.v); sheet.close(); window.onBackupFile(raw); }
    if (a==='sync') C.now();
    if (a==='update'){ if (N.updateReady()) N.applyUpdate(); else { asked=true; ($('b',b)||b).textContent=T('Søger…','Checking…'); N.checkUpdate(); } }
    if (['link-new','link-old','again','code'].includes(a)&&(a!=='code'||me.uid)){
      const pw=(id,l,ac)=>field(id,l,'password',ac), cur=pw('x-old',T('Din adgangskode','Your password'),'current-password'), em=field('x-m',T('E-mail','Email'),'email','username');
      const two=pw('x-1',T('Ny adgangskode, mindst 8 tegn','New password, at least 8 characters'),'new-password')+pw('x-2',T('Gentag adgangskoden','Repeat the password'),'new-password');
      const V={ 'link-new':[T('Opret konto','Create account'),em+two,T('Opret og flyt profilen','Create and move profile')],
        'link-old':[T('Flyt til din konto','Move to your account'),`<p>${T('Har kontoen allerede en log, bliver sættene lagt sammen. Er det samme sæt logget begge steder, gælder det nyeste. Kontoens program og indstillinger gælder.','If the account already has a log, the sets are combined. If the same set exists in both, the newest one counts. The account\'s program and settings are used.')}</p>`+em+cur,T('Log ind og flyt profilen','Log in and move profile')],
        again:[T('Log ind igen','Log in again'),cur,T('Log ind','Log in')], code:[T('Skift adgangskode','Change password'),cur+two,T('Gem ny adgangskode','Save new password')] }[a];
      openSheet(V[0],`<form data-konto="${a}">${V[1]}<p class="err" role="alert"></p><button class="btn-primary">${V[2]}</button></form>`); return; }
    if (a==='feedback'){ sheetMode='feedback'; openSheet(T('Forslag til appen','Ideas for the app'),me.uid?`<form data-feedback><label for="fb-t">${T('Hvad skal være anderledes?','What should be different?')}</label><textarea class="field" id="fb-t" rows="6" maxlength="1000">${esc(fbText)}</textarea><p class="fb-count" aria-live="polite">${fbCount(fbText.length)}</p><p class="lede-small">${T('Beskeden går til den, der laver appen. Dit profilnavn og appens version sendes med.','The message goes to the person who makes the app. Your profile name and the app version are included.')}</p><p class="err" role="alert"></p><button class="btn-primary">${T('Send','Send')}</button></form>`:`<p>${T('Du skal have en konto for at sende et forslag. Din log følger med over på kontoen.','You need an account to send a suggestion. Your log moves to the account with you.')}</p><div class="opts"><button type="button" data-app="link-new">${T('Opret konto','Create account')}</button><button type="button" data-app="link-old">${T('Jeg har en konto','I have an account')}</button></div>`); return; }
    if (a==='code'){
      openSheet(T('Skift kode','Change code'),`<form data-appform="${a}">${field('x-old',T('Din nuværende kode','Your current code'),'password')}${field('x-1',T('Ny kode, mindst 4 tegn','New code, at least 4 characters'),'password')+field('x-2',T('Gentag den nye kode','Repeat the new code'),'password')}<p class="err" role="alert"></p><button class="btn-primary">${T('Gem ny kode','Save new code')}</button></form>`); }
  });
  document.addEventListener('submit',e=>{
    const f=e.target.closest('[data-konto]'); if (!f) return; e.preventDefault(); const a=f.dataset.konto, er=m=>{ $('.err',f).textContent=m; }, v=id=>{ const x=$('#'+id,f); return x?x.value:''; };
    const c=v('x-1'), old=v('x-old'), m=mail(v('x-m')), p=me; if (c||a==='link-new'||a==='code'){ const x=pwOk(c,v('x-2')); if (x){ $('#x-1',f).focus(); return er(x); } }
    net(er,async()=>{
      if (a==='link-new'||a==='link-old'){
        if (readP().some(x=>x.email===m)) return er(T('Kontoen er allerede på denne telefon som en anden profil.','That account is already on this phone as another profile.'));
        const uid=a==='link-new'?await C.signUp(p.id,m,c):await C.signIn(p.id,m,old); p.uid=uid; p.email=m; p.code=mk(c||old); delete p.rec; if (!upd(p)) throw new Error('save');
        link(); sheet.close(); render(); toast(T('Profilen er flyttet til din konto.','The profile was moved to your account.')); }
      if (a==='again'){ await C.signIn(p.id,p.email,old); p.code=mk(old); upd(p); sheet.close(); C.now(); }
      if (a==='code'){ await C.password(p.id,p.email,old,c); p.code=mk(c); upd(p); sheet.close(); toast(T('Adgangskoden er skiftet.','Password changed.')); }
    });
  });
  document.addEventListener('submit',e=>{
    const f=e.target.closest('[data-appform]'); if (!f) return; e.preventDefault(); const er=m=>{ $('.err',f).textContent=m; };
    const left=Math.ceil((lockUntil-Date.now())/1000); if (left>0) return er(T(`Vent ${left} sekunder.`,`Wait ${left} seconds.`));
    if (!ok($('#x-old',f).value,me.code)){ if (++tries>=5){ tries=0; lockUntil=Date.now()+30000; } return er(T('Forkert kode.','Wrong code.')); } tries=0;
    const c=$('#x-1',f).value; if (c.length<4) return er(T('Koden skal være på mindst 4 tegn.','The code must be at least 4 characters.')); if (c!==$('#x-2',f).value) return er(T('De to koder er ikke ens.','The two codes do not match.'));
    me.code=mk(c); writeP(readP().map(p=>p.id===me.id?me:p)); sheet.close(); toast(T('Koden er skiftet.','Code changed.'));
  });
  /* Teksten huskes, til den er sendt, så man kan lukke ruden eller miste forbindelsen uden at skrive forfra */
  let fbText='';
  const FBMAX=1000, fbCount=n=>n>=FBMAX-100?T(n+' af '+FBMAX,n+' of '+FBMAX):'';   // Version 35: vis kun, når man er tæt på grænsen
  document.addEventListener('input',e=>{ if (e.target.id==='fb-t'){ fbText=e.target.value; $('.err',e.target.form).textContent=''; const c=$('.fb-count',e.target.form); if (c) c.textContent=fbCount(fbText.length); } });
  document.addEventListener('submit',e=>{
    const f=e.target.closest('[data-feedback]'); if (!f) return; e.preventDefault(); const er=m=>{ $('.err',f).textContent=m; }, x=$('#fb-t',f).value.trim();
    if (!x){ $('#fb-t',f).focus(); return er(T('Skriv dit forslag først.','Write your suggestion first.')); }
    net(er,async()=>{
      try { await C.feedback(me,x,APPV); }
      catch(e){ if (e&&e.code==='signin') return er(T('Du skal logge ind igen under Mere, før du kan sende. Din tekst bliver her så længe.','Log in again under More before you can send. Your text stays here meanwhile.')); if (navigator.onLine===false) return er(T('Ingen forbindelse. Din tekst bliver her, så prøv igen senere.','No connection. Your text stays here, so try again later.')); throw e; }
      fbText=''; if (f.isConnected) sheet.close(); toast(T('Tak! Dit forslag er sendt.','Thanks! Your suggestion is sent.'));
    });
  });
  window.onBackupFile=raw=>{
    if (!me||demo) return; if (shPicked(raw)) return;
    try { const c0=cleanBackup(JSON.parse(raw.replace(/</g,'‹'))); if (!c0) throw 0; importPending={parsed:c0.p,lost:c0.lost}; currentTab='Indstillinger'; render(); const c=$('.import-confirm'); if (c) c.scrollIntoView({block:'center'}); }
    catch(e){ toast(t('invalidBackupFile')); }
  };
  let asked=false;
  window.updateState=s=>{
    const b=$('[data-app="update"] b'), mine=asked; asked=false; if (b) b.textContent=s==='ready'?T('Brug den nye version nu','Use the new version now'):T('Søg efter opdatering','Check for updates');
    if (s==='ready'&&!working&&untouched()){ N.applyUpdate(); return; }
    if (!me) return; if (s==='ready') toast(mine?T('Der er en ny version.','There is a new version.'):T('Ny version klar. Skift til den under Mere.','New version ready. Switch to it under More.'));
    else if (mine) toast(s==='none'?T('Du har den nyeste version.','You have the latest version.'):T('Kunne ikke søge. Tjek din forbindelse, og prøv igen.','Could not check. Check your connection and try again.'));
  };
  window.appSaved=ok=>{ if (me&&shSaved(ok)) return; const ark=savingSheet; savingSheet=false; if (me) toast(ok?ark?T('Regnearket er gemt.','The spreadsheet is saved.'):T('Dine data er downloadet.','Your data is downloaded.'):T('Filen kunne ikke gemmes.','Could not save the file.')); };
  window.appBack=()=>{
    if (box){ const b=$('[data-go="list"],[data-go="start"],[data-go="login"]:not(.who button),form[data-do="mail"]~[data-go]',box); if (b){ b.click(); return true; } return false; }
    if (swapBack()) return true;
    if (sheet.open){ closeSheet(); return true; }
    if (programBack()) return true;
    if (PAGES.includes(currentTab)){ currentTab=(lastDay&&STATE.program.some(d=>d.day===lastDay))?lastDay:defaultTabForToday(); render(); scrollTo(0,0); return PAGES.includes(currentTab)?false:true; }
    return false;
  };
})();
