import type {Scene} from "@babylonjs/core/scene";
import {Mesh} from "@babylonjs/core/Meshes/mesh";
import {CreateSphere} from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import {CreateTorus} from "@babylonjs/core/Meshes/Builders/torusBuilder";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {emberCue,EMBER_CUE_DURATION} from "./emberCue";

export function createEmberArt(scene:Scene){
 function glow(name:string,hex:string,mesh:Mesh,alpha=1){
  const m=new StandardMaterial(name,scene);
  m.diffuseColor=Color3.Black();
  m.emissiveColor=Color3.FromHexString(hex);
  m.disableLighting=true;m.specularColor=Color3.Black();m.alpha=alpha;
  mesh.material=m;mesh.isPickable=false;mesh.setEnabled(false);
  return {mesh,m};
 }
 const pearl=glow("hottest ember","#fffcca",CreateSphere("ember-flight",{diameter:.36,segments:12},scene));
 const mantle=glow("soft ember amber","#fa8a45",CreateSphere("ember-flight-halo",{diameter:.54,segments:12},scene),.32);
 const trail=Array.from({length:7},(_,i)=>glow("warm ember trail "+i,i<3?"#ffba69":"#af5372",
   CreateSphere("ember-flight-tail-"+i,{diameter:.27*(1-i*.08),segments:8},scene),.93-i*.10));
 const burst=glow("cast silver-gold flare","#ffe7a1",CreateTorus("ember-heart-impact",{diameter:1.1,thickness:.075,tessellation:40},scene),.93);
 const strands=Array.from({length:8},(_,i)=>glow("cast splinter "+i,i%3===0?"#fff5bd":"#ffc270",
   CreateSphere("ember-heart-spark-"+i,{diameter:.15,segments:7},scene)));
 const source=new Vector3(),target=new Vector3(),p=new Vector3();
 let age=EMBER_CUE_DURATION;
 function point(u:number,v:number,into:Vector3){
  Vector3.LerpToRef(source,target,u,into);into.y+=v;
 }
 function launch(start:Vector3,end:Vector3){
  source.copyFrom(start);target.copyFrom(end);age=0;
  const d=source.subtract(target);
  burst.mesh.rotation.set(Math.atan2(d.y,Math.hypot(d.x,d.z))+Math.PI/2,Math.atan2(d.x,d.z),0);
 }
 function draw(dt:number){
  const k=emberCue(age);
  pearl.mesh.setEnabled(k.orb);mantle.mesh.setEnabled(k.orb);
  if(k.orb){
   point(k.progress,k.arc,pearl.mesh.position);mantle.mesh.position.copyFrom(pearl.mesh.position);
   mantle.mesh.scaling.setAll(1+.1*Math.sin(age*57));
  }
  for(let i=0;i<trail.length;i++){
   const t=trail[i],a=age-(i+1)*.017, q=emberCue(a);
   const active=age<.50 && a>=.065 && q.orb;
   t.mesh.setEnabled(active);
   if(active)point(q.progress,q.arc+.032*Math.sin(i*2),t.mesh.position);
  }
  burst.mesh.setEnabled(k.impact);
  if(k.impact){
   burst.mesh.position.copyFrom(target);
   burst.mesh.scaling.setAll(.27+k.burst*1.57);
   burst.m.alpha=.91*(1-k.burst);
  }
  strands.forEach((s,i)=>{
   s.mesh.setEnabled(k.impact);
   if(!k.impact)return;
   const a=i*Math.PI/4;
   p.set(target.x+.68*k.burst*Math.cos(a),target.y+.52*k.burst*Math.sin(a),target.z+.26*k.burst*(i%2===0?1:-1));
   s.mesh.position.copyFrom(p);
   s.mesh.scaling.setAll(.99-k.burst*.86);
   s.m.alpha=1-k.burst;
  });
  age=Math.min(EMBER_CUE_DURATION,age+dt);
  return {pose:k.throwPose,active:k.orb||k.impact};
 }
 return {launch,draw};
}
