// In-memory stand-in for supabase-js, used only by the test runner. Never loaded by the app.
window.SUPABASE_CONFIG={url:'https://mock.supabase.co',anon:'test-anon-key',allowSignup:false};
(function(){
  const store={patients:[],prescriptions:[],clinic_settings:[]};
  window.__store=store;window.__log=[];window.__fail=false;
  let user=null;const listeners=[];
  const fire=(ev,s)=>listeners.forEach(f=>f(ev,s));
  function from(t){
    const st={filters:[],op:'select',payload:null,range:null,single:false};
    const b={
      select(){return b},upsert(p){st.op='upsert';st.payload=p;return b},update(p){st.op='update';st.payload=p;return b},
      eq(k,v){st.filters.push(r=>r[k]===v);return b},is(k,v){st.filters.push(r=>(r[k]??null)===v);return b},in(k,a){st.filters.push(r=>a.includes(r[k]));return b},
      order(){return b},range(a,z){st.range=[a,z];return b},maybeSingle(){st.single=true;return b},
      then(res,rej){return Promise.resolve(run()).then(res,rej)}
    };
    function run(){
      window.__log.push(st.op+':'+t);
      if(window.__fail)return{data:null,error:{message:'network down'}};
      const rows=store[t];
      if(st.op==='upsert'){
        const arr=Array.isArray(st.payload)?st.payload:[st.payload];
        arr.forEach(o=>{const key=t==='clinic_settings'?'clinic_id':'id';const i=rows.findIndex(r=>r[key]===o[key]);if(i>=0)rows[i]={...rows[i],...o};else rows.push({...o})});
        return{error:null};
      }
      const m=rows.filter(r=>st.filters.every(f=>f(r)));
      if(st.op==='update'){m.forEach(r=>Object.assign(r,st.payload));return{error:null}}
      if(st.single)return{data:m[0]||null,error:null};
      const out=st.range?m.slice(st.range[0],st.range[1]+1):m;
      return{data:out,error:null};
    }
    return b;
  }
  const client={
    from,
    rpc:async n=>({data:'clinic-1',error:null}),
    auth:{
      getSession:async()=>({data:{session:user?{user}:null}}),
      signInWithPassword:async({email,password})=>{if(password!=='correct-horse')return{error:{message:'Invalid login credentials'}};user={id:'u1',email};setTimeout(()=>fire('SIGNED_IN',{user}),0);return{error:null}},
      signUp:async()=>({data:{session:null},error:null}),
      resetPasswordForEmail:async()=>({error:null}),
      updateUser:async()=>({error:null}),
      signOut:async()=>{user=null;fire('SIGNED_OUT',null);return{error:null}},
      onAuthStateChange:cb=>{listeners.push(cb)}
    }
  };
  window.supabase={createClient:()=>client};
})();
