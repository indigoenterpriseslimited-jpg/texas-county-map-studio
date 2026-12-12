import React, {useEffect,useMemo,useRef} from 'react';
import '../styles/map-editor.css';
const WEBSITE='https://indigoenterpriseslimited-jpg.github.io/texas-county-public-map/';
export default function MapEditor({publicData,mode}){
 const frame=useRef(null);
 const payload=useMemo(()=>publicData,[publicData]);
 const transmit=()=>{
  const win=frame.current?.contentWindow;
  if(win&&payload)win.postMessage({type:'tx-map-preview-v1',payload,mode},'https://indigoenterpriseslimited-jpg.github.io');
 };
 useEffect(()=>{transmit()},[payload,mode]);
 return <div className="map-editor">
  <iframe title="Texas 254-county map preview" ref={frame} src={WEBSITE} onLoad={transmit}
   style={{width:'100%',height:'100%',minHeight:690,border:0,background:'#d8c9a7'}}/>
  <div className="map-info">This preview uses the exact public map geography and profile layout; changes remain a preview until you publish.</div>
 </div>;
}
