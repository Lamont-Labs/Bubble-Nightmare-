import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wardenSignal } from '../src/game/wardenSignal.ts';
import { advanceTrial, beginTrial, LANTERN } from '../src/game/encounter.ts';
test('the closed form braces and never exposes a cast target during warning', () => {
  const a=wardenSignal('warning',2.1),b=wardenSignal('warning',.24);
  assert.ok(a.ward && a.body && !a.aperture);
  assert.equal(a.telegraph,0);assert.ok(b.telegraph>.8&&!b.aperture);
});
test('opening replaces ward geometry, not merely a change of color', () => {
  const s=wardenSignal('opening',2.8);
  assert.ok(s.body&&s.aperture&&!s.ward);
  assert.equal(s.openingFraction,1);
});
test('model and effects cannot show a stale false target during regroup or cleared', () => {
  for(const p of ['gather','return','regroup','cleared']){
    const s=wardenSignal(p,1);
    assert.ok(!s.body&&!s.aperture&&!s.ward);
  }
  assert.ok(!wardenSignal('opening',0).aperture);
});
test('the actual encounter transition enables the exposed ember without changing guard', () => {
  const s=advanceTrial(beginTrial(true,false),0,LANTERN,true,true);
  const after=advanceTrial(s,2.1,{x:3.55,z:LANTERN.z},false,true);
  assert.ok(wardenSignal(after.phase,after.left).aperture);
  assert.equal(after.guard,3);
});

import { encounterAim } from '../src/game/wardenFraming.ts';
test('portrait combat view turns to the angular midpoint of the actor and Warden',()=>{
  const eye={x:5.38,z:-2.4},hero={x:4.8,z:3.33},warden={x:0,z:7.8};
  const aim=encounterAim(eye,hero,warden,1);
  const yaw=p=>Math.atan2(p.x-eye.x,p.z-eye.z);
  assert.ok(Math.abs(yaw(aim)-(yaw(hero)+yaw(warden))/2)<.001);
  assert.ok(Math.abs(yaw(warden)-yaw(aim))<Math.atan(420/760*Math.tan(.91/2)));
  assert.deepEqual(encounterAim(eye,hero,warden,0),hero);
});
test('short-arc camera avoids flipping around a close target',()=>{
  const eye={x:0,z:0},hero={x:.1,z:-4},enemy={x:-.1,z:-4};
  const aim=encounterAim(eye,hero,enemy,1);
  assert.ok(aim.z<-3.9&&Math.abs(aim.x)<.01);
});
test('camera accepts engine vectors with prototype-backed coordinates',()=>{
  class Position {
    constructor(x,z){this._x=x;this._z=z;}
    get x(){return this._x;} get z(){return this._z;}
  }
  const hero=new Position(-2,4);
  assert.deepEqual(encounterAim(new Position(-2,0),hero,new Position(0,8),0),{x:-2,z:4});
});
