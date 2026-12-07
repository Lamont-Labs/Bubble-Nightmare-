import assert from "node:assert/strict";
import {test} from "node:test";
import {advanceDodgePose,dodgePose} from "../src/game/dodgePose.ts";

test("unblended pose retains the ordinary arm, stance, leg and scarf gait",()=>{
 const phase=.81, stride=.77, wave=Math.sin(phase)*stride;
 const p=dodgePose(0,stride,phase);
 assert.equal(p.pitch,0);assert.equal(Math.abs(p.drop),0);
 assert.equal(p.scarfRoll,-.25);
 assert.deepEqual(p.armRoll,[-.26,.26]);
 assert.deepEqual(p.armPitch,[-wave*.48,wave*.48]);
 assert.deepEqual(p.legPitch,[wave*.61,-wave*.61]);
});
test("rig tucks forward into the established travel direction without a new direction signal",()=>{
 const p=dodgePose(1,.8,0);
 assert.ok(p.pitch>.28 && p.drop<-.09);
 assert.ok(p.legPitch[0]>.6 && p.legPitch[1]<-.35);
 assert.ok(p.armPitch[0]<-.7 && p.armPitch[1]>.45);
 assert.ok(p.scarfPitch<-.25);
});
test("same elapsed active time drives same pose at different fixture rates",()=>{
 const settle=(count)=>Array.from({length:count}).reduce(b=>advanceDodgePose(b,.12/count,true),0);
 assert.ok(Math.abs(settle(3)-settle(12))<1e-9);
 assert.ok(settle(3)>.95);
});
test("release or blocked motion uses eased recoil and returns exactly to idle",()=>{
 let b=advanceDodgePose(0,.10,true);
 const peak=b;
 b=advanceDodgePose(b,.016,false);
 assert.ok(b>peak*.65 && b<peak);
 for(let i=0;i<15;i++)b=advanceDodgePose(b,.025,false);
 assert.equal(b,0);
});
test("maximum display pose stays within the designed center-of-mass bounds",()=>{
 const p=dodgePose(4,1,3);
 assert.equal(p.pitch,.33);assert.equal(p.drop,-.11);
});
