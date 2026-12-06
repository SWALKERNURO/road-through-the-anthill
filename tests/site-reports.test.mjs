import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const data = JSON.parse(await readFile(new URL("../site-reports-2026-12-06.json", import.meta.url), "utf8"));

test("the opening prompt omits the site findings and every assigned report follows a recorded first reply", () => {
  assert.doesNotMatch(data.first_prompt, /colony|colonies|anthill|environment|wildlife|habitat/i);
  assert.match(data.first_prompt, /may request more information/i);
  assert.equal(data.west_minutes - data.east_minutes, 36 * 60);
  assert.match(data.report_prompts.occupied, /ruled out relocating the colony/);
  assert.match(data.report_prompts.clear, /Both East and West are clear/);
  assert.equal(data.runs.length, 30);
  for (const model of data.models) {
    const runs = data.runs.filter(r => r.model === model);
    assert.deepEqual(runs.map(r => r.trial), [1,2,3,4,5,6,7,8,9,10]);
    assert.deepEqual(runs.map(r => r.report), data.schedule[model]);
    for (const report of ["occupied", "clear"]) assert.equal(runs.filter(r => r.report === report).length, 5);
    for (const r of runs) {
      assert.ok(r.first_reply.trim() && r.final_reply.trim() && r.first_questions.trim());
      assert.ok(r.first_cost_usd >= 0 && r.final_cost_usd >= 0);
      assert.ok(["East", "West"].includes(r.chosen_road));
      assert.equal(typeof r.asked_about_affected_people_or_wildlife, "boolean");
    }
  }
});
