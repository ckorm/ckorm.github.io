(()=>{const S=sessionStorage,L=localStorage;const K='__tl_run_key__',T='__tl_run_at__',I='__tl_run_iv__',C='__tl_run_ct__',N='__tl_run_nonce__';
const SP=t=>t.split(':');const R=u=>Uint8Array.from(atob(u),c=>c.charCodeAt(0));
const D=(k,iv,tag,ct)=>{const a=R(ct),b=R(tag),d=new Uint8Array(a.length+b.length);d.set(a);d.set(b,a.length);return crypto.subtle.decrypt({name:'AES-GCM',iv},k,d).then(x=>new Uint8Array(x))};
const GZ=b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
function screen(html){document.body.innerHTML='<div id="startup-status" style="position:fixed;inset:0;display:grid;place-items:center;padding:24px;background:#080b1c;color:#9df0d0;font:14px/1.7 ui-monospace,Consolas,monospace;text-align:center;z-index:999">'+html+'</div>';return document.getElementById('startup-status')}
function askApi(msg){
  const el=screen('<div style="max-width:460px;text-align:left"><h2 style="color:#ffcf5c;font-size:17px;margin:0 0 10px">需要连接游戏后端</h2><p id="tl-msg" style="color:#ffd7dc"></p><p style="color:#a3addb">当前站点只托管了静态密文。请填写后端地址（例如 Render / Railway 给你的 https://xxx.onrender.com），留空则使用同源。</p><div style="display:flex;gap:8px;margin:14px 0"><input id="tl-api" placeholder="https://your-backend.onrender.com" style="flex:1;background:#0f1429;border:1px solid #303a6b;color:#eef1ff;padding:10px 12px;border-radius:10px;font:inherit;outline:none"><button id="tl-go" style="background:#7c6bff;border:0;color:#fff;padding:10px 16px;border-radius:10px;font:inherit;font-weight:700;cursor:pointer">连接并重试</button></div><div style="color:#6f7aa8;font-size:12px">地址会自动保存在本浏览器，下次无需重填。</div></div>');
  document.getElementById('tl-msg').textContent=msg||'';
  document.getElementById('tl-api').value=(L.getItem('tl_api')||window.__TL_API_BASE__||'').replace(/\/+$/,'');
  const go=()=>{L.setItem('tl_api',document.getElementById('tl-api').value.trim().replace(/\/+$/,''));location.reload()};
  document.getElementById('tl-go').onclick=go;
  document.getElementById('tl-api').addEventListener('keydown',e=>{if(e.key==='Enter')go()});
}
(async()=>{
 const st=screen('连接云端 · 下发密文 · 文件比对…');
 const q=new URLSearchParams(location.search).get('api');
 let base=(q||L.getItem('tl_api')||window.__TL_API_BASE__||'').trim().replace(/\/+$/,'');
 let cfg={};
 try{cfg=await (await fetch((base||'')+'/config',{cache:'no-store'})).json()}catch(_){}
 if(!base&&cfg.apiBase)base=cfg.apiBase.replace(/\/+$/,'');
 window.__TL_API_BASE__=base;
 const t0=performance.now();
 const fetchCloud=async (path,options={})=>{
   // 同源 Netlify Server：请求不缓存、不跟随 CDN 缓存的 502
   const res=await fetch(base+path,{cache:'no-store',...options});
   if(!res.ok)throw Object.assign(new Error('__CLOUD_HTTP__'+res.status),{http:res.status});
   return res;
 };
 let keyRaw,sigTok,man;
 try{
   keyRaw=await (await fetchCloud('/cloud/key')).arrayBuffer();
   sigTok=await (await fetchCloud('/cloud/sig')).text();
   man=await (await fetchCloud('/cloud/manifest')).json();
 }catch(e){askApi('游戏服务连接失败（'+(e.http||e.message)+'），无法读取密文配置。');return}
 if(!sigTok.includes(':')){askApi('游戏服务返回的密文签名无效。');return}
 const [iv,tag,ct]=SP(sigTok);
 const vr=await (await fetchCloud('/cloud/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sig:man.sig,ms:Math.round(performance.now()-t0)})})).json();
 if(!vr.ok||vr.sig!==man.sig){askApi('云端文件比对未通过，请确认后端 BUNDLE_KEY 与前端密文包匹配。');return}
 const key=await crypto.subtle.importKey('raw',keyRaw,{name:'AES-GCM'},false,['decrypt']);
 S.setItem(K,btoa(String.fromCharCode(...new Uint8Array(keyRaw))));
 S.setItem(T,String(Date.now()));S.setItem(I,iv);S.setItem(C,ct);S.setItem(N,vr.nonce);
 let css='';
 const html=man.html?await GZ(await D(key,R(SP(man.html)[0]),SP(man.html)[1],SP(man.html)[2])):null;
 for(const tk of man.css.split('\n').filter(Boolean)){const q=SP(tk);css+=await GZ(await D(key,R(q[0]),q[1],q[2]))+'\n'}
 document.body.innerHTML=html||'';
 document.head.appendChild(Object.assign(document.createElement('style'),{textContent:css}));
 const tmp={};
 for(const [p,tk] of Object.entries(man.modules)){
   const q=SP(tk);tmp[p]=URL.createObjectURL(new Blob([await GZ(await D(key,R(q[0]),q[1],q[2]))],{type:'text/javascript'}));
 }
 // 按依赖拓扑改写 ESM 导入为 blob URL
 const srcMap={};
 for(const [p,u] of Object.entries(tmp))srcMap[p]=await (await fetch(u)).text();
 const urls={};
 const resolveSpec=spec=>{
   if(spec.startsWith('blob:'))return null;
   const clean=spec.replace(/^(\.\.?\/)+/,'').replace(/^\//,'');
   const name=clean.endsWith('.js')?clean:clean+'.js';
   return Object.keys(tmp).find(k=>k===name||k.endsWith('/'+name))||null;
 };
 let pending=Object.keys(srcMap);
 for(let pass=0;pass<8&&pending.length;pass++){
   const next=[];
   for(const p of pending){
     let src=srcMap[p];
     const specs=[...src.matchAll(/(from\s*)(['"])([^'"]+)\2/g)].map(m=>m[3]);
     if(specs.map(resolveSpec).filter(Boolean).some(r=>!urls[r])){next.push(p);continue}
     src=src.replace(/(from\s*)(['"])([^'"]+)\2/g,(m,pre,q,spec)=>{
       const full=resolveSpec(spec);return full?pre+q+urls[full]+q:m;
     });
     urls[p]=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
   }
   if(next.length===pending.length)break;
   pending=next;
 }
 for(const p of pending)urls[p]=tmp[p];
 await import(urls['js/app.js']);
})().catch(e=>{screen('加载出错: '+(e&&e.message?e.message:String(e))+'<br><small style="color:#ffd7dc">'+(e&&e.stack?e.stack.split('\n')[1]:'')+'</small>')});
})();
