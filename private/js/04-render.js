const computeBeforePerfCache=compute;
let computePerfCache={source:null,entries:new Map()};
compute=function(){
 const source=S.A;
 let key='';
 try{key=JSON.stringify([S.meta,S.rollMap,S.rcMap,S.tenderMap,S.blockMap,S.msrLayout,S.adj])}catch(e){key=String(Date.now())}
 if(computePerfCache.source!==source)computePerfCache={source,entries:new Map()};
 if(source&&computePerfCache.entries.has(key)){const result=computePerfCache.entries.get(key);computePerfCache.entries.delete(key);computePerfCache.entries.set(key,result);return result}
 const result=computeBeforePerfCache();
 if(source){computePerfCache.entries.set(key,result);if(computePerfCache.entries.size>8)computePerfCache.entries.delete(computePerfCache.entries.keys().next().value)}
 return result;
};

const overviewDirtyTabs=new Set(['analytics','commission','clientreport','commissionschedule','flash','locations','reportbuilder','eventClassifications']);
let overviewRenderedSource=null;
function renderOverviewTab(tab){
 if((tab==='clientreport'||tab==='commissionschedule')&&overviewDirtyTabs.has('eventClassifications')){renderEventClassifications();overviewDirtyTabs.delete('eventClassifications')}
 if(overviewDirtyTabs.has(tab)){
  if(tab==='analytics')renderAnalytics();
  else if(tab==='commission')renderCommission();
  else if(tab==='clientreport')renderClientReport(CLIENT_REPORT_MODE);
  else if(tab==='commissionschedule')renderCommissionSchedule();
  else if(tab==='flash'){reportDateControls();renderInternalFlash()}
  else if(tab==='locations')renderLocationMap();
  else if(tab==='reportbuilder')renderReportBuilder();
  overviewDirtyTabs.delete(tab);
 }
}
const showTabBeforePerf=showTab;
showTab=function(tab){showTabBeforePerf(tab);renderOverviewTab(tab)};
overviewRender=function(){
 ['analytics','commission','clientreport','commissionschedule','flash','locations','reportbuilder'].forEach(x=>overviewDirtyTabs.add(x));
 autofillOverviewEvent();
 if(ovPosRoll){
  ovPosRoll.checked=S.meta.posRollEnabled===true;
  ovPosRollThreshold.value=S.meta.posRollThreshold??10000;
  ovPosRollGap.value=S.meta.posRollMaxGap??2;
  const pr=S.A?buildPosDateRoll(S.A):null;
  if(ovPosRollNote)ovPosRollNote.textContent=pr?.enabled?(pr.moved.length?`${pr.moved.length} minor POS date${pr.moved.length===1?'':'s'} will be reassigned.`:'No qualifying minor POS dates found.'):'Off — no POS dates will be reassigned.';
 }
 const printTitle=$('#anPrintTitle');if(printTitle)printTitle.textContent=`${S.meta.event||'Event'} Internal Flash`;
 const has=overviewHasSales();
 $('#gate').style.display='none';$('#main').style.display='block';$('#waitMsg').style.display=has?'none':'';
 if(!has)$('#waitMsg').innerHTML='<b>No Sales Loaded Yet</b><span>Drop your event exports above, or open a saved event.</span>';
 $('#drop').style.display='';$('#warnBar').innerHTML='';renderChips();
 if(has){try{R=compute()}catch(e){R=null;console.warn('Commission tie-out unavailable',e)}}
 const eventEl=$('#evt');if(eventEl)eventEl.innerHTML=`<span class="ev-name">${esc(S.meta.loc||'All locations')}</span><span class="ev-dot"></span><span class="ev-meta">${esc(S.meta.event||'General sales overview')} · ${esc(TZS.find(x=>x[0]===S.meta.tz)?.[1]||S.meta.tz)} · cutoff ${S.meta.cutoff||0}:00</span>`;
 reportDateControls();
 if(S.A!==overviewRenderedSource){overviewRenderedSource=S.A;overviewDirtyTabs.add('eventClassifications')}
 if(!has)showTab('analytics');else renderOverviewTab($('#tabs button.on')?.dataset.tab||'msr');
};
refresh=async function(){if(BUSY)return;overviewRender()};
renderAll=overviewRender;

overviewInvalidateReports=function(){['analytics','commission','clientreport','commissionschedule','flash','locations','reportbuilder','eventClassifications'].forEach(x=>overviewDirtyTabs.add(x));overviewRender()};
const eventClassificationsNode=$('#eventClassifications');
if(eventClassificationsNode&&'IntersectionObserver'in window){const eventClassificationsObserver=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&overviewDirtyTabs.has('eventClassifications')){renderEventClassifications();overviewDirtyTabs.delete('eventClassifications')}},{rootMargin:'160px'});eventClassificationsObserver.observe(eventClassificationsNode)}
let COMM_CARD_INDEX={source:null,mapKey:'',byDate:null};
function commissionCardIndex(){
 const A=S.A,key=JSON.stringify(S.batchMap||{});
 if(COMM_CARD_INDEX.source===A&&COMM_CARD_INDEX.mapKey===key)return COMM_CARD_INDEX.byDate;
 const byDate=new Map(),get=d=>{d=String(d||'').slice(0,10);let x=byDate.get(d);if(!x){x={squareFees:0,batches:new Map()};byDate.set(d,x)}return x};
 for(const x of A?.sq?.dailySummary||[]){const d=String(x.date||'').slice(0,10),fee=Math.abs(+x.fees||0);if(!d||fee<.0005)continue;const z=get(d);if(z.squareFees==null||fee>z.squareFees)z.squareFees=fee}
 const sms=bestSMSFR(A),smsOrders=new Map((sms?.orders||[]).map(o=>[String(o.id||'').trim(),o])),smsCardByDate=new Map();
 for(const p of sms?.pays||[]){if(!/freedompay/i.test(String(p.type||'')))continue;const order=smsOrders.get(String(p.id||'').trim()),d=order?bizDate(hkOf(order.ts)):'';if(d)smsCardByDate.set(d,(smsCardByDate.get(d)||0)+(+p.total||0))}
 const autoBatchDates=new Map();for(const v of A?.batch||[]){if(!v.summary)continue;const totals=new Map();for(const r of v.rows||[])totals.set(r.date,(totals.get(r.date)||0)+(+r.amount||0));for(const [batchDate,total] of totals){const candidates=[...smsCardByDate].filter(([d,amt])=>{const days=(Date.parse(batchDate+'T12:00:00Z')-Date.parse(d+'T12:00:00Z'))/86400000;return days>=0&&days<=3&&Math.abs(total-amt)<.01});if(candidates.length===1)autoBatchDates.set(v.src+'|'+batchDate,candidates[0][0])}}
 for(const v of A?.batch||[])for(const r of v.rows||[]){const date=String(S.batchMap?.[r.key]||autoBatchDates.get(v.src+'|'+r.date)||r.date||'').slice(0,10);if(!date)continue;const z=get(date),k=[date,r.merchantId||r.merchant,r.batch,r.brand,r.cardType,r.area].join('\u0001'),prev=z.batches.get(k);if(!prev||Math.abs(+r.amount||0)>Math.abs(+prev.amount||0))z.batches.set(k,r)}
 COMM_CARD_INDEX={source:A,mapKey:key,byDate,autoBatchDates};return byDate;
}

let CLIENT_SCOPE_CACHE={data:null,key:'',result:null};
const clientCommissionReportDataUncached=clientCommissionReportData;
clientCommissionReportData=function(){
 const data=analyticsData(),scope=$('#clientReportScope')?.value||'event',dates=clientReportDates(),c=commLoad();
 const key=JSON.stringify([scope,dates,S.meta.event,S.meta.loc,S.meta.date,S.meta.tz,S.meta.cutoff,S.batchMap||{},c.rules,c.ccRates,c.allInclusive,c.aiEvents,c.eventClassifications,c.overrides,c.locationMap||{},new Date().toDateString()]);
 if(CLIENT_SCOPE_CACHE.data===data&&CLIENT_SCOPE_CACHE.key===key)return CLIENT_SCOPE_CACHE.result;
 const result=clientCommissionReportDataUncached();CLIENT_SCOPE_CACHE={data,key,result};return result;
};
const CLIENT_CATEGORY_CACHE=new WeakMap();
function clientReportCategoryRows(d){
 const c=commLoad(),cacheKey=JSON.stringify([c.rules,c.eventClassifications,c.overrides,c.locationMap||{}]),cached=CLIENT_CATEGORY_CACHE.get(d);if(cached?.key===cacheKey)return cached.rows;
 const map=new Map();for(const row of d.sourceRows||[]){const rule=commissionRuleForReport(row,row.date),area=rule.roll==='Pavilion'?'Pavilion':rule.roll==='Concessions'?'Concessions':'Other';if(area!=='Concessions'||!rule.on||rule.id==='concessions_catering')continue;
  const raw=String(row.rawLocation||row.location||''),location=String(row.location||'');
  const section=/field\s*club|se\s*club/i.test(raw+' '+location)?'Field Club':/wine\s*garden|gardens?/i.test(raw+' '+location)?'Gardens':/fan\s*fest/i.test(raw+' '+location)?'Fan Fest':/\barea\s*h\b/i.test(raw+' '+location)?'Area H':'Concourse';
  const cat=String(row.category||''),item=String(row.item||''),sub=rule.id==='subcontractor'||/subcontractor|food\s*fleet|food\s*truck/i.test(cat);
  const category=sub?(/food\s*fleet|food\s*truck|\(\s*ff\s*\)/i.test(raw+' '+cat+' '+item)?'Food Fleet':/beverage|nonalcoholic|\bna\b|water|soda|drink/i.test(cat)?'Subcontractor Beverage':'Subcontractor Food'):/\bfood\b/i.test(cat)?'Food':/\bna\b|nonalcoholic|water|soft\s*drink/i.test(cat)?'N/A':/liquor|spirits|cocktail/i.test(cat)?'Liquor':/\bbeer\b|cider|seltzer/i.test(cat)?'Beer':/\bwine\b/i.test(cat)?'Wine':cat||'Other';
  const groupId=(rule.id||rule.label)+'\u0001'+rule.roll,k=section+'\u0001'+category+'\u0001'+groupId,g=map.get(k)||{id:groupId,group:rule.label,roll:rule.roll,section,category,gross:0,refunds:0,discounts:0,net:0};g.gross+=+row.gross||0;g.refunds+=Math.abs(+row.refunds||0);g.discounts+=Math.abs(+row.discounts||0);g.net+=+row.net||0;map.set(k,g)}
 const rows=[...map.values()].sort((a,b)=>a.group.localeCompare(b.group)||b.net-a.net||a.category.localeCompare(b.category));CLIENT_CATEGORY_CACHE.set(d,{key:cacheKey,rows});return rows;
}
const renderClientReportUncached=renderClientReport;
let CLIENT_REPORT_HTML_CACHE={data:null,key:'',html:new Map()};
renderClientReport=function(mode=CLIENT_REPORT_MODE){
 const el=$('#clientReport');if(!el)return;const data=analyticsData(),scope=$('#clientReportScope')?.value||'event',dates=clientReportDates(),c=commLoad();
 const key=JSON.stringify([scope,dates,S.meta.event,S.meta.loc,S.meta.date,S.meta.tz,S.meta.cutoff,S.batchMap||{},c.rules,c.ccRates,c.allInclusive,c.aiEvents,c.eventClassifications,c.overrides,c.locationMap||{},new Date().toDateString()]);
 if(CLIENT_REPORT_HTML_CACHE.data===data&&CLIENT_REPORT_HTML_CACHE.key===key&&CLIENT_REPORT_HTML_CACHE.html.has(mode)){
  CLIENT_REPORT_MODE=mode;el.innerHTML=CLIENT_REPORT_HTML_CACHE.html.get(mode);$$('[data-client-mode]').forEach(b=>b.classList.toggle('active',b.dataset.clientMode===mode));return;
 }
 renderClientReportUncached(mode);CLIENT_REPORT_HTML_CACHE={data,key,html:new Map(CLIENT_REPORT_HTML_CACHE.data===data&&CLIENT_REPORT_HTML_CACHE.key===key?CLIENT_REPORT_HTML_CACHE.html:[])};if(el.innerHTML)CLIENT_REPORT_HTML_CACHE.html.set(mode,el.innerHTML);
};

REF_READY.then(ok=>{if(ok)overviewSync()});
