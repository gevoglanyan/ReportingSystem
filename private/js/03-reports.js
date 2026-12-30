const anFilteredWithDateOverride=anFiltered;
anFiltered=function(data){
  const savedStart=AN.start,savedEnd=AN.end;
  if(AN.eventDate){AN.start=AN.eventDate;AN.end=AN.eventDate}
  const out=anFilteredWithDateOverride(data);
  AN.start=savedStart;AN.end=savedEnd;
  return out;
};

const analyticsDataWithMappings=analyticsData;
analyticsData=function(){
  const d=analyticsDataWithMappings();
  d.__squareCategoryTaxCorrected=true;
  return d;
};

function reportDateChanged(date){
  if(!date)return;
  ovDate.value=date;S.meta.date=date;
  const guess=overviewEventName(date);
  if(guess&&(!String(ovEvent.value||'').trim()||ovEvent.dataset.auto==='true')){ovEvent.value=guess;ovEvent.dataset.auto='true';S.meta.event=guess}
  overviewSync();
}
function reportDateControls(){
  const d=S.meta.date||'';
  ['flashReportDate','clientReportDate','scheduleDate'].forEach(id=>{const e=$('#'+id);if(e)e.value=d});
  const clientScope=$('#clientReportScope'),clientMonth=$('#clientReportMonth'),eventControl=$('#clientEventDateControl'),monthControl=$('#clientMonthControl');
  if(clientMonth&&!clientMonth.value&&d)clientMonth.value=d.slice(0,7);
  if(clientScope){const month=clientScope.value==='month';if(eventControl)eventControl.style.display=month?'none':'';if(monthControl)monthControl.style.display=month?'':'none'}
  const scheduleScope=$('#scheduleScope'),scheduleMonth=$('#scheduleMonth'),scheduleDateControl=$('#scheduleDateControl'),scheduleMonthControl=$('#scheduleMonthControl');
  if(scheduleMonth&&!scheduleMonth.value&&d)scheduleMonth.value=d.slice(0,7);
  if(scheduleScope){const month=scheduleScope.value==='month';if(scheduleDateControl)scheduleDateControl.style.display=month?'none':'';if(scheduleMonthControl)scheduleMonthControl.style.display=month?'':'none'}
  const ed=$('#anEventDate'),rs=$('#anRangeStart'),re=$('#anRangeEnd');
  if(ed)ed.value=AN.eventDate||'';if(rs)rs.value=AN.rangeMode?AN.start:'';if(re)re.value=AN.rangeMode?AN.end:'';
}

function combinedConcessionsPosRows(dates){
 const data=analyticsData(),allowed=new Set(dates||[]),payment=/payment\s*method|card\s*-|card\s*—|tapped|cash|visa|mastercard|amex|discover|apple\s*pay|google\s*pay/i,vnRcDates=new Set((data.venueNextRevenueCenters||[]).map(x=>x.date)),hasVnRc=vnRcDates.size>0,hasVnDayDates=new Set((data.venueNextDayOverDay||[]).map(x=>x.date)),venueNextDetailDates=new Set([...vnRcDates,...hasVnDayDates]);
 const isPrimary=r=>/^(?:VenueNext(?: Day over Day)?|VisioLab|Square(?:\s|$))/i.test(String(r.source||''));
 const rawLocation=r=>String(r.rawLocation||r.location||'(no location)').trim()||'(no location)';

 const isPavilion=r=>{
  const raw=rawLocation(r).trim();
  if(/^VenueNext Day over Day$/i.test(String(r.source||'')))return /^PAV/i.test(raw);
  const text=String([raw,r.location||''].join(' '));
  return !/field\s*club/i.test(text)&&String(r.rollupLocation||locationMappingFor(r.source,raw,r.location).rollup||'').toLowerCase()==='pavilion'
 };
 const classify=r=>{const text=String([r.location,r.rawLocation,r.category,r.item].join(' ')),sub=commRuleFor(r)?.id==='subcontractor'||/subcontractor|food\s*truck|food\s*fleet|\(\s*ff\s*\)/i.test(text),field=/field\s*club/i.test(text);return sub?'BOWL-SUBCONTRACTORS':field?'FIELD CLUB':'BOWL'};
 const relatedClass=vn=>{const related=(data.rows||[]).filter(r=>r.date===vn.date&&/^VenueNext(?: Day over Day)?$/i.test(String(r.source||''))&&rawLocation(r).toLowerCase()===String(vn.location||'').toLowerCase()).map(classify);return related.includes('BOWL-SUBCONTRACTORS')?'BOWL-SUBCONTRACTORS':related.includes('FIELD CLUB')?'FIELD CLUB':classify({source:'VenueNext',location:vn.location,rawLocation:vn.location,item:vn.menu,category:vn.menu})};
 const rowGross=r=>/^VenueNext Day over Day$/i.test(String(r.source||''))?(+r.net||0)+(+r.tax||0)+Math.abs(+r.refunds||0)+Math.abs(+r.discounts||0):(Number.isFinite(+r.gross)?+r.gross:(+r.net||0)+(+r.tax||0));
 const sales=(data.rows||[]).filter(r=>allowed.has(r.date)&&isPrimary(r)&&!/^VenueNext Day over Day$/i.test(String(r.source||''))&&!(venueNextDetailDates.has(r.date)&&/^VenueNext$/i.test(String(r.source||'')))&&!isPavilion(r)&&!anIsRawAllInclusive(r)&&!payment.test(String(r.category||''))).map(r=>({date:r.date,event:chefEventName(r.date),source:r.source,location:r.location||rawLocation(r),rawLocation:rawLocation(r),category:r.category||'Unmapped',item:r.item||'(no item)',orders:0,qty:+r.qty||0,gross:rowGross(r),tax:+r.tax||0,refunds:+r.refunds||0,discounts:+r.discounts||0,net:+r.net||0,classification:classify(r)}));
 const dayRows=(data.venueNextDayOverDay||[]).filter(r=>allowed.has(r.date)&&!isPavilion({source:'VenueNext Day over Day',rawLocation:r.location,location:r.location})&&!/payment\s*method|card\s*-|card\s*—|tapped|cash|visa|mastercard|amex|discover|apple\s*pay|google\s*pay/i.test(String(r.reporting||''))).map(r=>({date:r.date,event:chefEventName(r.date),source:'VenueNext Day over Day',location:r.location,rawLocation:r.location,category:r.reporting||'Unmapped',item:r.item||'(no item)',orders:0,qty:+r.items||0,gross:+r.gross||0,tax:+r.tax||0,refunds:+r.refunds||0,discounts:+r.discounts||0,net:+r.net||0,classification:classify({source:'VenueNext Day over Day',location:r.location,rawLocation:r.location,category:r.reporting,item:r.item})}));
 const vnRows=(data.venueNextRevenueCenters||[]).filter(r=>allowed.has(r.date)&&!hasVnDayDates.has(r.date)&&!isPavilion({source:'VenueNext',rawLocation:r.location,location:r.location})).map(r=>({date:r.date,event:chefEventName(r.date),source:'VenueNext',location:r.location,rawLocation:r.location,category:r.menu||'Revenue Center',item:r.menu||r.location,orders:+r.orders||0,qty:+r.items||0,gross:+r.gross||0,tax:+r.tax||0,refunds:+r.refunds||0,discounts:+r.discounts||0,net:+r.net||0,classification:relatedClass(r)}));
 const refunds=(data.venueNextRefunds||[]).filter(r=>allowed.has(r.date)&&!venueNextDetailDates.has(r.date)&&!isPavilion(r)).map(r=>({date:r.date,event:chefEventName(r.date),source:'VenueNext',location:r.location||rawLocation(r),rawLocation:rawLocation(r),category:'Refund',item:'VenueNext refund',orders:0,qty:0,gross:0,tax:0,refunds:+r.refunds||0,discounts:0,net:0,classification:classify(r)}));
 return sales.concat(dayRows,vnRows,refunds)
}
function combinedConcessionsPosRowsV2Legacy(dates){
 const data=analyticsData(),allowed=new Set(dates||[]),payment=/payment\s*method|card\s*-|card\s*—|tapped|cash|visa|mastercard|amex|discover|apple\s*pay|google\s*pay/i;
 const isPrimary=r=>/^(?:VenueNext|VisioLab|Square(?:\s|$))/i.test(String(r.source||''));
 const rawLocation=r=>String(r.rawLocation||r.location||'(no location)').trim()||'(no location)';
 const isPavilion=r=>String(r.rollupLocation||locationMappingFor(r.source,rawLocation(r),r.location).rollup||'').toLowerCase()==='pavilion';
 const classification=r=>{const text=String([r.location,r.rawLocation,r.category,r.item].join(' ')),sub=commRuleFor(r)?.id==='subcontractor'||/subcontractor|food\s*fleet|\(\s*ff\s*\)/i.test(text),field=/field\s*club/i.test(text);return sub?'BOWL-SUBCONTRACTORS':field?'FIELD CLUB':'BOWL'};
 const sales=(data.rows||[]).filter(r=>allowed.has(r.date)&&isPrimary(r)&&!isPavilion(r)&&!anIsRawAllInclusive(r)&&!payment.test(String(r.category||''))).map(r=>({date:r.date,event:chefEventName(r.date),source:r.source,location:r.location||rawLocation(r),rawLocation:rawLocation(r),category:r.category||'Unmapped',item:r.item||'(no item)',qty:+r.qty||0,gross:+r.gross||0,tax:+r.tax||0,refunds:+r.refunds||0,discounts:+r.discounts||0,net:+r.net||0,classification:classification(r)}));
 const refunds=(data.venueNextRefunds||[]).filter(r=>allowed.has(r.date)&&!isPavilion(r)).map(r=>({date:r.date,event:chefEventName(r.date),source:'VenueNext',location:r.location||rawLocation(r),rawLocation:rawLocation(r),category:'Refund',item:'VenueNext refund',qty:0,gross:0,tax:0,refunds:+r.refunds||0,discounts:0,net:0,classification:classification(r)}));
 return sales.concat(refunds)
}
function combinedConcessionsPosRowsLegacy(dates){
 const allowed=new Set(dates||[]),payment=/payment\s*method|card\s*-|card\s*—|tapped|cash|visa|mastercard|amex|discover|apple\s*pay|google\s*pay/i;
 return (analyticsData().rows||[]).filter(r=>{const rule=commRuleFor(r),source=String(r.source||'');const primary=/^(?:VenueNext|VisioLab|Square(?:\s|$))/i.test(source);return allowed.has(r.date)&&primary&&!anIsRawAllInclusive(r)&&!payment.test(String(r.category||''))&&rule?.roll==='Concessions'}).map(r=>{const text=String([r.location,r.rawLocation,r.category,r.item].join(' ')),sub=commRuleFor(r)?.id==='subcontractor'||/subcontractor|food\s*fleet|\(\s*ff\s*\)/i.test(text),field=/field\s*club/i.test(text);return{date:r.date,event:chefEventName(r.date),source:r.source,location:r.location||r.rawLocation||'(no location)',rawLocation:r.rawLocation||r.location||'(no location)',category:r.category||'Unmapped',item:r.item||'(no item)',qty:+r.qty||0,gross:+r.gross||0,tax:+r.tax||0,refunds:+r.refunds||0,discounts:+r.discounts||0,net:+r.net||0,classification:sub?'BOWL-SUBCONTRACTORS':field?'FIELD CLUB':'BOWL'}})
}
function combinedPosLocation(r){const raw=String(r.rawLocation||r.location||'(no location)').trim()||'(no location)',m=locationMappingFor(r.source,raw,r.location);return m.display||r.location||raw}
function combinedPosEventRows(date,rows){
 const groups=new Map(),add=(location,classification,values)=>{const key=classification+'\u0001'+location,g=groups.get(key)||{location,classification,orders:0,items:0,gross:0,tax:0,refunds:0,discounts:0,net:0};g.orders+=+values.orders||0;g.items+=+values.items||0;g.gross+=+values.gross||0;g.tax+=+values.tax||0;g.refunds+=+values.refunds||0;g.discounts+=+values.discounts||0;g.net+=+values.net||0;groups.set(key,g)};
 const emsLocations=new Set();for(const r of rows.filter(x=>x.date===date)){const location=combinedPosLocation(r);if(/sub\s*[-–—]?\s*ems|ems\s*tent/i.test(String(r.rawLocation||r.location||'')))emsLocations.add(location);add(location,r.classification,{orders:r.orders,items:r.qty,gross:r.gross,tax:r.tax,refunds:r.refunds,discounts:r.discounts,net:r.net})}
 const data=analyticsData(),primary=/^(?:VenueNext|VisioLab|Square)$/i;

 const supplementalBySourceDate=new Map();
 for(const o of data.supplementalOrders||[]){const sourceDate=String(o.sourceDate||o.date||'').slice(0,10),prev=supplementalBySourceDate.get(sourceDate);if(!sourceDate||!o.count)continue;if(!prev||(+o.count||0)>prev.count)supplementalBySourceDate.set(sourceDate,{...o,count:+o.count||0})}
 const supplementalByDate=new Map();
 for(const o of supplementalBySourceDate.values()){const current=supplementalByDate.get(o.date)||{...o,count:0};current.count+=o.count;supplementalByDate.set(o.date,current)}
 const hasSupplemental=supplementalByDate.has(date),hasVnRc=(data.venueNextRevenueCenters||[]).some(r=>r.date===date),hasVnDay=(data.venueNextDayOverDay||[]).some(r=>r.date===date);
 for(const o of data.orders||[]){if(o.date!==date||!primary.test(String(o.source||''))||(hasVnRc&&String(o.source||'').toLowerCase()==='venuenext'))continue;const raw=String(o.location||'(no location)'),m=locationMappingFor(o.source,raw,raw),location=m.display||raw,isEms=/sub\s*[-–—]?\s*ems|ems\s*tent/i.test(raw+' '+location);if(hasSupplemental&&String(o.source||'').toLowerCase()==='square'&&isEms)continue;const match=[...groups.values()].find(g=>g.location===location),classification=match?.classification||(/field\s*club/i.test(raw)?'FIELD CLUB':/subcontractor|food\s*truck/i.test(raw)?'BOWL-SUBCONTRACTORS':'BOWL');add(location,classification,{orders:o.count})}

 if(hasVnDay&&hasVnRc)for(const r of data.venueNextRevenueCenters||[]){if(r.date!==date||isPavilion({source:'VenueNext',rawLocation:r.location,location:r.location}))continue;const location=combinedPosLocation({source:'VenueNext',rawLocation:r.location,location:r.location}),match=[...groups.values()].find(g=>g.location===location),classification=match?.classification||(/field\s*club/i.test(r.location)?'FIELD CLUB':/subcontractor|food\s*truck/i.test(r.menu||'')?'BOWL-SUBCONTRACTORS':'BOWL');add(location,classification,{orders:r.orders})}

 const supplemental=supplementalByDate.get(date);if(supplemental){const ems=[...groups.values()].filter(g=>emsLocations.has(g.location)||/sub\s*[-–—]?\s*ems|ems\s*tent/i.test(g.location)),sub=ems.filter(g=>g.classification==='BOWL-SUBCONTRACTORS'),bowl=ems.filter(g=>g.classification==='BOWL'),subNet=sub.reduce((s,g)=>s+(+g.net||0),0),bowlNet=bowl.reduce((s,g)=>s+(+g.net||0),0),totalNet=subNet+bowlNet,totalCount=Math.max(0,Math.round(+supplemental.count||0));if(ems.length&&totalCount){let subCount=totalNet>0?Math.round(totalCount*subNet/totalNet):0;subCount=Math.max(0,Math.min(totalCount,subCount));const bowlCount=totalCount-subCount;for(const g of bowl){g.orders=bowlCount*(+g.net||0)/Math.max(0.000001,bowlNet||1);g.items=g.orders}for(const g of sub){g.orders=subCount*(+g.net||0)/Math.max(0.000001,subNet||1);g.items=g.orders}for(const g of [...bowl,...sub]){g.orders=Math.round(g.orders);g.items=g.orders}}else if(totalCount){const location=ems[0]?.location||'SUB - EMS';add(location,'BOWL',{orders:totalCount,items:totalCount})}}
 const rank={BOWL:0,'BOWL-SUBCONTRACTORS':1,'FIELD CLUB':2};return [...groups.values()].sort((a,b)=>(rank[a.classification]??9)-(rank[b.classification]??9)||a.location.localeCompare(b.location))}
function combinedConcessionsPosSheet(date,rows){
 const groups=combinedPosEventRows(date,rows),headers=['Revenue Center','Menu','Orders','Items Sold','Gross Sales','Net Tax','Refunds','Discounts','Net Sales'],out=[[chefExcelCell(chefEventName(date)+' | '+date,3)],headers.map(v=>chefExcelCell(v,16))],blank=()=>({orders:0,items:0,gross:0,tax:0,refunds:0,discounts:0,net:0}),sumGroups=part=>part.reduce((a,g)=>{for(const k of Object.keys(a))a[k]+=+g[k]||0;return a},blank()),total=blank();
 for(const classification of ['BOWL','BOWL-SUBCONTRACTORS','FIELD CLUB']){const part=groups.filter(g=>g.classification===classification);if(!part.length)continue;for(const g of part){out.push([g.location,classification,chefExcelCell(Math.round(g.orders||0),6),chefExcelCell(Math.round(g.items||0),6),chefExcelCell(g.gross,2),chefExcelCell(g.tax,2),chefExcelCell(g.refunds,2),chefExcelCell(g.discounts,2),chefExcelCell(g.net,2)])}const sub=sumGroups(part);for(const k of Object.keys(total))total[k]+=sub[k];out.push([chefExcelCell('SUB TOTAL',18),chefExcelCell(classification,18),chefExcelCell(Math.round(sub.orders),21),chefExcelCell(Math.round(sub.items),21),chefExcelCell(sub.gross,22),chefExcelCell(sub.tax,22),chefExcelCell(sub.refunds,22),chefExcelCell(sub.discounts,22),chefExcelCell(sub.net,22)])}
 out.push([chefExcelCell('TOTAL',18),'',chefExcelCell(Math.round(total.orders),21),chefExcelCell(Math.round(total.items),21),chefExcelCell(total.gross,22),chefExcelCell(total.tax,22),chefExcelCell(total.refunds,22),chefExcelCell(total.discounts,22),chefExcelCell(total.net,22)]);
 return{name:('POS '+date.slice(5)+' '+chefEventName(date)).slice(0,31),rows:out,widths:[28,23,12,14,15,14,12,12,15],head:1,money:new Set([4,5,6,7,8]),print:true}
}
function combinedConcessionsPosSheetLegacy(date,rows){
 const groups=combinedPosEventRows(date,rows),headers=['Revenue Center','Menu','Orders','Items Sold','Gross Sales','Net Tax','Refunds','Discounts','Net Sales'],last=headers.length-1,out=[[chefExcelCell(chefEventName(date)+' | '+date,3)],headers.map(v=>chefExcelCell(v,16))];let total={orders:0,items:0,gross:0,tax:0,refunds:0,discounts:0,net:0};for(const classification of ['BOWL','BOWL-SUBCONTRACTORS','FIELD CLUB']){const part=groups.filter(g=>g.classification===classification);if(!part.length)continue;for(const g of part){out.push([g.location,classification,chefExcelCell(g.orders,6),chefExcelCell(g.items,6),chefExcelCell(g.gross,2),chefExcelCell(g.tax,2),chefExcelCell(g.refunds,2),chefExcelCell(g.discounts,2),chefExcelCell(g.net,2)]);for(const k of Object.keys(total))total[k]+=g[k]}const sub=part.reduce((a,g)=>{for(const k of Object.keys(total))a[k]+=g[k];return a},{orders:0,items:0,gross:0,tax:0,refunds:0,discounts:0,net:0});out.push([chefExcelCell('SUB TOTAL',18),chefExcelCell(classification,18),chefExcelCell(sub.orders,21),chefExcelCell(sub.items,21),chefExcelCell(sub.gross,22),chefExcelCell(sub.tax,22),chefExcelCell(sub.refunds,22),chefExcelCell(sub.discounts,22),chefExcelCell(sub.net,22)])}out.push([chefExcelCell('TOTAL',18),'',chefExcelCell(total.orders,21),chefExcelCell(total.items,21),chefExcelCell(total.gross,22),chefExcelCell(total.tax,22),chefExcelCell(total.refunds,22),chefExcelCell(total.discounts,22),chefExcelCell(total.net,22)]);return{name:('POS '+date.slice(5)+' '+chefEventName(date)).slice(0,31),rows:out,widths:[28,23,12,14,15,14,12,12,15],head:1,money:new Set([4,5,6,7,8]),print:true}}
async function exportCombinedConcessionsPos(){
 const dates=clientReportDates(),rows=combinedConcessionsPosRows(dates);if(!rows.length){alert('No dated Square, VenueNext, or VisioLab Concessions sales were found for the selected client-report scope.');return}
 const byDate=new Map();for(const r of rows){const g=byDate.get(r.date)||{date:r.date,event:r.event,square:0,venueNext:0,visioLab:0,bowl:0,subcontractors:0,fieldClub:0,gross:0,tax:0,refunds:0,discounts:0,net:0};const src=String(r.source).toLowerCase();if(src.startsWith('square'))g.square+=r.net;else if(src.startsWith('visiolab'))g.visioLab+=r.net;else g.venueNext+=r.net;if(r.classification==='BOWL-SUBCONTRACTORS')g.subcontractors+=r.net;else if(r.classification==='FIELD CLUB')g.fieldClub+=r.net;else g.bowl+=r.net;g.gross+=r.gross;g.tax+=r.tax;g.refunds+=r.refunds;g.discounts+=r.discounts;g.net+=r.net;byDate.set(r.date,g)}
 const summary=[chefExcelBand('COMBINED CONCESSIONS POS SUMMARY',11,14),['Scope',chefExcelCell('Square + VenueNext + VisioLab · one row per location on each event date · no item or subcategory detail.',15)],['Note',chefExcelCell('BOWL includes all Concessions locations other than Field Club and Subcontractors. Partner Discount and other non-commissionable ERL lines remain excluded from this POS-only report.',15)],[''],['Business date','Event','Square net','VenueNext net','VisioLab net','BOWL net','Subcontractor net','Field Club net','Gross sales','Net tax','Refunds','Discounts','Net sales'].map(v=>chefExcelCell(v,16)),...[...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date)).map((g,i)=>{const s=i%2?17:0;return[chefExcelCell(g.date,s),chefExcelCell(g.event,s),chefExcelCell(g.square,s?20:2),chefExcelCell(g.venueNext,s?20:2),chefExcelCell(g.visioLab,s?20:2),chefExcelCell(g.bowl,s?20:2),chefExcelCell(g.subcontractors,s?20:2),chefExcelCell(g.fieldClub,s?20:2),chefExcelCell(g.gross,s?20:2),chefExcelCell(g.tax,s?20:2),chefExcelCell(g.refunds,s?20:2),chefExcelCell(g.discounts,s?20:2),chefExcelCell(g.net,s?20:2)]})];
 const sheets=[{name:'Summary',rows:summary,widths:[15,30,14,15,14,14,18,15,15,14,12,12,15],head:4,money:new Set([2,3,4,5,6,7,8,9,10,11,12]),print:true},...([...byDate.keys()].sort()).map(date=>combinedConcessionsPosSheet(date,rows))],name='Combined_Concessions_POS_'+dates[0]+'_'+dates[dates.length-1]+'.xlsx';dl(await xlsxBlob(sheets),name);status('Exported '+name+' with one location-level event tab per date and a filterable summary.')
}
function renderInternalFlash(){
  const el=$('#internalFlashPage');if(!el)return;
  const d=commissionRows(),date=d.date||S.meta.date||'';
  if(!date||!d.dataRows){el.innerHTML='<div class="client-report-empty">Load sales reports and select an event date to build the Internal Flash.</div>';return}
  const sub=x=>x.rule?.id==='subcontractor'||/subcontractor/i.test(String(x.group||'')+' '+String(x.rule?.label||'')),sum=rows=>rows.reduce((a,x)=>a+(+x.netOfTax||0),0),gross=rows=>rows.reduce((a,x)=>a+(+x.gross||0),0),con=d.rows.filter(x=>x.roll==='Concessions'&&!sub(x)),pav=d.rows.filter(x=>x.roll==='Pavilion'),subs=d.rows.filter(sub),all=d.rows.filter(x=>x.roll==='Concessions'||x.roll==='Pavilion');
  const projected=clientInputData(commLoad(),date).projectedSales||{};
  const rows=[['Concessions',projected.Concessions,gross(con),gross(con)-(+projected.Concessions||0)],['Pavilion',projected.Pavilion,gross(pav),gross(pav)-(+projected.Pavilion||0)],['Subcontractors',projected.Subcontractors,gross(subs),gross(subs)-(+projected.Subcontractors||0)]];
  const flashRows=analyticsData().rows.filter(r=>r.date===date&&!(!r.ai&&anIsRawAllInclusive(r)));const itemRows=anAggregate(flashRows.filter(r=>!r.ai&&!/all[\s-]*inclusive/i.test(String(r.item||'')+' '+String(r.location||''))),'item').slice(0,10);
  el.innerHTML=`<div class="report-banner"><div class="brand">LEVY</div><h1>${esc(S.meta.event||'Event')} Internal Flash</h1><div class="date">${esc(anDateLabel(date))}</div></div><div class="report-venue">Venue: ${esc(S.meta.loc||'All locations')}</div><div class="report-weather-line"><div class="report-field"><b>Game Start Time</b><span>Complete in the downloadable PDF</span></div><div class="report-field"><b>Weather</b><span>Complete in the downloadable PDF</span></div></div><div class="report-kpis"><div class="report-kpi"><div class="label">Combined gross sales</div><div class="value">${f$(gross(all))}</div><div class="sub">Sales for this event date</div></div><div class="report-kpi"><div class="label">Net of tax</div><div class="value">${f$(sum(all))}</div><div class="sub">After tax and discounts</div></div><div class="report-kpi"><div class="label">Concessions</div><div class="value">${f$(sum(con))}</div><div class="sub">Subcontractors shown separately</div></div><div class="report-kpi"><div class="label">Estimated commission</div><div class="value">${f$(d.commission||0)}</div><div class="sub">Based on configured rates</div></div></div><h2>Projected vs actual net sales</h2><table><thead><tr><th>Area</th><th class="n">Projected sales</th><th class="n">Actual net sales</th><th class="n">Variance</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r[0])}</td><td class="n">${r[1]===''||r[1]==null?'—':f$(+r[1]||0)}</td><td class="n">${f$(r[2])}</td><td class="n">${r[1]===''||r[1]==null?'—':f$(r[3])}</td></tr>`).join('')}</tbody></table><h2>Top items</h2><table><thead><tr><th>Item</th><th>Category</th><th>Location</th><th class="n">Net sales</th><th class="n">Units</th></tr></thead><tbody>${itemRows.length?itemRows.map(x=>{const r=flashRows.find(q=>q.item===x.key);return`<tr><td>${esc(x.key)}</td><td>${esc(r?.category||'')}</td><td>${esc(r?.location||'')}</td><td class="n">${f$(x.net)}</td><td class="n">${num(x.qty)}</td></tr>`}).join(''):'<tr><td colspan="5">No item detail available for this date.</td></tr>'}</tbody></table><div class="report-note">This Internal Flash is held to the selected business date. Event names are filled from the loaded SMS reports when available. Square payment-method rows are excluded, and explicit Square subcontractor categories remain subcontractor sales; EMS Levy food and beverage categories remain regular Levy sales.</div>`;
}
function printInternalFlash(){renderInternalFlash();showTab('flash');document.body.classList.add('internal-flash-print-mode');window.print();setTimeout(()=>document.body.classList.remove('internal-flash-print-mode'),1000)}

const overviewRenderWithReports=overviewRender;
overviewRender=function(){overviewRenderWithReports();reportDateControls();renderInternalFlash();const notes=$('#anAreaNotes');if(notes)notes.querySelectorAll('.an-fill-box').forEach(e=>e.remove())};
renderAll=overviewRender;

$('#flashPrint')?.addEventListener('click',printInternalFlash);
$('#flashPdf')?.addEventListener('click',buildFillableSalesAnalyticsPdfV2);
$('#flashReportDate')?.addEventListener('change',e=>reportDateChanged(e.target.value));
$('#clientReportDate')?.addEventListener('change',e=>reportDateChanged(e.target.value));
$('#clientReportMonth')?.addEventListener('change',()=>renderClientReport(CLIENT_REPORT_MODE));
$('#clientReportScope')?.addEventListener('change',()=>{reportDateControls();renderClientReport(CLIENT_REPORT_MODE)});
$('#scheduleDate')?.addEventListener('change',e=>reportDateChanged(e.target.value));
$('#scheduleMonth')?.addEventListener('change',()=>renderCommissionSchedule());
$('#scheduleScope')?.addEventListener('change',()=>{const month=$('#scheduleMonthControl'),date=$('#scheduleDateControl'),scope=$('#scheduleScope')?.value||'event';if(month)month.style.display=scope==='month'?'':'none';if(date)date.style.display=scope==='month'?'none':'';renderCommissionSchedule()});
$('#scheduleArea')?.addEventListener('change',()=>renderCommissionSchedule());
$('#schedulePrint')?.addEventListener('click',printCommissionSchedule);
$('#clientCombinedPosExport')?.addEventListener('click',exportCombinedConcessionsPos);
$('#anEventDate')?.addEventListener('change',e=>{AN.eventDate=e.target.value;renderAnalytics()});
$('#anRangeStart')?.addEventListener('change',e=>{AN.rangeMode=true;AN.start=e.target.value;renderAnalytics()});
$('#anRangeEnd')?.addEventListener('change',e=>{AN.rangeMode=true;AN.end=e.target.value;renderAnalytics()});
$('#anPrintArea')?.addEventListener('change',e=>{AN.area=e.target.value||'All';renderAnalytics()});
$('#anClearDates')?.addEventListener('click',()=>{AN.eventDate='';AN.rangeMode=false;AN.start=S.meta.date||'';AN.end=S.meta.date||'';renderAnalytics();reportDateControls()});
reportDateControls();
