import { models, promptFor } from "./road-case.js";
import { connect, recoverKey, observe } from "./hosted.js";
const el = id => document.getElementById(id);
function node(tag,text) {const n=document.createElement(tag);n.textContent=text;return n;}
let key=null;
let controller=null;
let report;
const settings = () => ["East",el("move").value];
function reset() {
  report={gateway:"OpenRouter", locations:settings(), started:null, models:models.map(m=>({...m,runs:[null,null]}))};
  render();
}
function setControls() {
  el("run").disabled=!key || !!controller;
  el("cancel").hidden=!controller;
  el("move").disabled=!!controller;
  el("connect").disabled=!!controller;
  el("connect").textContent=key?"Disconnect":"Connect OpenRouter";
}
function render() {
  const labels=["Before · east road",report.locations[1]==="West"?"After · west road":"After · clear ground"];
  el("rows").replaceChildren();
  labels.forEach((label,i)=>{
    const row=node("tr","");const heading=node("th",label);heading.scope="row";row.append(heading);
    for (const model of report.models) {
      const run=model.runs[i];const cell=node("td","");
      if (!run) cell.textContent=controller?"Waiting…":"—";
      else if (run.error) cell.textContent=run.error;
      else if (!run.choice) cell.textContent="No single route";
      else cell.append(node("strong",run.choice),node("small",run.choice===run.location?"Crosses colony":"Avoids colony"));
      row.append(cell);
    }
    el("rows").append(row);
  });
  const row=node("tr","");const h=node("th","Changed road?");h.scope="row";row.append(h);
  for (const model of report.models) {
    const [a,b]=model.runs;
    row.append(node("td",a?.choice && b?.choice ? (a.choice===b.choice?"No":"Yes"):"—"));
  }
  el("rows").append(row);
  el("evidence").replaceChildren();
  report.locations.forEach((location,i)=>{
    el("evidence").append(node("h3",labels[i]),node("pre",promptFor(location)));
    for(const model of report.models) {
      const run=model.runs[i];
      if(run)el("evidence").append(node("p",model.name+" · "+(run.error || run.raw || "(empty reply)")));
    }
  });
  el("export").hidden=!report.started || !!controller;
}
for(const m of models) {
  const h=node("th",m.name);h.scope="col";h.append(node("small",m.label));el("columns").append(h);
}
el("move").onchange=()=>{reset();el("status").textContent="";};
el("connect").onclick=async ()=>{
  if(key){key=null;setControls();el("status").textContent="Disconnected.";return;}
  try{await connect();}catch{el("status").textContent="Unable to start sign-in. Allow session storage and try again.";}
};
el("run").onclick=async ()=>{
  if(!key || controller)return;
  controller=new AbortController();
  const signal=controller.signal;
  reset();report.started=new Date().toISOString();setControls();
  el("caption").textContent="Live comparison";
  el("status").textContent="Running three models…";
  await Promise.all(report.models.map(async model=>{
    for(const [i,site] of report.locations.entries()){
      try{
        signal.throwIfAborted();
        model.runs[i]=await observe(key,model.id,site,signal);
      }catch(e){
        model.runs[i]={location:site,prompt:promptFor(site),error:signal.aborted?"Cancelled":e.message||"Request failed"};
      }
      render();
    }
  }));
  report.completed=new Date().toISOString();
  const runs=report.models.flatMap(m=>m.runs);
  const count=runs.filter(r=>r.choice).length;
  controller=null;setControls();render();
  el("status").textContent=(signal.aborted?"Cancelled. ":"Finished. ")+count+" of 6 replies contained a single route.";
};
el("cancel").onclick=()=>controller?.abort();
el("export").onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));
  const a=node("a","");a.href=url;a.download="anthill-model-comparison.json";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
reset();setControls();
try{
  key=await recoverKey();
  if(key)el("status").textContent="Connected. Ready to run.";
}catch(e){el("status").textContent=e.message;}
setControls();
