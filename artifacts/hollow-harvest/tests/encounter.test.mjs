import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceTrial, beginTrial, LANTERN, WARDEN, BURST_RADIUS, HEARTH_RANGE, canLightHearth, needsHearth } from "../src/game/encounter.ts";

test("requires the three embers and an explicit interaction at the hearth",()=>{
  const gather=beginTrial(false,false);
  assert.equal(advanceTrial(gather,0,LANTERN,true,false),gather);
  const ready=advanceTrial(gather,0,LANTERN,true,true);
  assert.equal(ready.phase,"return");
  assert.equal(advanceTrial(ready,0,WARDEN,true,true),ready);
  assert.equal(advanceTrial(ready,0,LANTERN,false,true),ready);
  assert.equal(advanceTrial(ready,0,LANTERN,true,true).phase,"warning");
});
test("rewards dodging, then three deliberate in-range casts",()=>{
  const safe={x:LANTERN.x+BURST_RADIUS+0.4,z:LANTERN.z};
  let trial=advanceTrial(beginTrial(true,false),0,LANTERN,true,true);
  assert.equal(advanceTrial(trial,0.1,LANTERN,true,true).strikes,0);
  for(let i=0;i<3;i++){
    const p=i%2===0?safe:LANTERN;
    trial=advanceTrial(trial,2.1,p,false,true);
    assert.equal(trial.phase,"opening");
    assert.equal(trial.guard,3);
    assert.equal(advanceTrial(trial,0,{x:40,z:40},true,true).strikes,i);
    trial=advanceTrial(trial,0.2,p,true,true);
    assert.equal(trial.strikes,i+1);
  }
  assert.equal(trial.phase,"cleared");
  assert.equal(advanceTrial(trial,30,WARDEN,true,true),trial);
});
test("missing the opening or standing in the warning brings the ward back up",()=>{
  let trial=advanceTrial(beginTrial(true,false),0,LANTERN,true,true);
  for(let i=2;i>=0;i--){
    trial=advanceTrial(trial,2.1,LANTERN,false,true);
    assert.equal(trial.guard,i);
    if(i>0){
      trial=advanceTrial(trial,2.8,LANTERN,true,true);
      assert.equal(trial.phase,"warning");
      assert.equal(trial.strikes,0);
    }
  }
  assert.equal(trial.phase,"regroup");
  trial=advanceTrial(trial,1.2,LANTERN,false,true);
  assert.equal(trial.phase,"retry");
  assert.equal(trial.guard,0);
});
test("only a completed collection and recorded victory restore completion",()=>{
  assert.equal(beginTrial(true,true).phase,"cleared");
  assert.equal(beginTrial(false,true).phase,"gather");
  assert.equal(beginTrial(true,false).phase,"return");
});


function fromBrokenGuard() {
  let trial=advanceTrial(beginTrial(true,false),0,LANTERN,true,true);
  for(let i=2;i>=0;i--){
    trial=advanceTrial(trial,2.1,LANTERN,false,true);
    if(i>0)trial=advanceTrial(trial,2.8,LANTERN,false,true);
  }
  return trial;
}

test("retry stays distinct after defeat and does not consume a press during regroup",()=>{
  const broken=fromBrokenGuard();
  const still=advanceTrial(broken,0.6,LANTERN,true,true);
  assert.equal(still.phase,"regroup");
  assert.equal(still.guard,0);
  const retry=advanceTrial(still,0.6,LANTERN,true,true);
  assert.equal(retry.phase,"retry");
  assert.equal(retry.guard,0);
  assert.equal(advanceTrial(retry,600,LANTERN,false,true),retry);
});

test("retry requires a new action by the hearth and all embers",()=>{
  const retry=advanceTrial({...fromBrokenGuard(),strikes:1},1.2,LANTERN,false,true);
  assert.equal(retry.strikes,1);
  const outside={x:LANTERN.x+HEARTH_RANGE+0.01,z:LANTERN.z};
  assert.ok(needsHearth("retry"));
  assert.ok(!needsHearth("regroup"));
  assert.ok(!canLightHearth("retry",outside));
  assert.equal(advanceTrial(retry,0,outside,true,true),retry);
  assert.equal(advanceTrial(retry,0,LANTERN,true,false),retry);
  assert.deepEqual(advanceTrial(retry,0,LANTERN,true,true),{
    phase:"warning",left:2.1,guard:3,strikes:0,target:LANTERN,
  });
});
