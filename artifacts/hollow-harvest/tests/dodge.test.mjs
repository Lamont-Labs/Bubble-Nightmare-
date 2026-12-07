import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DODGE_DISTANCE,DODGE_DURATION,dodgeDirection,sweepDodge} from '../src/game/dodge.ts';
import {advanceTrial,beginTrial,LANTERN} from '../src/game/encounter.ts';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('steer with camera-relative input even when facing the other way',()=>{
  const d=dodgeDirection(1,0,Math.PI/2,0);
  near(d.x,0);near(d.z,-1);
});
test('no intent uses facing and preserves unit speed',()=>{
  const d=dodgeDirection(.02,.04,0,Math.PI/2);
  near(d.x,1);near(d.z,0);
});
test('diagonal touch does not move farther',()=>{
  const d=dodgeDirection(.31,.56,.57,0);
  near(Math.hypot(d.x,d.z),1);
});
test('collision stops before a blocked region even when final destination is clear',()=>{
  const p=sweepDodge(0,0,1,0,3.55,(x)=>x>=.91&&x<=1.2);
  assert.ok(p.blocked&&p.x>.79&&p.x<.91);
});
test('different frame partitions each travel the intended distance',()=>{
  for(const dt of [1/120,1/30,.05]){
    let t=0,x=0;
    while(t<DODGE_DURATION){
      const step=Math.min(dt,DODGE_DURATION-t);
      x=sweepDodge(x,0,1,0,step*DODGE_DISTANCE/DODGE_DURATION,()=>false).x;t+=step;
    }
    near(x,DODGE_DISTANCE);
  }
});
test('a blocked dodge does not grant immunity inside the Warden circle',()=>{
  const prior=advanceTrial(beginTrial(true,false),0,LANTERN,true,true);
  const blocked=sweepDodge(0,LANTERN.z,1,0,DODGE_DISTANCE,x=>x>=1);
  const clear=sweepDodge(0,LANTERN.z,1,0,DODGE_DISTANCE,()=>false);
  assert.equal(advanceTrial(prior,2.1,blocked,false,true).guard,2);
  assert.equal(advanceTrial(prior,2.1,clear,false,true).guard,3);
});
