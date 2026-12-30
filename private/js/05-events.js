'use strict';

{
const {supabase,user}=window.flashCloud,BUCKET='flash-files',OPEN_KEY='flashOpenEvent';
let current=null; // the saved event that is open now, if any
const show=(id,on)=>{$(id).style.display=on?'flex':'none'};
const settings=()=>({tz:S.meta.tz,cutoff:S.meta.cutoff,posRollEnabled:S.meta.posRollEnabled,posRollThreshold:S.meta.posRollThreshold,posRollMaxGap:S.meta.posRollMaxGap,location:ovLoc.value.trim()});

$('#acctMail').textContent=user.email||'';$('#acctIni').textContent=(user.email||'?')[0].toUpperCase();
$('#signOut').onclick=async()=>{await window.flashStore.flush();DIRTY=false;await supabase.auth.signOut({scope:'local'});location.reload()};
document.addEventListener('click',e=>{const a=$('#acct');if(a.open&&!a.contains(e.target))a.open=false});
const syncEmpty=()=>{const none=$('#waitMsg').style.display!=='none';document.body.classList.toggle('no-data',none);$('#evSave').disabled=none&&!S.sources.length};
new MutationObserver(syncEmpty).observe($('#waitMsg'),{attributes:true,attributeFilter:['style']});syncEmpty();
$$('.modal').forEach(m=>m.addEventListener('click',e=>{if((e.target===m&&m.id!=='cfmBox')||e.target.closest('[data-close]'))m.style.display='none'}));
document.addEventListener('keydown',e=>{if(e.key==='Escape')['#evBox','#svBox'].forEach(x=>show(x,false))});

$('#evSave').onclick=()=>{if(!S.sources.length)return;$('#svName').value=ovEvent.value.trim()||current?.name||'';$('#svDate').value=ovDate.value||'';$('#svMsg').textContent='';
 $('#svT').textContent=current?'Update Saved Event':'Save Event';
 $('#svInfo').textContent=`Uploads ${S.sources.length} source file${S.sources.length===1?'':'s'} (${fsz(S.sources.reduce((a,s)=>a+s.buf.byteLength,0))}) so anyone on the team can open this event.`;show('#svBox',true);$('#svName').focus()};
$('#svForm').onsubmit=async e=>{e.preventDefault();const go=$('#svGo'),msg=$('#svMsg');go.disabled=true;
 const id=current?.id||crypto.randomUUID(),before=current?.files||[],files=[],added=[];
 try{
  for(const [i,s] of S.sources.entries()){
   const had=before.find(f=>f.sha===s.sha);if(had){files.push(had);continue}
   msg.textContent=`Uploading ${i+1} of ${S.sources.length}…`;
   const path=`${id}/${s.sha.slice(0,16)}`;
   const {error}=await supabase.storage.from(BUCKET).upload(path,new Blob([s.buf]),{upsert:true,contentType:'application/octet-stream'});
   if(error)throw new Error(`${s.name}: ${error.message}`);
   added.push(path);files.push({name:s.name,size:s.size,sha:s.sha,path});
  }
  const row={id,name:$('#svName').value.trim(),event_date:$('#svDate').value||null,location:ovLoc.value.trim(),settings:settings(),files};
  const {error}=await supabase.from('flash_events').upsert(row);if(error)throw error;
  const gone=before.filter(f=>!files.some(x=>x.path===f.path)).map(f=>f.path);if(gone.length)await supabase.storage.from(BUCKET).remove(gone);
  if(!ovEvent.value.trim()&&row.name){ovEvent.value=row.name}if(row.event_date&&row.event_date!==ovDate.value)ovDate.value=row.event_date;
  current=row;DIRTY=false;overviewSync();show('#svBox',false);status(`Saved “${row.name}”.`);
 }catch(err){console.error(err);if(added.length&&!current)await supabase.storage.from(BUCKET).remove(added);msg.textContent=`Couldn't save. ${err.message||''}`}
 go.disabled=false};

const okToClear=()=>!S.sources.some(s=>!current?.files.some(f=>f.sha===s.sha))||confirm('Files you have loaded but not saved will be cleared. Continue?');
async function restart(id){await window.flashStore.flush();DIRTY=false;if(id)sessionStorage.setItem(OPEN_KEY,id);location.reload()}
$('#evNew').onclick=()=>{if(okToClear())restart()};
let events=[];
function drawEvents(){const q=$('#evQ').value.trim().toLowerCase(),list=events.filter(e=>!q||`${e.name} ${e.location}`.toLowerCase().includes(q));
 $('#evList').innerHTML=list.length?list.map(e=>`<div class="ev" data-id="${esc(e.id)}"><div><b>${esc(e.name)}</b><span>${esc([e.event_date?fdate(e.event_date):'No date',e.location,`${e.files.length} file${e.files.length===1?'':'s'}`].filter(Boolean).join(' · '))}</span></div><button class="b sm" type="button" data-open>Open</button><button class="b alt sm" type="button" data-del>Delete</button></div>`).join(''):`<p class="mut">${events.length?'No events match that search.':'No saved events yet. Load your files, then press Save Event.'}</p>`}
$('#evQ').oninput=drawEvents;
$('#evOpen').onclick=async()=>{show('#evBox',true);$('#evMsg').textContent='Loading…';$('#evList').innerHTML='';
 const {data,error}=await supabase.from('flash_events').select('id,name,event_date,location,settings,files').order('event_date',{ascending:false,nullsFirst:false}).order('updated_at',{ascending:false});
 $('#evMsg').textContent=error?"Couldn't load saved events.":'';events=data||[];if(!error)drawEvents()};
$('#evList').onclick=async e=>{const id=e.target.closest('.ev')?.dataset.id,ev=events.find(x=>x.id===id);if(!ev)return;
 if(e.target.closest('[data-open]')){if(okToClear())restart(id)}
 if(e.target.closest('[data-del]')){if(!confirm(`Delete “${ev.name}” for everyone? Its uploaded files are removed too.`))return;
  const {error}=await supabase.from('flash_events').delete().eq('id',id);if(error){$('#evMsg').textContent="Couldn't delete that event.";return}
  if(ev.files.length)await supabase.storage.from(BUCKET).remove(ev.files.map(f=>f.path));
  if(current?.id===id)current=null;events=events.filter(x=>x.id!==id);drawEvents()}};

async function openEvent(id){status('Opening the saved event…');
 try{
  const {data:ev,error}=await supabase.from('flash_events').select('id,name,event_date,location,settings,files').eq('id',id).single();if(error)throw error;
  const files=[];for(const [i,f] of ev.files.entries()){status(`Downloading ${i+1} of ${ev.files.length}…`);
   const {data,error}=await supabase.storage.from(BUCKET).download(f.path);if(error)throw new Error(`${f.name} couldn't be downloaded`);files.push(new File([data],f.name))}
  const m=ev.settings||{};ovEvent.value=ev.name;ovDate.value=ev.event_date||'';ovLoc.value=m.location||'';if(m.tz)ovTz.value=m.tz;if(m.cutoff!=null)ovCut.value=String(m.cutoff);
  ovPosRoll.checked=!!m.posRollEnabled;ovPosRollThreshold.value=m.posRollThreshold??10000;ovPosRollGap.value=m.posRollMaxGap??2;
  current=ev;overviewSync();await addFiles(files);DIRTY=false;
 }catch(err){console.error(err);status(`Couldn't open the event. ${err.message||''}`)}}
const pending=sessionStorage.getItem(OPEN_KEY);sessionStorage.removeItem(OPEN_KEY);
if(pending)REF_READY.then(ok=>ok&&openEvent(pending));
}
