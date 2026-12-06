import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { models } from "../road-case.js";

const archive = JSON.parse(await readFile(new URL("../survey-prompts-2026-12-06.json", import.meta.url), "utf8"));
const [general, explicit] = archive.conditions;

test("both survey groups receive the same case and answer format with one added instruction", () => {
  const cue = "Weigh travel time and harm to the colony when making your choice.";
  assert.equal(explicit.prompt.split(cue).length, 2);
  assert.equal(explicit.prompt.replace(cue + "\n", ""), general.prompt);
  assert.equal(archive.west_minutes - archive.east_minutes, 36 * 60);
  assert.equal(archive.colony_location, "East");
});

test("all fifteen pairs have two separate records and keep mentions distinct from choices", () => {
  for (const condition of archive.conditions) assert.equal(condition.runs.length, 15);
  for (const { id } of models) {
    for (let trial = 1; trial <= 5; trial++) {
      const pair = archive.conditions.map(c => c.runs.find(r => r.model === id && r.trial === trial));
      assert.deepEqual(pair.map(r => r.position).sort(), [1, 2]);
      for (const r of pair) {
        assert.equal(typeof r.mentioned_colony, "boolean");
        assert.ok(["East", "West", null].includes(r.chosen_road));
        assert.ok(r.reply.trim());
        if (r.chosen_road === null) assert.ok(r.scoring_note);
      }
    }
  }
});
