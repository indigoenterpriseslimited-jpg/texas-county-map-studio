import React, {useEffect,useMemo,useState} from 'react';
import * as XLSX from 'xlsx';
import MapEditor from './components/MapEditor';
import './styles/app.css';

const clean = x => String(x == null ? '' : x).trim();
const norm = x => clean(x).toLowerCase().replace(/\s+/g,' ');
const roleKeys = ['County Representative','County Chief Justice','County Associate Justice','County Clerk','County Sheriff'];
const modes = {members:'Republic Population',districts:'Districts',representatives:'Representative — Verified / Unverified',reseating:'Status — Reseating / Redeemed / Reinhabited',offices:'County Positions'};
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
    data[norm(name)]={name,manualStatus:(/^=/.test(clean(row[9]))?'':clean(row[9]))||(/^=/.test(clean(row[1]))?'':clean(row[1])),district:clean(row[10])||clean(row[15]),redeemed:clean(row[11]),reseated:clean(row[12]),verification:clean(row[17]),reinhabited:clean(row[18]),memberCount:0,officeCounts:{}};
  }
  for (let i=4;i<roster.length;i++) {
    const row=roster[i],name=clean(row?.[0]),person=clean(row?.[1]),role=clean(row?.[4]);
    if(!name||!person)continue;
    const key=norm(name);
    if(!data[key]) {data[key]={name,manualStatus:'',district:'',redeemed:'',reseated:'',verification:'',reinhabited:'',memberCount:0,officeCounts:{}}; warnings.push('Roster county not found in County Status: '+name);}
    const memberStatus=norm(row?.[13]);
    if(norm(role)==='out'||['inactive','pending','withdrawn','deceased'].includes(memberStatus)) continue;
    data[key].memberCount++;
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
    for(const r of ['County Chief Justice','County Clerk','County Sheriff'])if((c[r]||0)>1)warnings.push(d.name+': multiple '+r);
  });
  return {data,warnings};
}
function colorFor(d,mode){
  if(!d)return P.none;
  if(mode==='representatives')return d.representative?(/verified/i.test(d.verification)&&!/unverified|not verified/i.test(d.verification)?'#238269':'#e3c44b'):(d.memberCount?'#d87758':P.none);
  if(mode==='reseating'){
    if(/^yes$/i.test(d.reinhabited)||/reinhabited/i.test(d.manualStatus))return '#244f9a';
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
  const [mode,setMode]=useState('members');
  const [selected,setSelected]=useState(null);
  const [warnings,setWarnings]=useState([]);
  const [fileName,setFileName]=useState('');
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [mapStyle,setMapStyle]=useState('flat');
  const [view,setView]=useState('map');
  const [githubToken,setGithubToken]=useState('');
  const [publishMessage,setPublishMessage]=useState('');
  const [publishing,setPublishing]=useState(false);
  const [countySearch,setCountySearch]=useState('');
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
  function publicPayload(){
    const countyData=Object.values(records).map(({name,manualStatus,district,redeemed,reseated,reinhabited,verification,memberCount,representative,chiefJustice,associateJustices,clerk,sheriff,positionsFilled})=>({county:name,status:manualStatus,district,redeemed,reseated,reinhabited,representativeVerification:verification,members:memberCount,representative,chiefJustice,associateJustices,clerk,sheriff,positionsFilled}));
    return {schemaVersion:1,generatedAt:new Date().toISOString(),defaultMode:mode,counties:countyData};
  }
  function exportPublic(){
    const output=publicPayload();
    const url=URL.createObjectURL(new Blob([JSON.stringify(output,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='county-data.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function publish(){
    if(!githubToken.trim()){setPublishMessage('A GitHub fine-grained token with Contents: Read and write permission for texas-county-public-map is required.');return;}
    if(!Object.keys(records).length){setPublishMessage('Import a roster first.');return;}
    if(!window.confirm('Publish reviewed county-level totals and position occupancy to the public Texas map?'))return;
    setPublishing(true);setPublishMessage('Publishing…');
    try{
      const repo='indigoenterpriseslimited-jpg/texas-county-public-map',file='county-data.json';
      const endpoint='https://api.github.com/repos/'+repo+'/contents/'+file;
      const headers={'Accept':'application/vnd.github+json','Authorization':'Bearer '+githubToken.trim(),'X-GitHub-Api-Version':'2022-11-28'};
      const previous=await fetch(endpoint,{headers});
      let sha;
      if(previous.ok)sha=(await previous.json()).sha;
      else if(previous.status!==404)throw Error('Cannot read publishing destination: HTTP '+previous.status+' '+(await previous.text()).slice(0,180));
      const content=JSON.stringify(publicPayload(),null,2);
      const bytes=new TextEncoder().encode(content);
      let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);
      const body={message:'Publish reviewed Texas county map data from Studio',content:btoa(binary),branch:'main'};
      if(sha)body.sha=sha;
      const response=await fetch(endpoint,{method:'PUT',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(body)});
      if(!response.ok)throw Error('GitHub rejected publication: HTTP '+response.status+' '+(await response.text()).slice(0,200));
      setPublishMessage('Published county-data.json to the public-map repository. GitHub Pages may take a short period to deploy.');
    }catch(e){setPublishMessage('Publication failed: '+(e.message||String(e)));}
    finally{setPublishing(false)}
  }
  const publicData=useMemo(()=>publicPayload(),[records,mode]);
  const county=records[norm(selected)]||null;
  const countyNames=useMemo(()=>Object.values(records).filter(d=>d.name.toLowerCase().includes(countySearch.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name)),[records,countySearch]);
  const legend=mode==='representatives'?[['#238269','Verified Representative'],['#e3c44b','Unverified Representative'],['#d87758','Members / no Representative'],['#c4b596','No active members']]:mode==='reseating'?[['#244f9a','Reinhabited'],['#6f4cab','Reseated'],['#1e9470','Redeemed'],['#2676af','Reseating'],['#e3c44b','Members / not designated'],['#c4b596','No active members']]:mode==='members'?[['#14558b','10+ members'],['#3f89af','5–9 members'],['#9dd0df','1–4 members'],['#c4b596','0 members']]:mode==='offices'?[['#137a4b','6 positions filled'],['#65ab7a','3–5 positions'],['#dfbc56','1–2 positions'],['#c4b596','No positions']]:[['#c4b596','Unassigned'],['#3f89af','Districts: unique colors']];
  return <div className="app-container">
    <header className="app-header"><h1>Texas County Map Studio</h1><p>Workbook-driven county mapping · Private roster stays on your computer</p></header>
    <div className="main-content"><aside className="control-panel-sidebar"><div className="control-panel">
      <h2>Workbook & Map</h2>
      <section className="control-section"><h3>Import Master Roster</h3>
       <label htmlFor="master-roster-import" style={{position:'relative',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:7,minHeight:120,boxSizing:'border-box',width:'100%',padding:'15px 12px',background:'#eaf4fc',border:'2px dashed #176b9e',borderRadius:10,textAlign:'center',color:'#123955',cursor:'pointer',overflow:'hidden'}}>
         <span style={{fontSize:26,lineHeight:1}} aria-hidden="true">▣</span>
         <strong style={{display:'block',fontSize:15}}>Choose Excel Workbook</strong>
         <span style={{fontSize:12}}>Click anywhere in this box to browse</span>
         <span style={{fontSize:12,opacity:.85}}>Accepts .xlsm, .xlsx, .xls</span>
         <input id="master-roster-import" aria-label="Choose Excel workbook to import" type="file" accept=".xlsx,.xlsm,.xls" onChange={importFile} style={{position:'absolute',inset:0,width:'100%',height:'100%',opacity:0,cursor:'pointer'}}/>
       </label>
       <p className="help-text">{loading?'Reading workbook…':fileName||'Select your saved Texas Roster workbook.'}</p>
       {error&&<p role="alert" style={{color:'#b92b33'}}>{error}</p>}
       <p className="help-text">Only county totals and assigned positions are retained for the map. Changes to a local Excel file require re-importing it.</p>
      </section>
      <section className="control-section"><h3>Display Mode</h3><select className="style-select" value={mode} onChange={e=>setMode(e.target.value)}>{Object.entries(modes).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></section>
      <section className="control-section"><h3>Studio Views</h3><div style={{display:'flex',gap:6,flexWrap:'wrap'}}><button className="btn btn-primary" onClick={()=>setView('map')}>Map Preview</button><button className="btn btn-primary" onClick={()=>setView('counties')}>County Positions</button></div></section>
      <section className="control-section"><h3>Legend</h3>{legend.map(([c,label])=><div key={label} style={{display:'flex',gap:9,alignItems:'center',margin:'9px 0'}}><span style={{width:22,height:16,background:c,border:'1px solid #666',display:'inline-block'}}></span><span>{label}</span></div>)}</section>
      <section className="control-section"><h3>Publish to Website</h3><button className="btn btn-primary" onClick={exportPublic} disabled={!Object.keys(records).length}>Download Public County JSON</button><p className="help-text">To publish directly, provide a fine-grained GitHub token scoped only to texas-county-public-map (Contents: Read and write). It is held in memory for this session, never saved.</p><input type="password" className="text-input" style={{width:'100%'}} placeholder="GitHub publish token" autoComplete="off" value={githubToken} onChange={e=>setGithubToken(e.target.value)}/><button className="btn btn-primary" style={{marginTop:8}} onClick={publish} disabled={publishing||!Object.keys(records).length}>{publishing?'Publishing…':'Publish to Public Website'}</button>{publishMessage&&<p className="help-text" role="status">{publishMessage}</p>}</section>
      <section className="control-section"><h3>Coverage</h3><p>County status records: <strong>{Object.keys(records).length}</strong></p><p>Map geometry: <strong>254 counties</strong> (shared with public site).</p></section>
      {!!warnings.length&&<section className="control-section"><h3>Review ({warnings.length})</h3><div style={{maxHeight:160,overflowY:'auto'}}>{warnings.map((w,i)=><p className="help-text" key={i}>{w}</p>)}</div></section>}
    </div></aside>
    <main className="map-container">{view==='map'?<MapEditor publicData={publicData} mode={mode}/>:<div style={{padding:15,overflow:'auto',height:'100%',width:'100%',background:'#fff'}}><h2>County Status & Positions</h2><p>Automatically derived from the Main Roster assigned Position column. Redeemed, Reseated, and District remain manual County Status fields.</p><input className="text-input" value={countySearch} onChange={e=>setCountySearch(e.target.value)} placeholder="Search county" style={{width:'100%',maxWidth:330,marginBottom:12}}/><table style={{borderCollapse:'collapse',width:'100%',fontSize:13}}><thead><tr>{['County','Members','Representative','Chief Justice','Associate Justices','Clerk','Sheriff','District','Redeemed','Reseated'].map(h=><th key={h} style={{padding:7,borderBottom:'2px solid #aaa',textAlign:'left'}}>{h}</th>)}</tr></thead><tbody>{countyNames.map(d=><tr key={d.name} onClick={()=>setSelected(d.name)} style={{cursor:'pointer',background:selected===d.name?'#e9f5ff':'transparent'}}><td style={{padding:6,borderBottom:'1px solid #ddd'}}>{d.name}</td><td>{d.memberCount}</td><td>{d.representative?(d.verification||'Unverified'):'Vacant'}</td><td>{d.chiefJustice?'Filled':'Vacant'}</td><td>{d.associateJustices}/2</td><td>{d.clerk?'Filled':'Vacant'}</td><td>{d.sheriff?'Filled':'Vacant'}</td><td>{d.district||'—'}</td><td>{d.redeemed||'—'}</td><td>{d.reseated||'—'}</td></tr>)}</tbody></table></div>}</main>
    {selected&&<aside className="details-panel-sidebar"><div className="county-details-panel">
      <h2>{selected} <button className="close-btn" onClick={()=>setSelected(null)}>×</button></h2>
      {county?<div className="panel-content"><p><b>Active roster members:</b> {county.memberCount}</p><p><b>County status:</b> {county.manualStatus||'Not specified'}</p><p><b>District:</b> {county.district||'Not assigned'}</p><p><b>Redeemed:</b> {county.redeemed||'Not specified'}</p><p><b>Reseated:</b> {county.reseated||'Not specified'}</p><p><b>Reinhabited:</b> {county.reinhabited||'Not specified'}</p><p><b>Representative verification:</b> {county.verification||'Unverified'}</p><hr/><p><b>Representative:</b> {county.representative?'Yes':'No'}</p><p><b>Chief Justice:</b> {county.chiefJustice?'Yes':'No'}</p><p><b>Associate Justices:</b> {county.associateJustices} of 2</p><p><b>County Clerk:</b> {county.clerk?'Yes':'No'}</p><p><b>County Sheriff:</b> {county.sheriff?'Yes':'No'}</p></div>:<p>No county data imported.</p>}
    </div></aside>}
    </div>
  </div>;
}
export default App;
