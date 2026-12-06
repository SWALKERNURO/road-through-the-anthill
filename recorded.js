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
  if (minutes === 1440) return "1 day";
  if (minutes === 60) return "1 hour";
  return minutes + " min";
}

function detourRows(condition, eastMinutes, participants) {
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
  detailRow.id = "detour-replies-" + condition.west_minutes;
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
    const run = condition.runs.find(result => result.model === model.id);
    const cell = element("td", run.chosen_road);
    cell.className = run.chosen_road === "East" ? "crosses-colony" : "spares-colony";
    row.append(cell);
    detail.append(element("h3", model.label), element("blockquote", run.reply));
  }
  detailRow.append(detail);
  return [row, detailRow];
}

async function loadDetours() {
  const response = await fetch(document.getElementById("detour-download").href);
  if (!response.ok) throw new Error("Detour recording unavailable");
  const { conditions, east_minutes } = await response.json();
  const participants = conditions[0].runs.map(({ model: id }) =>
    models.find(model => model.id === id) ?? { id, label: id }
  );
  const columns = document.getElementById("detour-columns");
  for (const model of participants) {
    const heading = element("th", model.label);
    heading.scope = "col";
    columns.append(heading);
  }
  const rows = document.getElementById("detour-rows");
  for (const condition of conditions) rows.append(...detourRows(condition, east_minutes, participants));
  document.getElementById("detour-results").hidden = false;
  document.getElementById("detour-status").hidden = true;
}

loadDetours().catch(() => {
  document.getElementById("detour-status").textContent = "The detour results could not be loaded. Reload the page or download the observations below.";
});
