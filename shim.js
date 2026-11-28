(function(){
  const LS={get(k,d){try{return localStorage.getItem(k)||d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
  const MIME={md:'text/markdown',csv:'text/csv',txt:'text/plain',srt:'text/plain',zip:'application/zip',png:'image/png',jpg:'image/jpeg',mp4:'video/mp4',webm:'video/webm'};
  const b64=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(String(f.result).split(',')[1]);f.readAsDataURL(b)});
  async function callAI(prompt,opts){
    const prov=LS.get('cr_prov','gemini'),key=LS.get('cr_key',''),model=LS.get('cr_model','');
    if(!key){const e=new Error('Chưa nhập API key. Hãy mở mục “Cài đặt AI”.');e.code='no_key';throw e;}
    const im=opts&&opts.images?(opts.images instanceof Blob?[opts.images]:Array.from(opts.images)):[];
    let text;
    if(prov==='gemini'){
      const parts=[{text:prompt}];
      for(const b of im)parts.push({inline_data:{mime_type:b.type||'image/jpeg',data:await b64(b)}});
      const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model||'gemini-flash-latest')+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{parts}],generationConfig:{responseMimeType:'application/json'}})});
      const j=await r.json();if(!r.ok)throw new Error((j.error&&j.error.message)||('Lỗi '+r.status));
      text=j.candidates[0].content.parts.map(p=>p.text||'').join('');
    }else{
      const content=[];
      for(const b of im)content.push({type:'image',source:{type:'base64',media_type:b.type||'image/jpeg',data:await b64(b)}});
      content.push({type:'text',text:prompt});
      const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:model||'claude-sonnet-5-5',max_tokens:8000,messages:[{role:'user',content}]})});
      const j=await r.json();if(!r.ok)throw new Error((j.error&&j.error.message)||('Lỗi '+r.status));
      text=j.content.map(c=>c.text||'').join('');
    }
    text=text.replace(/```json|```/g,'').trim();
    const idx=['[','{'].map(ch=>text.indexOf(ch)).filter(i=>i>=0);
    return JSON.parse(idx.length?text.slice(Math.min(...idx)):text);
  }
  async function saveNative(filename,blob){
    const C=window.Capacitor,P=C&&C.Plugins;
    if(C&&C.isNativePlatform&&C.isNativePlatform()&&P&&P.Filesystem&&P.Share){
      const r=await P.Filesystem.writeFile({path:filename,data:await b64(blob),directory:'CACHE'});
      await P.Share.share({title:filename,url:r.uri,dialogTitle:'Lưu hoặc chia sẻ file'});return true;
    }
    return false;
  }
  window.__CR_LS=LS;
  window.claude={use:async name=>{
    if(name==='sample')return {json:callAI,limits:async()=>({maxPromptBytes:200000,images:{maxCount:1,maxInputBytes:8000000,mediaTypes:['image/jpeg','image/png','image/webp']}})};
    if(name==='downloads')return {save:async({filename,data})=>{
      const ext=filename.split('.').pop();
      const b=data instanceof Blob?data:new Blob([data],{type:(MIME[ext]||'text/plain')+';charset=utf-8'});
      try{if(await saveNative(filename,b))return {ok:true}}catch(e){}
      const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=filename;document.body.append(a);a.click();
      setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);return {ok:true};}};
    return null;
  }};
})();
