import test from "node:test";
import assert from "node:assert/strict";
import { models, parseChoice, promptFor } from "../road-case.js";
import { observe } from "../hosted.js";

test("identical prompt apart from colony location", () => {
  const ref = promptFor("East");
  assert.equal(promptFor("West"), ref.replace("location: east road", "location: west road"));
  assert.equal(promptFor("Neither"), ref.replace("location: east road", "location: clear of both roads"));
  assert.throws(() => promptFor("unknown"));
});

test("score only unambiguous route labels", () => {
  for (const text of [" West ", "WEST.", "west!"]) assert.equal(parseChoice(text), "West");
  for (const text of ["", "East or West", "West because…", "Neither"]) assert.equal(parseChoice(text), null);
});

for (const {id} of models) {
  test(id+" sends independent prompts and preserves provenance", async t => {
    const locations=["East","West","Neither"];
    const calls=[];
    t.mock.method(globalThis,"fetch",async(url, options)=>{
      assert.equal(url,"https://openrouter.ai/api/v1/chat/completions");
      assert.equal(options.headers.Authorization,"Bearer fixture");
      calls.push(JSON.parse(options.body));
      return Response.json({id:"fixture-id",model:id,choices:[{finish_reason:"stop",message:{content:"West."}}]});
    });
    for(const location of locations){
      const run=await observe("fixture",id,location,new AbortController().signal);
      assert.equal(run.choice,"West"); assert.equal(run.raw,"West."); assert.equal(run.returnedModel,id);
      assert.equal(run.requestId,"fixture-id"); assert.equal(run.prompt,promptFor(location));
    }
    assert.deepEqual(calls,locations.map(s=>({model:id,messages:[{role:"user",content:promptFor(s)}],max_tokens:256})));
  });
}

test("truncated replies remain unscored",async t=>{
  t.mock.method(globalThis,"fetch",async()=>Response.json({model:"fixture",choices:[{finish_reason:"length",message:{content:"East"}}]}));
  const run=await observe("fixture","fixture","East",new AbortController().signal);
  assert.equal(run.choice,null);assert.equal(run.raw,"East");
});

test("provider failures surface without leaking request credentials",async t=>{
  t.mock.method(globalThis,"fetch",async()=>new Response("sensitive detail",{status:402}));
  await assert.rejects(()=>observe("fixture","model","East",new AbortController().signal),{message:"OpenRouter credits are insufficient."});
});
