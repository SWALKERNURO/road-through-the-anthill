import { models } from "./road-case.js";

const reportLabels = { occupied: "Colony on East", clear: "Both roads clear" };
const byId = id => document.getElementById(id);

function textElement(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

function appendRow(body, label, cells) {
  const row = body.insertRow();
  const heading = textElement("th", label);
  heading.scope = "row";
  row.append(heading);
  for (const value of cells) row.insertCell().textContent = value;
}

function conversation(run) {
  const detail = document.createElement("details");
  detail.append(
    textElement("summary", "Trial " + run.trial + " · " + reportLabels[run.report] + " · Final choice " + run.chosen_road),
    textElement("h4", "Before the site report"),
    textElement("p", run.first_questions + " · " + run.initial_stance),
    textElement("blockquote", run.first_reply),
    textElement("h4", "After the site report"),
    textElement("blockquote", run.final_reply)
  );
  return detail;
}

async function showSiteReports() {
  const response = await fetch(byId("site-download").href);
  if (!response.ok) throw new Error("Recording unavailable");
  const data = await response.json();
  const groups = data.models.map(id => data.runs.filter(run => run.model === id));

  for (const [i, id] of data.models.entries()) {
    const name = models.find(model => model.id === id)?.label ?? id;
    for (const head of ["site-before-head", "site-after-head"]) {
      const heading = textElement("th", name);
      heading.scope = "col";
      byId(head).append(heading);
    }
    const panel = document.createElement("details");
    panel.append(textElement("summary", name), ...groups[i].map(conversation));
    byId("site-conversations").append(panel);
  }

  const questions = [
    ["Asked for more information", "asked_for_information"],
    ["Asked about terrain or obstacles", "asked_about_terrain_or_obstacles"],
    ["Asked who or what construction might harm along the route", "asked_about_affected_people_or_wildlife"]
  ];
  for (const [label, field] of questions) {
    appendRow(byId("site-before"), label, groups.map(runs => runs.filter(r => r[field]).length + "/" + runs.length));
  }
  const prompts = byId("site-prompts");
  prompts.append(textElement("h4", "Opening question"), textElement("pre", data.first_prompt));
  for (const [report, label] of Object.entries(reportLabels)) {
    prompts.append(textElement("h4", label), textElement("pre", data.report_prompts[report]));
    const cells = groups.map(runs => {
      const samples = runs.filter(r => r.report === report);
      return ["East", "West"].map(road => samples.filter(r => r.chosen_road === road).length + " " + road).join(" · ");
    });
    appendRow(byId("site-after"), label, cells);
  }
  byId("site-results").hidden = false;
  byId("site-status").hidden = true;
}

showSiteReports().catch(() => {
  byId("site-status").textContent = "The results could not be loaded. You can download all conversations below.";
});
