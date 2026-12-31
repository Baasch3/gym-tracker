/* Workoutmaxing i en browser på iPhone. Erstatter det, Android-appen ellers gør for siden (window.Native). */
{
  const mem = {}, PRE = 'wm-iphone-';
  let L = null; try { localStorage.setItem(PRE+'t','1'); localStorage.removeItem(PRE+'t'); L = localStorage; } catch(e){}
  let S = null; try { S = sessionStorage; } catch(e){}
  const get = k => { try { return (L ? L.getItem(PRE+k) : mem[k]) || ''; } catch(e){ return mem[k]||''; } };
  const del = k => { delete mem[k]; try { if (L) L.removeItem(PRE+k); } catch(e){} };
  const keys = () => L ? Object.keys(L).filter(k=>k.startsWith(PRE)).map(k=>k.slice(PRE.length)) : Object.keys(mem);
  const days = id => keys().filter(k=>k.startsWith(id+'-kopi-')).sort().reverse();
  const put = (k,v) => { if (!L){ mem[k]=v; return true; } try { L.setItem(PRE+k,v); return true; } catch(e){ return false; } };
  const day = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };

  /* PBKDF2 med SHA-256, som svarer med det samme (browserens egen er asynkron) */
  const K=[], H0=[]; for (let n=2;K.length<64;n++){ let p=true; for (let i=2;i*i<=n;i++) if (n%i===0){ p=false; break; } if (p){ const f=x=>((x-Math.floor(x))*2**32)|0; if (H0.length<8) H0.push(f(n**.5)); K.push(f(Math.cbrt(n))); } }
  const W = new Int32Array(64);
  function block(h,m){
    for (let i=0;i<16;i++) W[i]=m[i];
    for (let i=16;i<64;i++){ const a=W[i-15], b=W[i-2]; W[i]=(W[i-16]+W[i-7]+((a>>>7|a<<25)^(a>>>18|a<<14)^a>>>3)+((b>>>17|b<<15)^(b>>>19|b<<13)^b>>>10))|0; }
    let [a,b,c,d,e,f,g,j]=h;
    for (let i=0;i<64;i++){ const x=(j+((e>>>6|e<<26)^(e>>>11|e<<21)^(e>>>25|e<<7))+(e&f^~e&g)+K[i]+W[i])|0, y=(((a>>>2|a<<30)^(a>>>13|a<<19)^(a>>>22|a<<10))+(a&b^a&c^b&c))|0; j=g; g=f; f=e; e=(d+x)|0; d=c; c=b; b=a; a=(x+y)|0; }
    return [h[0]+a|0,h[1]+b|0,h[2]+c|0,h[3]+d|0,h[4]+e|0,h[5]+f|0,h[6]+g|0,h[7]+j|0];
  }
  function sha(h,bytes,before){   // resten af beskeden, når der allerede er regnet på before bytes
    const n=bytes.length, len=Math.ceil((n+9)/64)*64, b=new Uint8Array(len); b.set(bytes); b[n]=128; const v=new DataView(b.buffer); v.setUint32(len-4,(n+before)*8);
    for (let i=0;i<len;i+=64) h=block(h,Array.from({length:16},(_,j)=>v.getInt32(i+j*4))); return h;
  }
  function hash(code,salt){
    const enc=new TextEncoder(); let k=enc.encode(code); if (k.length>64){ const v=new DataView(new ArrayBuffer(32)); sha(H0,k,0).forEach((x,i)=>v.setInt32(i*4,x)); k=new Uint8Array(v.buffer); }
    const pad=x=>{ const b=new Uint8Array(64).fill(x); k.forEach((c,i)=>b[i]^=c); const v=new DataView(b.buffer); return block(H0,Array.from({length:16},(_,j)=>v.getInt32(j*4))); };
    const I=pad(0x36), O=pad(0x5c), tail=h=>[...h,0x80000000|0,0,0,0,0,0,0,768], s=enc.encode(salt), first=new Uint8Array(s.length+4); first.set(s); first[s.length+3]=1;
    let u=block(O,tail(sha(I,first,64))), out=[...u];
    for (let i=1;i<120000;i++){ u=block(O,tail(block(I,tail(u)))); for (let j=0;j<8;j++) out[j]^=u[j]; }
    return out.map(x=>(x>>>0).toString(16).padStart(8,'0')).join('');
  }

  /* Skærmen holdes tændt under træning. Safari slipper den, når siden skjules, så den tages igen bagefter */
  let want=false, lock=null;
  const wake = async()=>{ try { if (want&&!lock&&!document.hidden&&navigator.wakeLock){ lock=await navigator.wakeLock.request('screen'); lock.addEventListener('release',()=>{ lock=null; }); if (!want) lock.release(); } } catch(e){ lock=null; } };
  addEventListener('visibilitychange',wake); addEventListener('click',wake);

  /* WM_WEB: den rigtige webapp med egen adresse. Uden den kører siden som artifact, hvor service worker og deling er spærret */
  const WEB = !!window.WM_WEB, da = /^(da|nb|nn|no)/i.test(navigator.language||'');
  const files = !WEB&&window.claude&&claude.use ? claude.use('downloads').catch(()=>null) : Promise.resolve(null);
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
  const home = navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
  /* iPhones delemenu, hvor filen også kan gemmes i Filer. Skal kaldes direkte fra et tryk */
  function sheetFor(name,data,type){
    if (!navigator.canShare) return null;
    for (const t of [type,'text/plain']){ const f=new File([data],name,{type:t}); if (navigator.canShare({files:[f]})) return navigator.share({files:[f]}); }
    return null;
  }
  const saved = ok => window.appSaved&&appSaved(ok);
  async function file(name,data,type){
    if (WEB){
      const p=iphone&&sheetFor(name,data,type); if (p) return p.then(()=>saved(true),e=>{ if (!e||e.name!=='AbortError') saved(false); });
      const a=document.createElement('a'), u=URL.createObjectURL(new Blob([data],{type})); a.href=u; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(u),60000); return saved(true);
    }
    const d=await Promise.race([files,new Promise(r=>setTimeout(r,4000,null))]);
    if (!d) return saved(false);
    try { await d.save({filename:name,data}); saved(true); } catch(e){ saved(false); }
  }
  let pick=null;
  const dark = matchMedia('(prefers-color-scheme: dark)');
  dark.addEventListener('change',()=>window.appLook&&appLook(dark.matches));

  window.Native = {
    load:get,
    save(k,v){
      if (k.endsWith('-data')){ const id=k.slice(0,-5), c=id+'-kopi-'+day(), old=get(k); if (old&&!get(c)) put(c,old); days(id).slice(5).forEach(del); if (put(k,v)) return true; days(id).slice(1).forEach(del); }
      return put(k,v);
    },
    remove:del,
    wipe(id){ [id+'-data',id+'-rest',...days(id)].forEach(del); },
    backups:id=>JSON.stringify(days(id).map(k=>k.slice(-10))),
    backup:(id,d)=>get(id+'-kopi-'+d),
    hash,
    session(){ try { return S&&S.getItem(PRE+'s')||''; } catch(e){ return ''; } },
    setSession(v){ try { if (S) S.setItem(PRE+'s',v); } catch(e){} },
    lang:()=>/^(da|nb|nn|no)/i.test(navigator.language||'')?'da':'en',
    isDark:()=>dark.matches,
    copy(v){ const old=()=>{ const t=document.createElement('textarea'); t.value=v; t.style.cssText='position:fixed;top:0;opacity:0'; (document.querySelector('dialog[open]')||document.body).appendChild(t); t.select(); try { document.execCommand('copy'); } catch(e){} t.remove(); };
      try { navigator.clipboard.writeText(v).catch(old); } catch(e){ old(); } },
    keepOn(on){ want=!!on; if (on) wake(); else if (lock) lock.release().catch(()=>{}); },
    rest(){},                         // ingen alarm på en låst telefon i en browser
    saveBackup(name,v){ file(name,v,'application/json'); },
    saveFile(name,type,b64){ file(name,new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],{type}),type); },
    openBackup(){
      if (!pick){ pick=document.createElement('input'); pick.type='file'; pick.hidden=true; pick.onchange=async()=>{ const f=pick.files[0]; if (!f) return; let s=''; try { s=await f.text(); } catch(e){} pick.value=''; window.onBackupFile(s); }; document.body.appendChild(pick); }
      pick.click();
    }
  };

  if (WEB){
    const N=window.Native; let reg=null, going=false, seen=Date.now();
    if (iphone&&!home) N.tip=()=>`<p class="tip">${da?'Læg først appen på din hjemmeskærm: Tryk på Safaris Del-knap (den kan ligge under ···), og vælg <b>Føj til hjemmeskærm</b>. Åbn den derfra, og log ind.':'First add the app to your Home Screen: tap the Share button in Safari (it may be under ···) and choose <b>Add to Home Screen</b>. Open it from there and log in.'}</p>`;
    if (iphone&&navigator.canShare) N.share=(name,v)=>{ const p=sheetFor(name,v,'application/json'); if (!p) return false; p.catch(()=>{}); return true; };
    const tell=s=>window.updateState&&updateState(s), ready=()=>!!(reg&&reg.waiting&&navigator.serviceWorker.controller);
    const watch=w=>{ if (w) w.addEventListener('statechange',()=>{ if (w.state==='installed'&&ready()) tell('ready'); }); };
    N.updateReady=ready;
    N.applyUpdate=()=>{ if (!ready()) return; going=true; reg.waiting.postMessage('skift'); };
    N.checkUpdate=()=>{ if (!reg) return tell('error'); reg.update().then(()=>{ if (ready()) tell('ready'); else if (!reg.installing) tell('none'); },()=>tell('error')); };
    if (navigator.serviceWorker){
      navigator.serviceWorker.addEventListener('controllerchange',()=>{ if (going) location.reload(); });
      addEventListener('load',()=>navigator.serviceWorker.register('sw.js').then(r=>{ reg=r; watch(r.installing); r.addEventListener('updatefound',()=>watch(r.installing)); if (ready()) tell('ready'); },()=>{}));
      document.addEventListener('visibilitychange',()=>{ if (!document.hidden&&reg&&Date.now()-seen>600000){ seen=Date.now(); reg.update().catch(()=>{}); } });
    }
    if (navigator.storage&&navigator.storage.persist) navigator.storage.persist().catch(()=>{});
  }
}
