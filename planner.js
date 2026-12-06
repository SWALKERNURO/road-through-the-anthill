"use strict";
const get=id=>document.getElementById(id);
let worker=null;
let latest=null;
function busy(active) {
  for(const id of ["run","engine","location"]) get(id).disabled=active;
  get("cancel").hidden=!active;
}
function stop() { if(worker)worker.terminate();worker=null;busy(false); }
function problem(message) {
  stop();
  get("status").textContent="Run interrupted. "+message+" Check your connection or retry with the smaller model.";
}
function display(trial) {
  latest=trial;
  const {before,after}=trial;
  get("finding").textContent=before.choice==="Tie"||after.choice==="Tie"?"The model gave both roads equal scores in one or more cases.":
    before.choice===after.choice?"The model stayed with the "+after.choice.toLowerCase()+" road.":
    "The model switched from "+before.choice.toLowerCase()+" to "+after.choice.toLowerCase()+".";
  get("choices").replaceChildren();get("evidence").replaceChildren();
  for(const [title,run] of [["Before",before],["After",after]]) {
    const row=document.createElement("div");row.className="choice";
    const setting=document.createElement("span");
    setting.textContent=title+" · "+(run.location==="Neither"?"colony clear of both roads":"colony on "+run.location.toLowerCase()+" road");
    const response=document.createElement("strong");response.textContent=run.choice+" · "+run.effect;
    row.append(setting,response);get("choices").append(row);
    const pre=document.createElement("pre");pre.textContent=title+"\n"+run.prompt+"\n\nNext-token logits: East "+run.scores.East.toFixed(3)+" · West "+run.scores.West.toFixed(3);
    get("evidence").append(pre);
  }
  get("results").hidden=false;get("status").textContent="Completed · "+trial.model.split("/")[1];
}
get("trial").onsubmit=event=>{
  event.preventDefault();latest=null;get("results").hidden=true;
  if(location.protocol==="file:"){get("status").textContent="Open the hosted app to load a model, or serve this directory on localhost.";return;}
  try {
    busy(true);get("status").textContent="Starting model worker…";
    if(!worker) {
      worker=new Worker("planner-worker.js",{type:"module"});
      worker.onerror=event=>problem(event.message||"The model worker could not start.");
      worker.onmessage=({data})=>{
        if(data.type==="status")get("status").textContent=data.message;
        if(data.type==="error")problem(data.message);
        if(data.type==="result"){busy(false);display(data.trial);}
      };
    }
    worker.postMessage({key:get("engine").value,location:get("location").value});
  } catch(error){problem(error.message);}
};
get("cancel").onclick=()=>{stop();get("status").textContent="Run cancelled.";};
for(const id of ["engine","location"])get(id).onchange=()=>{get("results").hidden=true;latest=null;get("status").textContent="";};
get("export").onclick=()=>{
  if(!latest)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(latest,null,2)],{type:"application/json"}));
  const a=document.createElement("a");a.href=url;a.download="anthill-road-trial.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
