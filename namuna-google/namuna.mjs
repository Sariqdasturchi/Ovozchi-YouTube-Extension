// Google (gemini-3.8-flash-lite-tts) o'zbekcha namunalar. Jami so'rov chegarasi: 12.
import {writeFileSync} from 'node:fs';
const H={'x-goog-api-key':process.env.GEMINI_API_KEY,'content-type':'application/json'}, B='https://generativelanguage.googleapis.com/v1beta/';
const dir=new URL('.',import.meta.url).pathname, model='gemini-3.8-flash-lite-tts';
const text="Okean tubida quyosh nuri yetib bormaydigan joylar bor. Olimlar u yerda hali hech kim ko'rmagan jonzotlarni topishdi. Eng qizig'i, ularning ba'zilari o'zidan yorug'lik chiqaradi.";
const short="Olimlar okean tubida yangi va juda qiziq jonzotni topishdi.";
const style='calm, natural documentary narrator, lively pace, native Uzbek pronunciation';
const wav=p=>{const h=Buffer.alloc(44);h.write('RIFF',0);h.writeUInt32LE(36+p.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(24000,24);h.writeUInt32LE(48000,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(p.length,40);return Buffer.concat([h,p])};
let shown=false;
async function speak(name,voice,t){
 const t0=performance.now(), el=()=>+((performance.now()-t0)/1000).toFixed(2);
 const r=await fetch(B+'interactions',{method:'POST',headers:H,signal:AbortSignal.timeout(60000),body:JSON.stringify({model,stream:true,input:[{type:'user_input',content:[{type:'text',text:t,annotations:[{type:'speech_metadata',style}]}]}],response_format:{type:'audio'},generation_config:{speech_config:[{voice}]}})});
 if(!r.ok){console.log('XATO',name,'HTTP',r.status,(await r.text()).slice(0,3000));return false}
 let first=null,buf='',usage=null,mimes=new Set(),kinds={},err=null;const parts=[],dec=new TextDecoder();
 const walk=(o,k)=>{if(!o||typeof o!=='object')return;if(typeof o.data==='string'&&(o.type==='audio'||/audio/.test(o.mime_type||''))){first??=el();mimes.add(o.mime_type+'@'+(o.sample_rate??o.rate??'?'));parts.push(Buffer.from(o.data,'base64'));return}for(const [a,b] of Object.entries(o)){if(/usage/i.test(a)&&b)usage=b;else walk(b,a)}};
 const ev=l=>{if(!l.startsWith('data:'))return;const d=l.slice(5).trim();if(!d||d==='[DONE]')return;const j=JSON.parse(d);const k=j.event_type??j.type??'?';kinds[k]=(kinds[k]||0)+1;if(/error/i.test(k)||j.error)err=JSON.stringify(j).slice(0,2000);
  if(k==='interaction.completed'||k==='interaction.complete'){usage=j.interaction?.usage??j.usage??usage;if(j.interaction?.steps)return}
  walk(j)};
 for await(const c of r.body){buf+=dec.decode(c,{stream:true});let i;while((i=buf.indexOf('\n'))>=0){ev(buf.slice(0,i).trim());buf=buf.slice(i+1)}}
 if(buf.trim())ev(buf.trim());
 const total=el();
 if(!shown){shown=true;console.log('hodisalar',kinds,'sarlavhalar',[...r.headers].filter(([k])=>/tier|quota|limit|x-gemini/i.test(k)))}
 if(err||!parts.length){console.log('XATO',name,'audio yo\'q',err??JSON.stringify(kinds));return false}
 const pcm=Buffer.concat(parts);
 if(name)writeFileSync(dir+name+'.wav',pcm.subarray(0,4).toString()==='RIFF'?pcm:wav(pcm));
 console.log(JSON.stringify({name:name||'qisqa',voice,first,total,audio:+(pcm.length/48000).toFixed(2),mime:[...mimes],usage}));return true;
}
if(process.argv[2]==='ovozlar'){
 await Promise.all(['Charon','Sadaltager','Iapetus','Vindemiatrix','Sulafat','Kore'].map(async n=>{const r=await fetch(B+'voices?page_size=20&type=prebuilt&search='+n,{headers:H});const j=await r.json();console.log(n,r.status,(j.voices||[]).filter(v=>(v.display_name||v.id).toLowerCase().includes(n.toLowerCase())).map(v=>[v.id,v.gender,v.pitch,v.language_code].join('|')).slice(0,4))}));
}else{
 for(const a of [['1-erkak-charon','Charon',text],['2-erkak-sadaltager','Sadaltager',text],['3-ayol-vindemiatrix','Vindemiatrix',text],['4-ayol-sulafat','Sulafat',text],['','Charon',short],['','Charon',short],['','Charon',short]])
  if(!await speak(...a)){console.log("to'xtadim");break}
 console.log('belgi',text.length,short.length);
}
