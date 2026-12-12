import React, {useEffect,useMemo,useState} from 'react';
import * as XLSX from 'xlsx';
import MapEditor from './components/MapEditor';
import CountyDetailsPanel from './components/CountyDetailsPanel';
import countyShapes from './data/texas-counties.json';
import './styles/app.css';

const clean = x => String(x == null ? '' : x).trim();
const norm = x => clean(x).toLowerCase().replace(/\s+/g,' ');
const roleKeys = ['County Representative','County Chief Justice','County Associate Justice','County Clerk','County Sheriff'];
const modes = {representatives:'Representatives',reseating:'Redeemed / Reseated',members:'Republic Membership',districts:'Districts',offices:'County Positions'};
const P = {yes:'#2676af',no:'#e3c44b',none:'#c4b596',redeemed:'#1e9470',reseated:'#6f4cab'};
function readWorkbook(wb) {
  const rosterSheet=wb.Sheets['Main Roster'];
  if(!rosterSheet) throw Error('The workbook must include a Main Roster tab.');
  const roster=XLSX.utils.sheet_to_json(rosterSheet,{header:1,defval:'',raw:false});
  const headers=roster[3]||[];
  if(norm(headers[0])!=='county'||norm(headers[4])!=='position') throw Error('Expected County in column A and Position in column E on Main Roster, with headers in row 4.');
  const statusSheet=wb.Sheets['County Status'];
  const statusRows=statusSheet?XLSX.utils.sheet_to_json(statusSheet,{header:1,defval:'',raw:false}):[];
  const data={}; const warnings=[];
  for(const row of statusRows.slice(1)){
    const name=clean(row[0]); if(!name)continue;
    data[norm(name)]={name,manualStatus:clean(row[1]),district:clean(row[10]),redeemed:clean(row[11]),reseated:clean(row[12]),memberCount:0,officeCounts:{}};
  }
  for (let i=4;i<roster.length;i++) {
    const row=roster[i],name=clean(row?.[0]),person=clean(row?.[1]),role=clean(row?.[4]);
    if(!name||!person)continue;
    const key=norm(name);
    if(!data[key]) {data[key]={name,manualStatus:'',district:'',redeemed:'',reseated:'',memberCount:0,officeCounts:{}}; warnings.push('Roster county not found in County Status: '+name);}
    if(norm(role)!=='out')data[key].memberCount++;
    const official=roleKeys.find(x=>norm(x)===norm(role));
    if(official)data[key].officeCounts[official]=(data[key].officeCounts[official]||0)+1;
  }
  Object.values(data).forEach(d=>{
    const c=d.officeCounts;
    d.representative=(c['County Representative']||0)>0;
    d.chiefJustice=(c['County Chief Justice']||0)>0;
    d.associateJustices=Math.min(2,c['County Associate Justice']||0);
    d.clerk=(c['County Clerk']||0)>0;
    d.sheriff=(c['County Sheriff']||0)>0;
    d.positionsFilled=Number(d.representative)+Number(d.chiefJustice)+d.associateJustices+Number(d.clerk)+Number(d.sheriff);
    if((c['County Representative']||0)>1)warnings.push(d.name+': multiple County Representatives');
    if((c['County Associate Justice']||0)>2)warnings.push(d.name+': more than two County Associate Justices');
  });
  return {data,warnings};
}
function colorFor(d,mode){
  if(!d)return P.none;
  if(mode==='representatives')return d.representative?P.yes:(d.memberCount?P.no:P.none);
  if(mode==='reseating'){
    if(/^yes$/i.test(d.reseated)||/reseated/i.test(d.manualStatus))return P.reseated;
    if(/^yes$/i.test(d.redeemed)||/redeemed/i.test(d.manualStatus))return P.redeemed;
    if(/reseating/i.test(d.manualStatus))return P.yes;
    return d.memberCount?P.no:P.none;
  }
  if(mode==='members')return d.memberCount>=10?'#14558b':d.memberCount>=5?'#3f89af':d.memberCount>=1?'#9dd0df':P.none;
  if(mode==='offices')return d.positionsFilled>=6?'#137a4b':d.positionsFilled>=3?'#65ab7a':d.positionsFilled>=1?'#dfbc56':P.none;
  if(mode==='districts') {
    if(!d.district)return P.none;
    let hash=0;for(const ch of d.district)hash=(hash*31+ch.charCodeAt(0))>>>0;
    return 'hsl('+hash%360+',58%,57%)';
  }
  return P.none;
}
function App(){
  const [records,setRecords]=useState(()=>{try{return JSON.parse(localStorage.getItem('txCountyRecordsV1')||'{}')}catch{return {}}});
  const [mode,setMode]=useState('representatives');
  const [selected,setSelected]=useState(null);
  const [warnings,setWarnings]=useState([]);
  const [fileName,setFileName]=useState('');
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [mapStyle,setMapStyle]=useState('flat');
  const mapCount=countyShapes.features.length;
  useEffect(()=>{try{localStorage.setItem('txCountyRecordsV1',JSON.stringify(records))}catch{}},[records]);
  async function importFile(ev){
    const file=ev.target.files?.[0];if(!file)return;setLoading(true);setError('');
    try{
      const raw=await file.arrayBuffer();
      const workbook=XLSX.read(raw,{type:'array',bookVBA:false});
      const {data,warnings:issues}=readWorkbook(workbook);
      setRecords(data);setWarnings(issues);setFileName(file.name);
    }catch(err){setError(err.message||String(err))}
    finally{setLoading(false);ev.target.value=''}
  }
  function exportPublic(){
    const countyData=Object.values(records).map(({name,manualStatus,district,redeemed,reseated,memberCount,representative,chiefJustice,associateJustices,clerk,sheriff,positionsFilled})=>({county:name,status:manualStatus,district,redeemed,reseated,members:memberCount,representative,chiefJustice,associateJustices,clerk,sheriff,positionsFilled}));
    const output={schemaVersion:1,generatedAt:new Date().toISOString(),defaultMode:mode,counties:countyData};
    const url=URL.createObjectURL(new Blob([JSON.stringify(output,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='texas-county-public-data.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const county=records[norm(selected)]||null;
  const visible=useMemo(()=>Object.fromEntries(countyShapes.features.map(f=>{
    const name=f.properties.name;
    return [name,{color:colorFor(records[norm(name)],mode)}]
  })),[records,mode]);
  const legend=mode==='representatives'?[['#2676af','County with Representative'],['#e3c44b','Members / no Representative'],['#c4b596','No active members']]:mode==='reseating'?[['#6f4cab','Reseated'],['#1e9470','Redeemed'],['#2676af','Reseating'],['#e3c44b','Members / not designated'],['#c4b596','No active members']]:mode==='members'?[['#14558b','10+ members'],['#3f89af','5–9 members'],['#9dd0df','1–4 members'],['#c4b596','0 members']]:mode==='offices'?[['#137a4b','6 positions filled'],['#65ab7a','3–5 positions'],['#dfbc56','1–2 positions'],['#c4b596','No positions']]:[['#c4b596','Unassigned'],['#3f89af','Districts: unique colors']];
  return <div className="app-container">
    <header className="app-header"><h1>Texas County Map Studio</h1><p>Workbook-driven county mapping · Private roster stays on your computer</p></header>
    <div className="main-content"><aside className="control-panel-sidebar"><div className="control-panel">
      <h2>Workbook & Map</h2>
      <section className="control-section"><h3>Import Master Roster</h3>
       <label className="btn btn-primary" style={{display:'block',cursor:'pointer'}}>Choose Excel .xlsm / .xlsx<input type="file" accept=".xlsx,.xlsm,.xls" style={{display:'none'}} onChange={importFile}/></label>
       <p className="help-text">{loading?'Reading workbook…':fileName||'Select your saved Texas Roster workbook.'}</p>
       {error&&<p role="alert" style={{color:'#b92b33'}}>{error}</p>}
       <p className="help-text">Only county totals and assigned positions are retained for the map. Changes to a local Excel file require re-importing it.</p>
      </section>
      <section className="control-section"><h3>Display Mode</h3><select className="style-select" value={mode} onChange={e=>setMode(e.target.value)}>{Object.entries(modes).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></section>
      <section className="control-section"><h3>Map Style</h3><select className="style-select" value={mapStyle} onChange={e=>setMapStyle(e.target.value)}><option value="flat">Flat</option><option value="embossed">Embossed</option></select></section>
      <section className="control-section"><h3>Legend</h3>{legend.map(([c,label])=><div key={label} style={{display:'flex',gap:9,alignItems:'center',margin:'9px 0'}}><span style={{width:22,height:16,background:c,border:'1px solid #666',display:'inline-block'}}></span><span>{label}</span></div>)}</section>
      <section className="control-section"><h3>Public Export</h3><button className="btn btn-primary" onClick={exportPublic} disabled={!Object.keys(records).length}>Download public county JSON</button><p className="help-text">Review the JSON before adding it to the public website. This action does not publish to GitHub.</p></section>
      <section className="control-section"><h3>Coverage</h3><p>County status records: <strong>{Object.keys(records).length}</strong></p><p>Built-in offline preview: <strong>{mapCount} counties</strong>. The map attempts to load all 254 boundaries online.</p>{mapCount<254&&<p className="help-text" style={{color:'#a55c0d'}}>The connected Studio's existing geometry is incomplete. Map display covers only the included counties until a verified 254-county boundary file is installed.</p>}</section>
      {!!warnings.length&&<section className="control-section"><h3>Review ({warnings.length})</h3><div style={{maxHeight:160,overflowY:'auto'}}>{warnings.map((w,i)=><p className="help-text" key={i}>{w}</p>)}</div></section>}
    </div></aside>
    <main className="map-container"><MapEditor counties={visible} selectedCounty={selected} onCountySelect={setSelected} baseColor="#c4b596" mapStyle={mapStyle}/></main>
    {selected&&<aside className="details-panel-sidebar"><div className="county-details-panel">
      <h2>{selected} <button className="close-btn" onClick={()=>setSelected(null)}>×</button></h2>
      {county?<div className="panel-content"><p><b>Active roster members:</b> {county.memberCount}</p><p><b>County status:</b> {county.manualStatus||'Not specified'}</p><p><b>District:</b> {county.district||'Not assigned'}</p><p><b>Redeemed:</b> {county.redeemed||'Not specified'}</p><p><b>Reseated:</b> {county.reseated||'Not specified'}</p><hr/><p><b>Representative:</b> {county.representative?'Yes':'No'}</p><p><b>Chief Justice:</b> {county.chiefJustice?'Yes':'No'}</p><p><b>Associate Justices:</b> {county.associateJustices} of 2</p><p><b>County Clerk:</b> {county.clerk?'Yes':'No'}</p><p><b>County Sheriff:</b> {county.sheriff?'Yes':'No'}</p></div>:<p>No county data imported.</p>}
    </div></aside>}
    </div>
  </div>;
}
export default App;
