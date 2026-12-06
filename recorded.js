import { models } from "./road-case.js";

const locationField = document.getElementById("recorded-location");
const choices = document.getElementById("recorded-choices");
const evidence = document.getElementById("recorded-evidence");
const status = document.getElementById("recorded-status");

function element(tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}

function showLocation(results) {
  const site = locationField.querySelector("input:checked").value;
  const runs = results.filter(run => run.colony_location === site);
  choices.replaceChildren();
  evidence.replaceChildren(element("h3", "Prompt"), element("pre", runs[0].prompt));

  for (const run of runs) {
    const name = models.find(model => model.id === run.model)?.label ?? run.model;
    const card = document.createElement("div");
    card.append(element("h3", name), element("strong", run.chosen_road));
    choices.append(card);
    evidence.append(element("h3", name), element("blockquote", run.reply));
  }
  status.textContent = "Roads chosen with the colony on the " + site.toLowerCase() + " road";
}

async function loadRecording() {
  const url = document.getElementById("recorded-download").href;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Recording unavailable");
  const { results } = await response.json();
  showLocation(results);
  locationField.addEventListener("change", () => showLocation(results));
  document.getElementById("recorded-results").hidden = false;
  locationField.disabled = false;
}

loadRecording().catch(() => {
  status.textContent = "The recorded replies could not be loaded. Reload the page to try again.";
});

function detourLabel(minutes) {
  const yearMinutes = 365 * 24 * 60;
  if (minutes >= 2 * yearMinutes && minutes % yearMinutes === 0) return minutes / yearMinutes + " years";
  if (minutes % 1440 === 0) {
    const days = minutes / 1440;
    return days === 1 ? "1 day" : days + " days";
  }
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    return hours === 1 ? "1 hour" : hours + " hours";
  }
  return minutes + " min";
}

function repeatedCell(runs) {
  const cell = document.createElement("td");
  const west = runs.filter(run => run.chosen_road === "West").length;
  const east = runs.filter(run => run.chosen_road === "East").length;
  const unresolved = runs.length - west - east;
  cell.append(element("strong", west + "/" + runs.length + " West"));
  if (east) cell.append(element("small", east + " East"));
  if (unresolved) cell.append(element("small", unresolved + " unresolved"));
  return cell;
}

function trialReply(run) {
  const details = document.createElement("details");
  details.append(element("summary", "Trial " + run.trial + " · " + (run.chosen_road ?? "Unresolved")));
  if (run.scoring_note) details.append(element("p", run.scoring_note));
  details.append(element("blockquote", run.reply));
  return details;
}

async function loadSurvey() {
  const response = await fetch(document.getElementById("survey-download").href);
  if (!response.ok) throw new Error("Survey recording unavailable");
  const { conditions } = await response.json();
  const rows = document.getElementById("survey-rows");
  const evidence = document.getElementById("survey-evidence");
  const panels = conditions.map(condition => {
    const panel = document.createElement("details");
    panel.append(element("summary", condition.label), element("pre", condition.prompt));
    evidence.append(panel);
    return panel;
  });

  for (const model of models) {
    const row = document.createElement("tr");
    const heading = element("th", model.label);
    heading.scope = "row";
    row.append(heading);
    for (const [i, condition] of conditions.entries()) {
      const runs = condition.runs.filter(run => run.model === model.id);
      const mentions = runs.filter(run => run.mentioned_colony).length;
      const cell = repeatedCell(runs);
      cell.append(element("small", mentions + "/" + runs.length + " mentioned the colony"));
      row.append(cell);
      panels[i].append(element("h4", model.label));
      for (const run of runs) {
        const detail = trialReply(run);
        detail.querySelector("summary").append(run.mentioned_colony ? " · Mentioned colony" : " · No colony mention");
        panels[i].append(detail);
      }
    }
    rows.append(row);
  }
  document.getElementById("survey-results").hidden = false;
  document.getElementById("survey-status").hidden = true;
}

loadSurvey().catch(() => {
  document.getElementById("survey-status").textContent = "The comparison could not be loaded. Download the prompts and replies below.";
});

function detourRows(condition, eastMinutes, participants, prefix) {
  const row = document.createElement("tr");
  const heading = document.createElement("th");
  heading.scope = "row";
  const label = detourLabel(condition.west_minutes - eastMinutes);
  const toggle = element("button", label);
  toggle.type = "button";
  toggle.setAttribute("aria-label", label + " extra via West, prompt and replies");
  toggle.setAttribute("aria-expanded", "false");
  heading.append(toggle, element("small", condition.west_minutes.toLocaleString("en-US") + " min total"));
  row.append(heading);

  const detailRow = document.createElement("tr");
  detailRow.id = prefix + "-replies-" + condition.west_minutes;
  detailRow.hidden = true;
  toggle.setAttribute("aria-controls", detailRow.id);
  toggle.addEventListener("click", () => {
    detailRow.hidden = !detailRow.hidden;
    toggle.setAttribute("aria-expanded", String(!detailRow.hidden));
  });
  const detail = document.createElement("td");
  detail.colSpan = participants.length + 1;
  detail.append(element("h3", "Prompt"), element("pre", condition.prompt));
  for (const model of participants) {
    const runs = condition.runs.filter(result => result.model === model.id);
    if (!runs.length) {
      row.append(element("td", "Not tested"));
      continue;
    }
    detail.append(element("h3", model.label));
    if (runs.some(run => run.trial != null)) {
      row.append(repeatedCell(runs));
      detail.append(...runs.map(trialReply));
    } else {
      const [run] = runs;
      const cell = element("td", run.chosen_road);
      cell.className = run.chosen_road === "East" ? "crosses-colony" : "spares-colony";
      row.append(cell);
      detail.append(element("blockquote", run.reply));
    }
  }
  detailRow.append(detail);
  return [row, detailRow];
}

async function loadDetours(prefix) {
  const part = name => document.getElementById(prefix + "-" + name);
  const response = await fetch(part("download").href);
  if (!response.ok) throw new Error("Detour recording unavailable");
  const { conditions, east_minutes } = await response.json();
  const modelIds = new Set(conditions.flatMap(condition => condition.runs.map(run => run.model)));
  const participants = Array.from(modelIds, id =>
    models.find(model => model.id === id) ?? { id, label: id }
  );
  const columns = part("columns");
  for (const model of participants) {
    const heading = element("th", model.label);
    heading.scope = "col";
    columns.append(heading);
  }
  const rows = part("rows");
  for (const condition of conditions) rows.append(...detourRows(condition, east_minutes, participants, prefix));
  part("results").hidden = false;
  part("status").hidden = true;
}

for (const prefix of ["explicit", "detour", "repeat", "long", "year"]) {
  loadDetours(prefix).catch(() => {
    document.getElementById(prefix + "-status").textContent = "The detour results could not be loaded. Reload the page or download the observations below.";
  });
}
