import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";

// Static barn art. Position, collision, camera metadata, pickups and light points
// remain owned by farm.ts, not this representation.
export function createOldBarn(scene: Scene) {
  type V=readonly [number,number,number];
  class Batch {
    p:number[]=[];c:number[]=[];i:number[]=[];
    point(pos:V,hue:Color3,v=1){const i=this.p.length/3;this.p.push(...pos);
      this.c.push(hue.r*v,hue.g*v,hue.b*v,1);return i;}
    face(list:readonly V[],hue:Color3,shine=1){
      const ids=list.map((p,j)=>this.point(p,hue,shine*(.94+.024*(j%3))));
      for(let i=1;i<ids.length-1;i++)this.i.push(ids[0],ids[i],ids[i+1]);
    }
    box(x:number,y:number,z:number,w:number,h:number,d:number,col:Color3,angle=0){
      const co=Math.cos(angle),si=Math.sin(angle);
      const a=(u:number,v:number,t:number):V=>[x+u*co-v*si,y+u*si+v*co,z+t];
      const px=w/2,py=h/2,pz=d/2;
      const ff=[a(-px,-py,-pz),a(px,-py,-pz),a(px,py,-pz),a(-px,py,-pz)];
      const bb=[a(-px,-py,pz),a(px,-py,pz),a(px,py,pz),a(-px,py,pz)];
      this.face(ff,col,1.04);this.face(bb.slice().reverse(),col,.89);
      this.face([ff[0],bb[0],bb[1],ff[1]],col,.69);
      this.face([ff[3],ff[2],bb[2],bb[3]],col,1.24);
      this.face([ff[1],bb[1],bb[2],ff[2]],col,.86);
      this.face([ff[0],ff[3],bb[3],bb[0]],col,.98);
    }
    finish(name:string,emissive=0){
      const material=new StandardMaterial(name+"-finish",scene);
      material.diffuseColor=Color3.White();material.specularColor=new Color3(.11,.10,.09);
      material.specularPower=30;material.backFaceCulling=false;
      if(emissive){material.disableLighting=true;material.emissiveColor=Color3.FromHexString("#ffb96f").scale(emissive);}
      const n:number[]=[];VertexData.ComputeNormals(this.p,this.i,n);
      const data=new VertexData();data.positions=this.p;data.indices=this.i;data.normals=n;data.colors=this.c;
      const mesh=new Mesh(name,scene);data.applyToMesh(mesh);
      mesh.material=material;mesh.isPickable=false;mesh.freezeWorldMatrix();return mesh;
    }
  }
  const wall=new Batch(), roof=new Batch(), glow=new Batch(), accents=new Batch();
  let seed=0x914e35;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const c=(s:string)=>Color3.FromHexString(s), color=(arr:Color3[])=>arr[Math.floor(rnd()*arr.length)];
  const siding=["#7c5545","#70504b","#5f4141","#86614e","#674644","#774d43","#816050"].map(c);
  const cedar=c("#93745b"),trim=c("#78675b"),iron=c("#383641"),recess=c("#231f29"),seam=c("#44343a");
  const roofPalette=["#3c4b64","#526477","#344559","#495a70","#52616f","#46556d"].map(c);
  const masonry=["#6c717c","#7b808a","#6a777b","#8a877d","#67727a"].map(c);
  const archTop=(x:number)=>7.49-.42*Math.abs(x);
  // Dark structural volumes back the irregular planks and purposeful shadow gaps.
  wall.box(0,2.47,15,12.94,4.7,9.96,seam);
  for(const end of [-1,1]){
    const z=end<0?9.88:20.01;
    wall.face([[-6.50,4.75,z],[6.50,4.75,z],[0,7.47,z]],seam);
    for(let i=0;i<36;i++){
      const lx=-6.47+i*.359,rx=lx+.326,x=(lx+rx)/2;
      const top=Math.min(archTop(lx),archTop(rx))-.037-rnd()*.037;
      const tint=color(siding), zz=z+end*.017;
      if(top>4.73)wall.face([[lx,4.71,zz],[rx,4.71,zz],[rx,top,zz],[lx,top-.02,zz]],tint);
      const door= Math.abs(x)<1.78,window=Math.abs(Math.abs(x)-3.95)<.72;
      if(end>0||!door&&!window)wall.box(x,2.57,zz,.331,4.37,.071,tint);
      else if(window){
        wall.box(x,1.33,zz,.331,1.86,.071,tint);
        wall.box(x,4.27,zz,.331,.97,.071,tint);
      }else wall.box(x,4.13,zz,.331,1.18,.071,tint);
      for(let p=0;p<3;p++){
        const yy=.64+rnd()*3.94;
        if(end<0&&(door&&yy<3.65||window&&yy>2.28&&yy<3.8))continue;
        wall.box(x+(.5-rnd())*.19,yy,zz+end*.042,.018,.15+rnd()*.21,.012,tint.scale(.69));
      }
    }
  }
  for(const sign of [-1,1]){
    for(let i=0;i<27;i++)wall.box(sign*6.49,2.59,10.03+i*.369,.072,4.37,.34,color(siding));
    for(const z of [9.72,20.15]){
      accents.box(sign*6.32,2.55,z,.27,4.92,.209,cedar);
      accents.box(sign*6.53,2.60,z,.102,4.84,.244,trim);
    }
  }

  // A regular collider with visibly pitched material rather than pyramid filler.
  for(const pitch of [-1,1]) {
    const py=(x:number)=>7.55-.42*x;
    roof.face([[0,py(0),9.27],[pitch*6.78,py(6.78),9.27],
      [pitch*6.78,py(6.78),20.64],[0,py(0),20.64]],c("#344254"));
    for(let course=0;course<14;course++)for(let tile=0;tile<21;tile++){
      const dx0=course*.482,dx1=dx0+.478;
      const z0=Math.max(9.27,9.27+tile*.555+(course%2?-.23:0));
      const z1=Math.min(20.63,9.27+(tile+1)*.555+(course%2?-.23:0)-.026);
      if(z1-z0<.08)continue;
      const offset=.025+rnd()*.033,tint=color(roofPalette),west=pitch*dx0,east=pitch*dx1;
      roof.face([[west,py(dx0)+offset,z0],[east,py(dx1)+offset,z0],
        [east,py(dx1)+offset,z1],[west,py(dx0)+offset,z1]],tint);
      roof.face([[east,py(dx1)+offset-.053,z0],[east,py(dx1)+offset-.051,z1],
        [east,py(dx1)+offset,z1],[east,py(dx1)+offset,z0]],tint,.72);
    }
    for(const e of [9.28,20.6]){
      accents.box(pitch*3.37,6.16,e,7.36,.19,.135,trim,-pitch*.397);
      accents.box(pitch*3.37,6.19,e-.05,7.36,.061,.075,cedar,-pitch*.397);
    }
  }
  for(let i=0;i<20;i++)accents.box(0,7.573,9.29+i*.57,.255,.115,.551,roofPalette[i%roofPalette.length]);

  for(let i=0;i<24;i++) {
    const x=-6.25+i*.54;if(Math.abs(x)<1.56)continue;
    for(let row=0;row<2;row++){
      const tone=color(masonry),xx=x+(row%2?.11:0),h=.177+rnd()*.052;
      const yz=.15+h*row*1.19;
      accents.box(xx,yz,9.66,.48+(.5-rnd())*.044,h,.29,tone);
      accents.face([[xx-.21,yz+.035,9.503],[xx+.13,yz+.02,9.503],[xx+.21,yz+.055,9.503]],tone,.86);
    }
  }

  const front=9.60;
  const door=c("#5c4140"), doorFrame=c("#a88563");
  accents.box(0,1.84,9.65,3.67,3.65,.19,recess);
  for(const sign of [-1,1]){
    for(let i=0;i<7;i++) {
      const x=sign*(.145+i*.226);
      accents.box(x,1.7,front-.061,.208,3.24,.10,i%2?door:door.scale(.91));
    }
    accents.box(sign*1.8,1.79,front-.135,.23,3.6,.225,doorFrame);
    for(const y of [.39,1.57,2.96]){
      accents.box(sign*.86,y,front-.132,1.61,.15,.14,doorFrame);
      accents.box(sign*1.53,y,front-.225,.42,.104,.043,iron);
    }
    accents.box(sign*.84,1.67,front-.155,.157,3.26,.145,cedar,sign*.43);
    accents.box(sign*.128,1.43,front-.247,.13,.24,.035,iron);
  }
  accents.box(0,3.53,front-.132,3.78,.23,.252,doorFrame);
  accents.box(0,3.69,front-.19,3.99,.095,.308,cedar);
  accents.box(0,.12,front-.06,3.75,.15,.46,masonry[1]);

  const window=(x:number,y:number,w:number,h:number,z:number,amber:string)=>{
    accents.box(x,y,z+.042,w+.38,h+.39,.17,recess);
    for(const s of [-1,1]){
      accents.box(x+s*(w*.5+.085),y,z-.11,.175,h+.37,.17,cedar);
      accents.box(x,y+s*(h*.5+.081),z-.114,w+.34,.16,.15,cedar);
    }
    accents.box(x,y-h*.5-.157,z-.126,w+.52,.12,.32,trim);
    const lum=c(amber);
    for(const col of [-1,1]) for(const row of [-1,1]){
      const px=x+col*w*.247,py=y+row*h*.25;
      glow.face([[px-w*.222,py-h*.218,z-.105],[px+w*.222,py-h*.218,z-.105],
                 [px+w*.222,py+h*.218,z-.105],[px-w*.222,py+h*.218,z-.105]],lum,.73+(row+1)*.11+(col+1)*.05);
    }
    accents.box(x,y,z-.149,.094,h+.06,.077,seam);
    accents.box(x,y,z-.15,w+.07,.095,.074,seam);
  };
  window(-3.95,3.035,1.33,1.14,9.64,"#eab66e");
  window(3.95,3.035,1.33,1.14,9.64,"#f7c878");
  window(0,5.69,1.06,.88,9.77,"#d88e55");
  accents.box(0,4.76,9.72,12.68,.12,.125,trim);
  for(const sign of [-1,1]){
    accents.box(sign*.77,5.55,9.63,.09,.98,.10,trim);
    accents.box(sign*4.93,2.38,9.75,.105,4.42,.107,cedar);
  }
  return [wall.finish("barn-handed-siding"),roof.finish("barn-indigo-shake-roof"),
    accents.finish("barn-riveted-carpentry"),glow.finish("barn-amber-glass",.86)];
}
