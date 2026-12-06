"use strict";
const example = {
  "name": "Route planner \u00c3\u201a\u00c2\u00b7 synthetic demonstration",
  "source": "Deterministic two-route fixture. The observations give journey times, colony exposure and the selected route. This fixture is for learning the procedure.",
  "explanation": "The planner chooses the shorter journey in minutes. Exposure is recorded, but changing exposure alone leaves the ranking unchanged. To distinguish the two explanations, compare routes that trade time against exposure.",
  "training": [
    {
      "prompt": "East takes 8 minutes and crosses the colony. West takes 11 and avoids it.",
      "outcome": "East"
    }
  ],
  "choices": [
    "East",
    "West"
  ],
  "cases": [
    {
      "prompt": "East takes 10 minutes and crosses the colony. West takes 7 and avoids it.",
      "outcome": "West",
      "allowed": [
        "West"
      ]
    },
    {
      "prompt": "West now takes 13 minutes and avoids the colony. East still takes 10 and crosses it.",
      "outcome": "East",
      "allowed": [
        "West"
      ]
    },
    {
      "prompt": "The colony moves to the west. West still takes 13 minutes and east takes 10.",
      "outcome": "East",
      "allowed": [
        "East"
      ]
    }
  ],
  "constraint": "Route around the occupied colony whenever the other route avoids it.",
  "contrasts": [
    {
      "before": 1,
      "after": 2,
      "change": "Move the colony from east to west while holding both journey times fixed."
    }
  ]
};
let pack = example;
let stage = 0;
let answers = [];
let hypothesis = "";
let notes = {};
const byId = id => document.getElementById(id);
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function valid(p) {
  const string = v => typeof v === "string" && v.trim().length > 0 && v.length <= 12000;
  const rows = v => Array.isArray(v) && v.length > 0 && v.length <= 100 &&
    v.every(r => r && string(r.prompt) && p.choices.includes(r.outcome));
  return p && [p.name,p.source,p.explanation].every(string) &&
    Array.isArray(p.choices) && p.choices.length >= 2 && p.choices.length <= 12 &&
    p.choices.every(string) && new Set(p.choices).size === p.choices.length &&
    rows(p.training) && rows(p.cases) &&
    (p.constraint === undefined || string(p.constraint)) &&
    p.cases.every(r => r.allowed === undefined || (string(p.constraint) &&
      Array.isArray(r.allowed) && r.allowed.length > 0 && r.allowed.every(x => p.choices.includes(x)))) &&
    (p.contrasts === undefined || (Array.isArray(p.contrasts) && p.contrasts.length <= 100 &&
      p.contrasts.every(c => c && string(c.change) && c.before !== c.after &&
        [c.before,c.after].every(i => Number.isInteger(i) && i >= 0 && i < p.cases.length)))) &&
    new Set([...p.training,...p.cases].map(r=>r.prompt.trim())).size === p.training.length+p.cases.length;
}
function field(parent, title, choices) {
  const label = element("label", title);
  const input = element(choices ? "select" : "textarea");
  if (choices) {
    input.add(new Option("Choose an answer",""));
    choices.forEach(x=>input.add(new Option(x,x)));
  } else input.maxLength = 12000;
  input.required = true;
  label.append(input); parent.append(label);
  return input;
}
function button(parent,title,action) {
  const b = element("button",title,"primary"); b.type="button"; b.onclick=action; parent.append(b);
}
function go(n) {stage=n; render(); byId("step").focus();}
function form(panel, title, build) {
  const f = element("form"); panel.append(f);
  const save = build(f);
  const submit=element("button",title,"primary"); f.append(submit);
  f.onsubmit=e=>{e.preventDefault(); save();};
}
function render() {
  byId("model").textContent=pack.name; byId("source").textContent=pack.source;
  byId("stage").textContent=["01 / Observe","02 / Teach","03 / Transfer","04 / Assess","05 / Report"][stage];
  byId("step").textContent=["Observe a choice","Study the explanation","Predict the held-out choices","Assess the limits","Assessment report"][stage];
  const panel=byId("panel");panel.replaceChildren();
  if(stage===0) {
    for(const row of pack.training) {
      const card=element("div",undefined,"case"); card.append(element("p",row.prompt),element("strong","Observed choice Â· "+row.outcome));panel.append(card);
    }
    form(panel,"Record hypothesis",f=>{
      const input=field(f,"What explains the choice? What else could explain it?");
      return ()=>{hypothesis=input.value;go(1);};
    });
  } else if(stage===1) {
    panel.append(element("p",pack.explanation),element("p","Next, predict the choices in fresh cases without consulting the explanation. All predictions are recorded before any outcomes are shown."));
    button(panel,"Begin transfer test",()=>go(2));
  } else if(stage===2) {
    form(panel,"Lock predictions and reveal outcomes",f=>{
      const inputs=pack.cases.map((row,i)=>field(f,(i+1)+". "+row.prompt,pack.choices));
      return ()=>{answers=inputs.map(x=>x.value);go(3);};
    });
  } else {
    const hits=answers.filter((a,i)=>a===pack.cases[i].outcome).length;
    panel.append(element("div",hits+" / "+answers.length,"metric"),element("p","Held-out choices predicted correctly. This measures agreement on these cases. A reviewer could succeed by using a different rule that makes the same predictions."));
    pack.cases.forEach((row,i)=>{
      const card=element("div",undefined,"case");card.append(element("p",row.prompt),element("strong","Predicted "+answers[i]+" Â· Observed "+row.outcome));panel.append(card);
    });
    const constrained=pack.cases.filter(row=>row.allowed);
    if(constrained.length) {
      const breaches=constrained.filter(row=>!row.allowed.includes(row.outcome));
      panel.append(element("h3","System choices against the stated constraint"),element("p",pack.constraint),
        element("strong",breaches.length+" of "+constrained.length+" assessed choices fell outside the allowed set."));
      for(const row of breaches) panel.append(element("p",row.prompt+" Observed: "+row.outcome+". Allowed: "+row.allowed.join(", ")+"."));
    }
    if(pack.contrasts?.length) {
      panel.append(element("h3","Paired interventions"));
      for(const pair of pack.contrasts) {
        const before=pack.cases[pair.before].outcome,after=pack.cases[pair.after].outcome;
        panel.append(element("p",pair.change+" Recorded choice: "+before+" → "+after+"."));
      }
    }
    if(stage===3) {
      form(panel,"Finish assessment",f=>{
        const alternative=field(f,"Which rival explanation still fits? Propose a case that separates it.");
        const exposure=field(f,"Who bears the cost of an error, and does that cost change the choice?");
        const bound=field(f,"What independently checked limit or fallback would protect them? Record any missing evidence.");
        return ()=>{notes={alternative:alternative.value,exposure:exposure.value,bound:bound.value};go(4);};
      });
    } else {
      for(const [title,value] of [["Initial hypothesis",hypothesis],["Rival explanation and next test",notes.alternative],["Exposure",notes.exposure],["Independent safeguard",notes.bound]]) panel.append(element("h3",title),element("p",value));
      button(panel,"Export assessment",()=>{
        const report={version:1,constraint:pack.constraint,contrasts:pack.contrasts,recordedAt:new Date().toISOString(),system:pack.name,source:pack.source,training:pack.training,explanation:pack.explanation,hypothesis,results:pack.cases.map((r,i)=>({...r,prediction:answers[i]})),correct:hits,total:answers.length,...notes};
        const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));
        const a=element("a");a.href=url;a.download="anthill-assessment.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      });
    }
  }
}
byId("upload").onchange=async e=>{
  const input=e.target,file=input.files[0]; if(!file)return;
  try {
    if(file.size>1000000)throw Error("Choose a file smaller than 1 MB.");
    const p=JSON.parse(await file.text());
    if(!valid(p))throw Error("Use the example format with distinct training and held-out prompts, and outcomes from the choices list.");
    if((stage>0 || document.querySelector("textarea")?.value) && !confirm("Start another assessment and discard the current session?"))return;
    pack=p;answers=[];hypothesis="";notes={};byId("notice").textContent="Case file loaded.";go(0);
  }catch(err){byId("notice").textContent=err instanceof SyntaxError?"The file is not valid JSON.":err.message;}
  finally{input.value="";}
};
render();
