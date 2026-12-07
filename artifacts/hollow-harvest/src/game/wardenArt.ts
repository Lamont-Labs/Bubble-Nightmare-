import type { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { CreateTube } from "@babylonjs/core/Meshes/Builders/tubeBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { WARDEN, type Trial } from "./encounter";
import { wardenSignal } from "./wardenSignal";

type Ring = [y:number, rx:number, rz:number, z:number];
const tau=2*Math.PI;
export function createWardenArt(scene:Scene) {
  const root=new TransformNode("warden-harvest-veil",scene);
  root.position.set(WARDEN.x,0,WARDEN.z);
  const mantle=new TransformNode("warden-gathered-cloth",scene);mantle.parent=root;
  const face=new TransformNode("warden-deer-skull",scene);face.parent=mantle;face.position.set(0,2.87,.12);
  const ribs=new TransformNode("warden-closed-thorn-ribs",scene);ribs.parent=mantle;
  const ember=new TransformNode("warden-exposed-lantern",scene);ember.parent=mantle;ember.position.set(0,1.82,.62);
  function material(name:string,hex:string,light=false) {
    const m=new StandardMaterial(name,scene);const c=Color3.FromHexString(hex);
    m.diffuseColor=c;m.specularColor=Color3.Black();
    m.emissiveColor=c.scale(light?1:.19);m.disableLighting=light;return m;
  }
  const scuffedWood=material("burnt antler grain","#8d6871");
  const paintedBone=material("deer skull patina","#d0b19d");
  const nightShade=material("witchcloth folds","#9a849a");
  const wardPaint=material("smoldering red ward","#bd4e52");
  const emberGold=material("exposed ember","#ffce82",true);
  const emberIvory=material("open heart catchlight","#fff3a6",true);
  const eyePaint=material("warden eyes","#f56f83",true);
  const socket=material("eye socket hollows","#2a1834");
  function mesh(name:string,p:TransformNode, pos:number[], indices:number[], m:StandardMaterial, colors?:number[]){
    const data=new VertexData();data.positions=pos;data.indices=indices;
    const normals:number[]=[];VertexData.ComputeNormals(pos,indices,normals);
    data.normals=normals;if(colors) data.colors=colors;
    const mesh=new Mesh(name,scene);data.applyToMesh(mesh);
    mesh.parent=p;mesh.material=m;mesh.isPickable=false;return mesh;
  }
  function loft(name:string,p:TransformNode,levels:Ring[],steps:number,m:StandardMaterial,folds:number,colors=false) {
    const pos:number[]=[];const indices:number[]=[];const dyes:number[]=[];
    levels.forEach(([y,rx,rz,z],i)=>{
      for(let j=0;j<steps;j++){
        const a=j*tau/steps,fold=1+folds*(Math.sin(a*7+i*.94)+.35*Math.cos(a*11-i*.71));
        const rag=i===0?.28*(.5+.5*Math.cos(a*5+.17)):0;
        pos.push(Math.cos(a)*rx*fold,y+rag,Math.sin(a)*rz*fold+z);
        if(colors){
          const dusty=.48+.19*Math.sin(a*7+i*.91)+.084*Math.cos(a*13+i);
          dyes.push(dusty*.87,dusty*.69,dusty*1.04,1);
        }
        if(i>0){
          const x=(i-1)*steps+j,n=(i-1)*steps+(j+1)%steps;
          indices.push(x,n,n+steps,x,n+steps,x+steps);
        }
      }
    });
    return mesh(name,p,pos,indices,m,colors?dyes:undefined);
  }
  const torso=loft("folded-tattered-robe",mantle,[
    [.22,.55,.28,-.09],[.62,.86,.47,-.19],[1.05,.68,.37,-.11],
    [1.38,.56,.36,-.05],[1.84,.66,.40,-.08],[2.25,.92,.43,-.02],
    [2.49,.84,.46,-.02],[2.66,.57,.39,0],[2.78,.37,.31,.015],
  ],42,nightShade,.12,true);
  // Mask form has a narrow lower bone and broad raised cheekbones.
  loft("tapered deer-skull mask",face,[
    [-.57,.09,.087,.35],[-.46,.14,.12,.36],[-.28,.16,.14,.37],
    [-.12,.22,.19,.36],[.02,.35,.23,.29],[.18,.31,.21,.23],
    [.36,.24,.16,.15],[.43,.05,.031,.125],
  ],34,paintedBone,.019);
  function tube(name:string,p:TransformNode,coordinates:number[][],radius:number,m:StandardMaterial){
    const path=coordinates.map(([x,y,z])=>new Vector3(x,y,z));
    const n=path.length;
    const b=CreateTube(name,{path,tessellation:9,radiusFunction:i=>Math.max(.005,radius*(1-i/(n-.6))),cap:Mesh.CAP_ALL},scene);
    b.parent=p;b.material=m;b.isPickable=false;return b;
  }
  function light(name:string,p:TransformNode,x:number,y:number,z:number,w:number,h:number,d:number,m:StandardMaterial){
    const b=CreateSphere(name,{segments:10,diameter:1},scene);
    b.parent=p;b.position.set(x,y,z);b.scaling.set(w,h,d);b.material=m;b.isPickable=false;return b;
  }
  const roots:TransformNode[]=[];
  for(const sign of [-1,1]){
    const antler=new TransformNode("bent-antler",scene);antler.parent=face;
    antler.position.set(sign*.23,.26,.06);roots.push(antler);
    const direction=(pts:number[][])=>pts.map(([x,y,z])=>[sign*x,y,z]);
    tube("split main antler",antler,direction([[0,0,0],[.15,.18,-.025],[.27,.33,-.062],[.38,.53,-.09],[.43,.69,-.095],[.40,.84,-.08]]),.108,scuffedWood);
    tube("first antler fork",antler,direction([[.19,.24,-.038],[.37,.32,-.045],[.53,.42,-.033],[.65,.51,-.015]]),.067,scuffedWood);
    tube("second antler fork",antler,direction([[.33,.45,-.045],[.39,.62,.03],[.49,.78,.06]]),.046,paintedBone);
    const hollow=light("carved socket",face,sign*.147,.028,.509,.168,.109,.044,socket);hollow.rotation.z=sign*.14;
    const iris=light("ember under the antler",face,sign*.151,.026,.532,.089,.027,.029,eyePaint);iris.rotation.z=sign*.15;
    tube("curved protective thorn",ribs,direction([[.75,2.57,.06],[.72,2.22,.28],[.58,1.94,.51],[.42,1.75,.68],[.14,1.59,.77],[.023,1.43,.77]]),.11,wardPaint);
    tube("second protective thorn",ribs,direction([[.62,2.2,.16],[.52,1.96,.4],[.23,1.88,.66],[.075,1.8,.72]]),.074,scuffedWood);
    tube("dangling bark talon",mantle,direction([[.72,2.26,0],[1.0,1.96,.04],[1.16,1.56,.15],[1.23,1.20,.25],[1.11,1.01,.41]]),.141,nightShade);
  }
  const heart=light("ember primary",ember,0,0,0,.39,.58,.26,emberGold);
  const catchlight=light("ember inner",ember,.053,.06,.12,.13,.27,.11,emberIvory);
  function draw(trial:Trial,t:number,x:number,z:number){
    const v=wardenSignal(trial.phase,trial.left);
    root.setEnabled(v.body);
    if(!v.body)return;
    root.position.y=.13+.09*Math.sin(t*2.58)-v.telegraph*.089;
    root.rotation.y=Math.atan2(x-WARDEN.x,z-WARDEN.z);
    const opening=v.aperture;
    ribs.setEnabled(v.ward);
    ember.setEnabled(opening);
    face.rotation.x=opening?-.17:.03+.24*v.telegraph;
    mantle.scaling.x=opening?1.06:.95+.06*v.telegraph;
    torso.rotation.z=.031*Math.sin(t*2.2);
    roots.forEach((a,i)=>{a.rotation.z=(i===0?1:-1)*(opening?.15:v.telegraph*.08);});
    const pulse=1+.115*Math.sin(t*(opening?8.3:3.));
    heart.scaling.set(.39*pulse,.50*pulse+.032,.25*pulse);
    catchlight.rotation.y=t*2.4;
  }
  return {draw, hearthPoint(){ember.computeWorldMatrix(true);return ember.getAbsolutePosition().clone();}};
}
