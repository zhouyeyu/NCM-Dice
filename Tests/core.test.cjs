const test = require("node:test");
const assert = require("node:assert/strict");
const {webcrypto} = require("node:crypto");
const createShuffle = require("../Sources/core.js");
const {wrap, pick} = createShuffle(webcrypto);
const list = Object.freeze([82, 15, 63, 91, 37].map((randomOrder, i) =>
  Object.freeze({resourceId: String(i), randomOrder})));
const effects = {call: (fn,...args) => fn(...args)};
function jump({payload: {mode, flag}}, {call}) {
  return call(() => list[3], mode, list, list[0], flag);
}
const run = (rule, type = "call", flag = 1, mode = "playRandom") =>
  wrap(jump, () => rule)({payload:{flag, type, mode}}, effects);

test("manual and automatic jumps use fresh independent draws", () => {
  const counts = [0,0,0,0,0];
  for (let i=0;i<20000;i++) counts[run("true", i%2 ? "call" : "end").resourceId]++;
  console.log("Independent random, 20,000 jumps", counts);
  assert.ok(counts.every(n=>n>3600 && n<4400));
});
test("no immediate repeat, including duplicate queue entries", () => {
  for (let i=0;i<10000;i++) assert.notEqual(run("avoid").resourceId, "0");
  assert.equal(pick([list[0], {...list[0]}, list[1]], list[0], "avoid"), list[1]);
  assert.equal(pick([list[0]],list[0],"avoid"),list[0]);
  assert.equal(pick([],null,"true"),undefined);
});
test("previous, error, native, FM and loop selections are untouched", () => {
  for(const args of [["native"], ["true","call",-1], ["true","error"],
      ["avoid","end",1,"playCycle"], ["true","call",1,"playFm"], ["true","end",1,"playOneCycle"]])
    assert.equal(run(...args),list[3]);
});
test("rejects the incomplete range and falls back on RNG failure", () => {
  const words = [4294967295, 7];
  const rng = createShuffle({getRandomValues(a){a[0]=words.shift()}});
  assert.equal(rng.uniform(5),2);
  assert.equal(words.length,0);
  assert.throws(()=>rng.uniform(0));
  const bad = createShuffle({getRandomValues(){throw Error()}});
  assert.equal(bad.wrap(jump,()=>"true")({payload:{flag:1,type:"call",mode:"playRandom"}},effects),list[3]);
});
test("seeded streams rewind, vary by seed and return to system randomness", () => {
  let calls = 0;
  const rng = createShuffle({getRandomValues(a){calls++; a[0]=42;}});
  const draw = seed => {rng.setSeed(seed);return Array.from({length:1000},()=>rng.uniform(708));};
  const a = draw("海边 42");
  assert.deepEqual(a.slice(0,8),[54,506,336,141,70,451,161,639]);
  assert.deepEqual(draw("海边 42"),a);
  assert.notDeepEqual(draw("海边 43"),a);
  assert.equal(calls,0);
  rng.setSeed("");
  assert.equal(rng.uniform(708),42);
  assert.equal(calls,1);
});
