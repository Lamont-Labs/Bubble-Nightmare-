import {test} from "node:test";
import assert from "node:assert/strict";
import {acceptedEmberCue,emberCue,EMBER_CUE_DURATION} from "../src/game/emberCue.ts";
import {advanceTrial,beginTrial,CAST_RANGE,WARDEN} from "../src/game/encounter.ts";
const here={x:0,z:4},opening={...beginTrial(true,false),phase:"opening",left:2.8};
const roll=(trial,p=here,pressed=true)=>advanceTrial(trial,.016,p,pressed,true);

test("exactly one visual cue for a committed hit, not the next warning tick",()=>{
 const next=roll(opening);
 assert.equal(next.strikes,1);
 assert.equal(acceptedEmberCue(opening,next),true);
 assert.equal(acceptedEmberCue(next,roll(next)),false);
});
test("the final committed cast still produces the full cue",()=>{
 const last={...opening,strikes:2};const end=roll(last);
 assert.equal(end.phase,"cleared");assert.equal(acceptedEmberCue(last,end),true);
});
test("no feedback mimicking success on early, late, missed or idle presses",()=>{
 for(const [trial,p,press] of [[{...opening,phase:"warning"},here,true],[{...opening,left:.012},here,true],
   [opening,{x:WARDEN.x+CAST_RANGE,z:WARDEN.z},true],[opening,here,false],[{...opening,phase:"retry"},here,true]]) {
   assert.equal(acceptedEmberCue(trial,roll(trial,p,press)),false);
 }
});
test("flight begins at hand, crests once, and only then reaches the impact",()=>{
 const first=emberCue(.065), arc=emberCue(.235),next=emberCue(.41);
 assert.equal(first.progress,0);assert.equal(first.arc,0);assert.equal(first.orb,true);
 assert.ok(arc.arc>1.11 && arc.progress>.49 && arc.progress<.51);
 assert.deepEqual([next.progress,next.orb,next.impact],[1,false,true]);
 assert.ok(emberCue(.50).burst>next.burst);
});
test("cue has no residual effects outside its bounded display interval",()=>{
 for(const t of [-.1,NaN,Infinity,EMBER_CUE_DURATION,3]){
  const k=emberCue(t);
  assert.deepEqual([k.orb,k.impact,k.throwPose],[false,false,0]);
 }
});
