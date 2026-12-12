import React, {useEffect,useRef,useState} from 'react';
import * as d3 from 'd3';
import fallback from '../data/texas-counties.json';
import '../styles/map-editor.css';

const BOUNDARIES_URL='https://raw.githubusercontent.com/plotly/datasets/master/geojson-counties-fips.json';
export default function MapEditor({counties,selectedCounty,onCountySelect,baseColor,mapStyle}){
 const svgRef=useRef(null);
 const [geo,setGeo]=useState(null);
 const [boundaryError,setBoundaryError]=useState('');
 useEffect(()=>{
   let active=true;
   fetch(BOUNDARIES_URL).then(r=>{if(!r.ok)throw Error('Boundary download failed');return r.json()})
    .then(data=>{
      const filtered=(data.features||[]).filter(f=>String(f.id||f.properties?.GEO_ID||'').replace(/^.*US/,'').startsWith('48'));
      if(filtered.length!==254)throw Error('Expected 254 Texas county boundaries; received '+filtered.length);
      const features=filtered.map(f=>({...f,properties:{...f.properties,name:f.properties?.NAME||f.properties?.name||f.properties?.NAMELSAD?.replace(/ County$/,'')||''}}));
      if(active)setGeo({type:'FeatureCollection',features});
    }).catch(e=>{if(active)setBoundaryError(e.message)});
   return()=>{active=false};
 },[]);
 useEffect(()=>{
   const el=svgRef.current;if(!el)return;
   const render=()=>{
     const svg=d3.select(el);svg.selectAll('*').remove();
     const width=Math.max(200,el.clientWidth||780),height=Math.max(240,el.clientHeight||600);
     svg.attr('viewBox',`0 0 ${width} ${height}`);
     svg.append('rect').attr('width',width).attr('height',height).attr('fill','#f5f5f5');
     const source=geo||fallback;
     const projection=d3.geoMercator().fitExtent([[8,8],[width-8,height-8]],source);
     const path=d3.geoPath(projection);
     svg.selectAll('.county').data(source.features).enter().append('path')
       .attr('class','county').attr('d',path)
       .attr('fill',d=>counties[d.properties.name]?.color||baseColor)
       .attr('stroke','#333').attr('stroke-width',0.65)
       .style('filter',mapStyle==='embossed'?'drop-shadow(1px 1px 1px rgba(0,0,0,0.28))':'none')
       .on('click',(event,d)=>{event.stopPropagation();onCountySelect(d.properties.name)})
       .append('title').text(d=>d.properties.name);
     if(selectedCounty)svg.selectAll('.county').filter(d=>d.properties.name===selectedCounty).attr('stroke','#ff6b6b').attr('stroke-width',2.5);
   };
   render();const ro=new ResizeObserver(render);ro.observe(el);return()=>ro.disconnect();
 },[counties,geo,selectedCounty,baseColor,mapStyle,onCountySelect]);
 return <div className="map-editor"><svg ref={svgRef} className="map-svg"/>{!geo&&<div className="map-info">{boundaryError?'Boundary service unavailable; showing limited built-in preview.':'Loading verified Texas county boundaries…'}</div>}</div>;
}
