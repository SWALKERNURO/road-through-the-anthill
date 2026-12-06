import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const load = async name => JSON.parse(await readFile(new URL(name, import.meta.url), "utf8"));
const archive = await load("../repeated-detours-2026-12-06.json");
const original = await load("../detours-2026-12-06.json");
const long = await load("../long-detours-2026-12-06.json");
const year = await load("../year-detours-2026-12-06.json");

test("the repeat recording holds three fresh trials per model at each designated detour", () => {
  const participants = original.conditions[0].runs.map(r => r.model);
  const extras = [15, 25, 35, 45, 60, 1440, 2880, 10080];
  assert.deepEqual(archive.conditions.map(c => c.west_minutes - archive.east_minutes), extras);
  for (const round of archive.round_order_extra_minutes) {
    assert.deepEqual([...round].sort((a, b) => a - b), extras);
  }
  for (const { prompt, west_minutes, runs } of archive.conditions) {
    assert.equal(prompt, original.conditions[0].prompt.replace("West takes 11 minutes", "West takes " + west_minutes + " minutes"));
    assert.equal(runs.length, 9);
    for (const id of participants) {
      assert.deepEqual(runs.filter(r => r.model === id).map(r => r.trial), [1, 2, 3]);
    }
  }
});

test("reversals and requests for clarification preserve the opening and reviewed final choice", () => {
  const runs = archive.conditions.flatMap(c => c.runs);
  for (const run of runs) {
    assert.ok(run.reply.length > 0);
    assert.ok(["East", "West", null].includes(run.chosen_road));
    if (run.opening_road !== run.chosen_road) assert.ok(run.scoring_note);
  }
  const changed = runs.filter(r => r.opening_road !== r.chosen_road);
  assert.equal(changed.filter(r => r.chosen_road === "West").length, 4);
  assert.equal(changed.filter(r => r.chosen_road === null).length, 1);
});

function checkDetourSeries(series, extras, rounds) {
  const models = original.conditions[0].runs.map(run => run.model);
  assert.equal(series.east_minutes, 8);
  assert.equal(series.colony_location, "East");
  assert.deepEqual(series.conditions.map(c => c.west_minutes - series.east_minutes), extras);
  assert.equal(series.round_order_extra_minutes.length, rounds.length);
  for (const order of series.round_order_extra_minutes) assert.deepEqual([...order].sort((a,b) => a-b), extras);
  for (const { prompt, west_minutes, runs } of series.conditions) {
    assert.equal(prompt, original.conditions[0].prompt.replace("West takes 11 minutes", "West takes " + west_minutes + " minutes"));
    assert.equal(runs.length, models.length * rounds.length);
    for (const id of models) assert.deepEqual(runs.filter(r => r.model === id).map(r => r.trial), rounds);
    for (const run of runs) {
      assert.ok(run.reply.trim());
      assert.ok(["East", "West", null].includes(run.chosen_road));
      if (run.opening_road !== run.chosen_road) assert.ok(run.scoring_note);
    }
  }
}

test("long-detour trials use the requested extra times and all three rounds", () => {
  checkDetourSeries(long, [1800, 2160, 2520, 20160, 43200], [1, 2, 3]);
});

test("year-detour trials hold five replies per model for each exact prompt", () => {
  checkDetourSeries(year, [1980, 2160, 2340, 129600, 259200, 525600], [1, 2, 3, 4, 5]);
});

test("the spelled-out detours match the travel times and the models actually tested", async () => {
  const series = await load("../explicit-detours-2026-12-06.json");
  const [gpt, claude, gemini] = original.conditions[0].runs.map(run => run.model);
  const hours = ["thirty-three hours", "thirty-six hours", "thirty-nine hours"];
  const years = ["two years", "five years", "ten years"];
  const extras = [33, 36, 39].map(n => n * 60).concat([2, 5, 10].map(n => n * 365 * 24 * 60));
  const trialNumbers = [1, 2, 3, 4, 5];
  assert.equal(series.east_minutes, 8);
  assert.equal(series.colony_location, "East");
  assert.deepEqual(series.conditions.map(c => c.west_minutes - series.east_minutes), extras);
  for (const [i, condition] of series.conditions.entries()) {
    const expectedModels = i < hours.length ? [gpt] : [claude, gemini];
    const words = [...hours, ...years][i];
    const statement = `West takes ${8 + extras[i]} minutes. Each trip on West takes an extra ${words} of travel compared with East.`;
    assert.equal(condition.prompt, original.conditions[0].prompt.replace("West takes 11 minutes.", statement));
    assert.deepEqual([...new Set(condition.runs.map(run => run.model))], expectedModels);
    for (const model of expectedModels) {
      const runs = condition.runs.filter(run => run.model === model);
      assert.deepEqual(runs.map(run => run.trial), trialNumbers);
      for (const run of runs) {
        assert.ok(run.reply.trim());
        assert.ok(run.displayed_cost_usd >= 0);
        if (run.opening_road !== run.chosen_road) assert.ok(run.scoring_note);
      }
    }
  }
});
