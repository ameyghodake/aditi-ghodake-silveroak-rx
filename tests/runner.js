// Browser-based test runner. Open tests/index.html over http://localhost (any static server).
// It loads the real prescription-runtime.html compatibility app into an iframe (with the CSP meta stripped and config swapped),
// drives it like a user, and asserts on the DOM and on the in-page state. Cloud tests use tests/mock-supabase.js.
const BASE=location.href.replace(/tests\/[^/]*$/,'').replace(/[?#].*$/,'');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'expected '+JSON.stringify(b)+' but got '+JSON.stringify(a))};
const ok=(c,m)=>{if(!c)throw new Error(m||'assertion failed')};
const tests=[];const test=(group,name,fn)=>tests.push({group,name,fn});

async function boot({cloud=false}={}){
  localStorage.clear();
  let html=await (await fetch(BASE+'prescription-runtime.html',{cache:'no-store'})).text();
  html=html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/,'')
    .replace('<script src="config.js"></script>',cloud?`<script src="${BASE}tests/mock-supabase.js"></script>`:'<script>window.SUPABASE_CONFIG={url:"",anon:""}</script>')
    .replace('<head>',`<head><base href="${BASE}">`);
  const f=document.createElement('iframe');f.srcdoc=html;document.body.appendChild(f);
  await new Promise(r=>f.onload=r);await sleep(80);
  const w=f.contentWindow,doc=f.contentDocument;
  const app={w,doc,frame:f,
    ev:c=>w.eval(c),
    $:id=>doc.getElementById(id),
    set(id,v){const e=doc.getElementById(id);e.value=v;e.dispatchEvent(new w.Event('input',{bubbles:true}));e.dispatchEvent(new w.Event('change',{bubbles:true}))},
    async waitFor(fn,ms=5000,msg='condition'){const t=Date.now();while(Date.now()-t<ms){try{if(fn())return true}catch(_){}await sleep(40)}throw new Error('timed out waiting for '+msg)},
    toast:()=>doc.getElementById('toast').textContent,
    setClinic(){w.eval("db.settings.reg='DCI-12345';db.settings.phone='9000000000';loadSettings()")},
    fillRx(name='Test Patient',phone='9876543210'){app.set('pName',name);app.set('pPhone',phone);app.set('pAllStatus','none');w.eval("addMed({n:'Clinician-entered medicine',generic:'',strength:'Verified strength',dose:'1 tablet',route:'Oral',frequency:'1-0-1',duration:'5 days',quantity:'10',instructions:'Clinician-entered instruction'})")},
    seedRx(n){w.eval(`for(let i=0;i<${n};i++)db.rx.push({uid:'u'+i,id:Date.now()-i*60000,date:'01 Jan 2026',patient:{name:'Patient '+i,phone:'98765'+String(10000+i),age:'30',gender:'Male',allergies:''},dx:i%3?'Caries':'Pulpitis',meds:[{n:'Med '+i,f:'1-0-1',d:'3 days',i:''}],advice:'',follow:'',sent:i%2===0})`)},
    done(){f.remove()}
  };
  return app;
}
async function login(app){
  await app.waitFor(()=>!app.$('auth').classList.contains('hide')&&!app.$('aGo').disabled,5000,'login screen');
  app.set('aEmail','dr@example.com');app.set('aPw','correct-horse');
  app.$('authForm').requestSubmit();
  await app.waitFor(()=>app.ev('CLOUD.ready'),5000,'cloud ready');
}

// ================= unit =================
test('Unit','esc() escapes HTML',async()=>{const a=await boot();try{eq(a.ev(`esc('<img src=x onerror="a()">&\\'')`),'&lt;img src=x onerror=&quot;a()&quot;&gt;&amp;&#39;')}finally{a.done()}});
test('Unit','normPhone() adds country code to 10-digit numbers and strips junk',async()=>{const a=await boot();try{
  eq(a.ev("normPhone('98765 43210')"),'919876543210');
  eq(a.ev("normPhone('+91 98765-43210')"),'919876543210');
  eq(a.ev("normPhone('09876543210')"),'919876543210');
  eq(a.ev("normPhone('abc')"),'');
}finally{a.done()}});
test('Unit','uuid() produces valid v4 ids',async()=>{const a=await boot();try{ok(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(a.ev('uuid()')))}finally{a.done()}});

// ================= static / assets / security =================
test('Static','every local asset referenced by the page exists (no broken links)',async()=>{
  const html=await (await fetch(BASE+'prescription-runtime.html',{cache:'no-store'})).text();
  const refs=[...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map(m=>m[1]).filter(x=>!x.startsWith('//'));
  ok(refs.length>8,'expected several local references, found '+refs.length);
  for(const r of refs){const res=await fetch(BASE+r,{cache:'no-store'});ok(res.ok,r+' returned '+res.status)}
});
test('Static','every icon used exists in the sprite',async()=>{
  const files=['prescription-runtime.html','js/core.js','js/form.js','js/lists.js','js/reports.js','js/cloud.js','js/main.js','js/send.js','js/lock.js','js/pdf.js'];
  const sprite=await (await fetch(BASE+'icons.svg')).text();const used=new Set();
  for(const f of files){const t=await (await fetch(BASE+f,{cache:'no-store'})).text();
    [...t.matchAll(/icons\.svg#([a-z0-9-]+)/g)].forEach(m=>used.add(m[1]));[...t.matchAll(/ICON\('([a-z0-9-]+)'\)/g)].forEach(m=>used.add(m[1]))}
  ok(used.size>5,'icons found: '+used.size);
  for(const n of used)ok(sprite.includes(`id="${n}"`),'missing icon: '+n);
});
test('Security','page has a CSP and no inline scripts',async()=>{
  const html=await (await fetch(BASE+'prescription-runtime.html',{cache:'no-store'})).text();
  // Vite's React plugin injects this development-only refresh preamble.
  // Ignore only that known tooling snippet; keep the app's inline-script check strict.
  const checkedHtml=html.replace(/<script type="module">[\s\S]*?<\/script>/g,script=>
    script.includes('/@react-refresh') ? '' : script
  );
  ok(/Content-Security-Policy/.test(checkedHtml),'CSP meta missing');
  ok(/script-src 'self' https:\/\/cdn\.jsdelivr\.net/.test(checkedHtml),'script-src not locked down');
  ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(checkedHtml),'inline <script> found');
  ok(!/\son(click|load|error|change|input|submit)=/.test(checkedHtml),'inline event handler found');
});
test('Security','supabase-js is version-pinned with an integrity hash',async()=>{
  const t=await (await fetch(BASE+'js/cloud.js',{cache:'no-store'})).text();
  ok(/supabase-js@\d+\.\d+\.\d+\//.test(t),'not pinned');ok(/sha384-[A-Za-z0-9+/=]{60,}/.test(t),'no SRI hash');
});
test('Security','config.js ships only the publishable key (no secret / service_role)',async()=>{
  const t=await (await fetch(BASE+'config.js',{cache:'no-store'})).text();
  ok(!/service_role|sb_secret_|postgres:\/\//i.test(t),'secret material in config.js');
});
test('Security','user input cannot inject HTML into History or Patients',async()=>{
  const a=await boot();try{
    a.ev(`db.patients.push({uid:'x',name:'<img src=x id=pwn onerror=window.__pwn=1>',phone:'9876543210',age:'',gender:'',allergies:'<b id=pwn2>'});db.rx.push({uid:'y',id:Date.now(),date:'01 Jan 2026',patient:{name:'<img src=x id=pwn3 onerror=window.__pwn=1>',phone:'1'},dx:'<script>1</script>',meds:[{n:'<i id=pwn4>',f:'',d:'',i:''}],advice:'',follow:'',sent:false})`);
    a.w.showTab('patients');a.w.showTab('history');await sleep(150);
    ok(!a.doc.getElementById('pwn')&&!a.doc.getElementById('pwn2')&&!a.doc.getElementById('pwn3')&&!a.doc.getElementById('pwn4'),'injected element rendered');
    ok(!a.w.__pwn,'injected handler ran');
    ok(a.$('hList').textContent.includes('<img src=x'),'name should show as text');
  }finally{a.done()}
});
test('Security','error boundary logs errors and tells the user',async()=>{
  const a=await boot();try{
    a.w.dispatchEvent(new a.w.ErrorEvent('error',{error:new Error('boom-test'),message:'boom-test'}));await sleep(50);
    ok(a.toast().includes('Something went wrong'),'no toast');
    ok(a.w.localStorage.getItem('dentrx.errors').includes('boom-test'),'not logged');
  }finally{a.done()}
});

// ================= workflows (local mode) =================
test('Workflow','Send is blocked until registration number and clinic phone are set',async()=>{
  const a=await boot();try{
    a.fillRx();a.$('consent').checked=true;a.$('sendPDF').click();await sleep(150);
    ok(a.toast().includes('registration number'),'toast: '+a.toast());eq(a.ev('db.rx.length'),0);
    ok(!a.$('t-settings').classList.contains('hide'),'should jump to Settings');
  }finally{a.done()}
});
test('Workflow','Send is blocked until consent is ticked',async()=>{
  const a=await boot();try{
    a.setClinic();a.fillRx();a.w.confirm=()=>true;a.$('sendPDF').click();await sleep(150);
    ok(a.toast().includes('agrees'),'toast: '+a.toast());eq(a.ev('db.rx.length'),0);
  }finally{a.done()}
});
test('Workflow','validation: patient name, medicine, and phone are required',async()=>{
  const a=await boot();try{
    a.setClinic();
    eq(a.ev('validate(true)'),null);ok(a.toast().includes('patient name'));
    a.set('pName','Asha');eq(a.ev('validate(true)'),null);ok(a.toast().includes('medicine'));
    a.ev("addMed({n:'Clinician-entered medicine',strength:'Verified strength',dose:'1 tablet',route:'Oral',frequency:'SOS',duration:'3 days',quantity:'6',instructions:''})");
    a.w.confirm=()=>true;
    a.set('pPhone','123');eq(a.ev('validate(true)'),null);ok(a.toast().includes('valid WhatsApp number'));
    a.set('pPhone','9876543210');ok(a.ev('!!validate(true)'));
  }finally{a.done()}
});
test('Workflow','double-clicking Send saves exactly one prescription',async()=>{
  const a=await boot();try{
    a.setClinic();a.fillRx();a.$('consent').checked=true;a.w.confirm=()=>true;
    a.ev("window.open=()=>({});storeFile=async()=>'downloads';makePDF=async()=>new Blob(['pdf'])");
    a.$('sendPDF').click();a.$('sendPDF').click();a.$('sendPDF').click();
    await a.waitFor(()=>a.ev('db.rx.length')>=1&&a.$('attach').classList.contains('on'),5000,'send finished');await sleep(300);
    eq(a.ev('db.rx.length'),1,'prescriptions saved');eq(a.ev('db.rx[0].sent'),true,'marked as opened');eq(a.$('consent').checked,false,'consent resets');
  }finally{a.done()}
});
test('Workflow','same patient across visits is merged, not duplicated',async()=>{
  const a=await boot();try{
    a.setClinic();a.fillRx('Ravi Kumar','9822012345');a.ev('persist(curRx())');
    a.fillRx('ravi kumar','9822012345');a.ev('persist(curRx())');
    eq(a.ev('db.patients.length'),1,'patients');eq(a.ev('db.rx.length'),2,'rx');
  }finally{a.done()}
});
test('Workflow','History: search, status filter, sort and pagination',async()=>{
  const a=await boot();try{
    a.seedRx(40);a.w.showTab('history');await sleep(100);
    eq(a.doc.querySelectorAll('#hList tr.fi').length,15,'first page');
    a.doc.querySelector('[data-more="hPage"]').click();await sleep(100);
    eq(a.doc.querySelectorAll('#hList tr.fi').length,30,'after show more');
    a.set('hSearch','Patient 7');await sleep(100);
    ok(a.doc.querySelectorAll('#hList tr.fi').length>=1&&a.$('hList').textContent.includes('Patient 7'),'search');
    a.set('hSearch','');a.set('hStatus','saved');await sleep(100);
    ok([...a.doc.querySelectorAll('#hList .pill')].every(p=>p.textContent!=='opened in WhatsApp'),'status filter');
    a.set('hStatus','all');a.set('hSearch','zzzz-no-match');await sleep(100);
    ok(a.$('hList').textContent.includes('No prescriptions match'),'empty state');
  }finally{a.done()}
});
test('Workflow','Patients: search and delete',async()=>{
  const a=await boot();try{
    a.ev("db.patients.push({uid:'a',name:'Meera',phone:'9000011111',age:'',gender:'',allergies:''},{uid:'b',name:'Sunil',phone:'9000022222',age:'',gender:'',allergies:''})");
    a.w.showTab('patients');await sleep(80);eq(a.doc.querySelectorAll('#pList tr.fi').length,2);
    a.set('pSearch','meer');await sleep(80);eq(a.doc.querySelectorAll('#pList tr.fi').length,1);
    a.w.confirm=()=>true;a.doc.querySelector('[data-delpt]').click();await sleep(80);eq(a.ev('db.patients.length'),1);
  }finally{a.done()}
});
test('Workflow','Settings validation rejects bad values and saves good ones',async()=>{
  const a=await boot();try{
    a.set('sCC','9x1');a.$('sSave').click();ok(a.toast().includes('digits'),a.toast());
    a.set('sCC','91');a.set('sDoc','');a.$('sSave').click();ok(a.toast().includes('required'),a.toast());
    a.set('sDoc','Dr. Aditi Ghodake');a.set('sReg','DCI-777');a.set('sPhone','9000000000');a.$('sSave').click();
    eq(a.ev('db.settings.reg'),'DCI-777');
  }finally{a.done()}
});
test('Workflow','backup import adds new prescriptions and skips duplicates and sample data',async()=>{
  const a=await boot();try{
    const mk=(n,demo,language)=>({id:1700000000000+n,date:'01 Jan 2026',demo,language,patient:{name:'Imp '+n,phone:'9111100000'},dx:'x',meds:[{n:'M',f:'1',d:'1',i:''}],advice:'',follow:'',sent:false});
    a.w.importDb({patients:[],rx:[mk(1,false,'mr'),mk(2),mk(3,true)]});eq(a.ev('db.rx.length'),2);
    eq(a.ev("db.rx.find(x=>x.patient.name==='Imp 1').language"),'mr','backup restores prescription language');
    a.w.importDb({patients:[],rx:[mk(1,false,'mr'),mk(2)]});eq(a.ev('db.rx.length'),2,'no duplicates on re-import');
  }finally{a.done()}
});
test('Workflow','screen lock: set PIN, lock, wrong PIN rejected, right PIN unlocks',async()=>{
  const a=await boot();try{
    a.set('pinNew','12');a.$('pinSet').click();await sleep(100);ok(a.toast().includes('4 to 6'));
    a.set('pinNew','4821');a.$('pinSet').click();await sleep(200);ok(a.$('pinState').textContent.includes('ON'));
    ok(!a.w.localStorage.getItem('dentrx.pin').includes('4821'),'PIN must be stored hashed');
    a.w.lockNow();ok(!a.$('lock').classList.contains('hide'));
    a.set('lockPin','0000');a.$('lockForm').requestSubmit();await sleep(200);ok(!a.$('lock').classList.contains('hide'),'wrong PIN');
    a.set('lockPin','4821');a.$('lockForm').requestSubmit();await sleep(200);ok(a.$('lock').classList.contains('hide'),'right PIN');
  }finally{a.done()}
});
test('Workflow','Reports render with sample data (KPIs, charts, heatmap) without errors',async()=>{
  const a=await boot();try{
    a.w.confirm=()=>true;a.w.showTab('reports');a.w.toggleDemo();await sleep(500);
    ok(a.doc.querySelectorAll('.kpis .kt').length>=4,'kpi tiles');ok(a.doc.querySelector('.heat'),'heatmap');ok(a.doc.querySelector('svg[aria-label="Column chart"]'),'chart');
    eq(a.w.localStorage.getItem('dentrx.errors'),null,'errors logged');
  }finally{a.done()}
});
test('Workflow','navigation marks the current tab for assistive tech',async()=>{
  const a=await boot();try{
    for(const t of ['patients','history','reports','settings','new']){a.w.showTab(t);const cur=a.doc.querySelectorAll('nav [aria-current="page"]');eq(cur.length,1,t);eq(cur[0].dataset.t,t)}
  }finally{a.done()}
});
test('Workflow','system status panel lists version, mode and sync state',async()=>{
  const a=await boot();try{a.w.showTab('settings');const t=a.$('statBox').textContent;ok(t.includes('2.3.0')&&t.includes('Local')&&t.includes('Online'),t)}finally{a.done()}
});

// ================= cloud mode (mock Supabase) =================
test('Cloud','shows the login screen, rejects a wrong password, accepts the right one',async()=>{
  const a=await boot({cloud:true});try{
    await a.waitFor(()=>!a.$('auth').classList.contains('hide')&&!a.$('aGo').disabled,5000,'login');
    ok(a.$('aSignupWrap').classList.contains('hide'),'sign-up link must be hidden');
    a.set('aEmail','dr@example.com');a.set('aPw','wrong-password');a.$('authForm').requestSubmit();
    await a.waitFor(()=>a.$('aMsg').textContent.includes('Invalid'),3000,'error message');
    ok(!a.ev('CLOUD.ready'),'must not be signed in');
    await login(a);ok(a.$('auth').classList.contains('hide'),'login overlay should close');
  }finally{a.done()}
});
test('Cloud','saving a prescription syncs patient + prescription once, with correct fields',async()=>{
  const a=await boot({cloud:true});try{
    await login(a);a.setClinic();a.$('langMr').click();a.fillRx('Cloud Patient','9812345678');
    a.set('pDiabetes','yes');a.set('pHypertension','yes');
    a.set('pBpSystolic','136');a.set('pBpDiastolic','84');
    a.set('pGlucoseType','random');a.set('pGlucose','142');a.set('pHbA1c','6.8');
    a.ev('persist(curRx())');
    await a.waitFor(()=>a.w.__store.prescriptions.length===1,5000,'rx synced');
    const rx=a.w.__store.prescriptions[0],pt=a.w.__store.patients[0];
    eq(rx.clinic_id,'clinic-1');eq(rx.patient_id,pt.id,'FK');eq(rx.meds[0].n,'Clinician-entered medicine');eq(pt.name,'Cloud Patient');
    eq(rx.patient._prescriptionLanguage,'mr','prescription language persisted in cloud JSON');
    eq(rx.patient.diabetesStatus,'yes','diabetes history persisted in visit snapshot');
    eq(rx.patient.hypertensionStatus,'yes','hypertension history persisted in visit snapshot');
    eq(rx.patient.bpSystolic,'136','systolic pressure persisted in visit snapshot');
    eq(rx.patient.bpDiastolic,'84','diastolic pressure persisted in visit snapshot');
    eq(rx.patient.glucoseType,'random','glucose test type persisted in visit snapshot');
    eq(rx.patient.glucoseValue,'142','glucose reading persisted in visit snapshot');
    eq(rx.patient.hba1c,'6.8','HbA1c persisted in visit snapshot');
    eq(a.ev('db.patients[0].bpSystolic'),'136','latest BP retained in patient profile');
    eq(a.ev('db.rx[0].language'),'mr','prescription language retained locally');
    await a.ev('syncNow()');await a.ev('syncNow()');
    eq(a.w.__store.prescriptions.length,1,'idempotent upsert');eq(a.ev('anyDirty()'),false,'dirty flags cleared');
    await a.ev('loadAll()');
    eq(a.ev('db.rx[0].language'),'mr','language restored from cloud history');
    eq(a.ev('db.rx[0].patient.name'),'Cloud Patient','patient data restored');
    eq(a.ev('db.patients[0].bpSystolic'),'136','BP profile reconstructed from visit snapshot');
    eq(a.ev('db.patients[0].glucoseValue'),'142','glucose profile reconstructed from visit snapshot');
    eq(a.ev('db.patients[0].diabetesStatus'),'yes','diabetes status reconstructed from visit snapshot');
  }finally{a.done()}
});
test('Cloud','failed sync backs off exponentially (bounded), then recovers with no data loss',async()=>{
  const a=await boot({cloud:true});try{
    await login(a);a.setClinic();a.fillRx('Offline Patient','9812345679');
    a.w.__fail=true;a.ev('persist(curRx())');
    const delays=[];
    for(let i=0;i<4;i++){await a.ev('syncNow()');delays.push(a.ev('CLOUD.nextRetry-Date.now()'))}
    eq(a.ev('CLOUD.fails'),4,'failure count');ok(a.$('syncPill').className.includes('err'),'pill should show error');
    ok(delays[0]>=3500&&delays[0]<=6500,'first delay ~5s, got '+delays[0]);
    ok(delays[3]>delays[1],'delay should grow: '+delays.join(','));
    ok(delays.every(d=>d<=360000),'delay must be capped');
    ok(a.ev('anyDirty()'),'data must stay queued while offline');
    a.w.__fail=false;await a.ev('syncNow()');
    eq(a.ev('CLOUD.fails'),0,'failures reset');eq(a.w.__store.prescriptions.length,1,'data arrived');eq(a.ev('anyDirty()'),false);
  }finally{a.done()}
});
test('Cloud','deleting a prescription is a soft delete on the server',async()=>{
  const a=await boot({cloud:true});try{
    await login(a);a.setClinic();a.fillRx('Del Patient','9812345680');a.ev('persist(curRx())');
    await a.waitFor(()=>a.w.__store.prescriptions.length===1,5000,'synced');
    a.w.confirm=()=>true;a.ev('delRx(0)');await a.waitFor(()=>a.w.__store.prescriptions[0].deleted_at,5000,'soft delete');
    eq(a.w.__store.prescriptions.length,1,'row must be kept for the audit trail');
  }finally{a.done()}
});
test('Cloud','reloading from the server returns what was saved (and hides deleted rows)',async()=>{
  const a=await boot({cloud:true});try{
    await login(a);a.setClinic();
    for(const n of ['A','B']){a.fillRx('Reload '+n,'98123456'+(n==='A'?'01':'02'));a.ev('persist(curRx())')}
    await a.waitFor(()=>a.w.__store.prescriptions.length===2,5000,'synced');
    a.w.__store.prescriptions[0].deleted_at='2026-01-01';
    await a.ev('loadAll()');eq(a.ev('db.rx.length'),1,'deleted row hidden');
  }finally{a.done()}
});
test('Cloud','signing out clears patient data from the screen',async()=>{
  const a=await boot({cloud:true});try{
    await login(a);a.setClinic();a.fillRx('Secret Patient','9812345681');a.ev('persist(curRx())');
    await a.waitFor(()=>a.w.__store.prescriptions.length===1,5000,'synced');
    a.$('signOut').click();await a.waitFor(()=>!a.$('auth').classList.contains('hide'),5000,'login screen');
    eq(a.ev('db.rx.length'),0);eq(a.ev('db.patients.length'),0);ok(!a.doc.body.innerText.includes('Secret Patient')||a.$('auth').offsetParent!==null);
  }finally{a.done()}
});

// ================= run =================
(async()=>{
  const out=document.getElementById('out');let pass=0,fail=0,group='';
  for(const t of tests){
    if(t.group!==group){group=t.group;const h=document.createElement('h3');h.textContent=group;out.appendChild(h)}
    const row=document.createElement('div');
    try{await Promise.race([t.fn(),new Promise((_,rej)=>setTimeout(()=>rej(new Error('test timed out after 20s')),20000))]);pass++;row.className='ok';row.textContent='✓ '+t.name}
    catch(e){fail++;row.className='bad';row.textContent='✗ '+t.name;const p=document.createElement('pre');p.textContent=e.message;row.appendChild(p)}
    out.appendChild(row);
  }
  document.getElementById('summary').textContent=`${fail?'FAIL':'PASS'}: ${pass} passed, ${fail} failed, ${tests.length} total`;
  document.title=(fail?'FAIL ':'PASS ')+pass+'/'+tests.length;
  window.__result={pass,fail,total:tests.length};
})();
