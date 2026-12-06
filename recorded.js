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
