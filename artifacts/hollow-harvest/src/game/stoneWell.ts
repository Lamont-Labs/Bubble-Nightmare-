import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";

// Art only. The existing farm obstacle, pickup and camera rules own interaction.
export function createStoneWell(scene: Scene, x: number, z: number) {
  let seed = 0xa10e59;
  const noise = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const groups = new Map<StandardMaterial, Mesh[]>();
  const mat = (name: string, hex: string, glow = 0) => {
    const paint = Color3.FromHexString(hex);
    const m = new StandardMaterial("well-" + name, scene);
    m.diffuseColor = paint;
    m.specularColor = new Color3(.125,.12,.12);
    m.specularPower = 33;
    if (glow) m.emissiveColor = paint.scale(glow);
    return m;
  };
  function use(m: Mesh, paint: StandardMaterial, dx = 0, y = 0, dz = 0) {
    m.isPickable = false; m.material = paint; m.position.set(x + dx, y, z + dz);
    const meshes = groups.get(paint) ?? [];
    meshes.push(m); groups.set(paint, meshes);
    return m;
  }
  function box(paint: StandardMaterial, dx: number, y: number, dz: number, w: number, h: number, d: number) {
    return use(CreateBox("well-work", { width: w, height: h, depth: d }, scene), paint, dx, y, dz);
  }
  function cylinder(paint: StandardMaterial, dx: number, y: number, dz: number, diameter: number, height: number, top = diameter) {
    return use(CreateCylinder("well-turning", {diameterBottom: diameter, diameterTop: top, height, tessellation: 16}, scene), paint, dx, y, dz);
  }
  const stone = mat("lichen-limestone", "#ffffff");
  const mortar = mat("dark-recess", "#343a43");
  const water = mat("still-water", "#1a4854", .20);
  const ripples = mat("water-ripples", "#528487", .14);
  const oak = mat("silvered-oak", "#6b5142");
  const grain = mat("oak-grain", "#4b3733");
  const bronze = mat("old-bronze", "#a77b50");
  const roof = mat("patina-slate", "#ffffff");
  const glass = mat("small-amber-glass", "#ffb256", .66);
  const pos: number[] = [], colors: number[] = [], indices: number[] = [];
  const point = (a: number, r: number, h: number, c: Color3) => {
    const i = pos.length / 3; pos.push(Math.sin(a)*r,h,Math.cos(a)*r);
    colors.push(c.r,c.g,c.b,1); return i;
  };
  const quad = (a: number,b: number,c: number,d: number) => indices.push(a,b,c,a,c,d);
  const stoneHues = ["#8e95a0","#7e8790","#8f918c","#8e9d91","#7a8394"].map(Color3.FromHexString);
  // Authored chamfer profile rounds the outer edge and leaves dark recessed joints.
  const courses = [
    [.04,.25,1.33,1.01,14],
    [.279,.48,1.28,1.03,13],
    [.508,.70,1.275,1.04,13],
    [.729,.91,1.30,1.02,14],
    [.943,1.104,1.355,.93,13],
  ];
  courses.forEach(([bottom,top,rOuter,rInner,segments], row) => {
    const turn = 2*Math.PI/segments;
    for (let k=0;k<segments;k++) {
      const a0 = (k+row*.48)*turn + .017 + noise()*.010;
      const a1 = (k+1+row*.48)*turn - .017 - noise()*.010;
      const irregular = noise()*.037-.018;
      const tint = stoneHues[Math.floor(noise()*stoneHues.length)];
      const profiles = [
        [rInner+.03,bottom], [rOuter-.055,bottom], [rOuter,bottom+.043],
        [rOuter+irregular,top-.046],[rOuter-.042,top],[rInner+.021,top],[rInner,top-.029],[rInner,bottom+.027],
      ];
      const rings: number[][] = [];
      for (let j=0;j<profiles.length;j++) {
        const [r,h] = profiles[j];
        const ll = [.77,.75,.90,1.02,1.17,.92,.62,.54][j];
        rings.push(Array.from({length:4},(_,n) => {
          const a=a0+(a1-a0)*n/3;
          const endChamfer=n===0||n===3;
          const lichen=(row>=2 && Math.sin(a*3.2+row)>.54)? .18 : 0;
          const c=Color3.Lerp(tint,Color3.FromHexString("#b4b48d"),lichen).scale(ll*(.93+noise()*.13));
          return point(a,r+(endChamfer&&j>=2&&j<=4?-.033:0),h+(j===4||j===5? .012*Math.sin(a*7+row):0),c);
        }));
      }
      for (let j=0;j<rings.length;j++) for(let n=0;n<3;n++) {
        const r=rings[j], v=rings[(j+1)%rings.length];
        quad(r[n],v[n],v[n+1],r[n+1]);
      }
      for (let j=1;j<rings.length-1;j++) {
        indices.push(rings[0][0],rings[j][0],rings[j+1][0],rings[0][3],rings[j+1][3],rings[j][3]);
      }
    }
  });
  const apply = (name: string, p: number[], i: number[], c: number[], m: StandardMaterial) => {
    const n: number[] = [];
    VertexData.ComputeNormals(p,i,n);
    const data = new VertexData();
    data.positions=p;data.indices=i;data.normals=n;data.colors=c;
    const mesh=new Mesh(name,scene);data.applyToMesh(mesh);
    // Some edge facets are intentionally double-sided for grazing mobile views.
    m.backFaceCulling=false;
    use(mesh,m);
  };
  apply("cut and weathered limestone",pos,indices,colors,stone);
  const floor = cylinder(mortar,0,.39,0,2.14,.77,2.11);
  floor.scaling.z=1;
  cylinder(water,0,.807,0,1.82,.025,1.82);
  for (const [radius,dx,dz] of [[.57,.16,-.10],[1.29,-.13,.08]]) {
    use(CreateTorus("well-water-ripple",{diameter:radius,thickness:.013,tessellation:16},scene),ripples,dx,.826,dz);
  }
  for (const side of [-1,1]) {
    box(oak,side*1.02,1.94,0,.175,1.8,.20).rotation.z = side * .025;
    box(grain,side*1.03,1.20,0,.224,.24,.243);
    box(bronze,side*1.024,2.43,0,.198,.052,.221);
    for (const face of [-1,1]) {
      box(grain,side*.75,2.44,face*.10,.09,.78,.11).rotation.z=-side*.71;
    }
  }
  box(oak,0,2.70,0,2.58,.15,.20);
  cylinder(oak,0,2.17,.05,.226,2.15).rotation.z=Math.PI/2;
  for (const dx of [-.25,-.17,-.085,0,.082,.161,.245]) {
    const coil=use(CreateTorus("rope-coil",{diameter:.243,thickness:.025,tessellation:10},scene),bronze,dx,2.17,.05);
    coil.rotation.z=Math.PI/2;
  }
  cylinder(bronze,0,1.71,.132,.031,.88);
  cylinder(grain,0,1.16,.133,.37,.29,.44);
  for (const y of [1.074,1.226]) cylinder(bronze,0,y,.133,.416,.032,.44);
  const rpos: number[] = [],ridx: number[] = [],rc: number[] = [];
  function roofPoint(xx:number,yy:number,zz:number,hue:Color3) {
    const i=rpos.length/3; rpos.push(xx,yy,zz);rc.push(hue.r,hue.g,hue.b,1);return i;
  }
  const shade=["#4e6873","#4d6269","#61797d","#526a73","#40515d"].map(Color3.FromHexString);
  for(const slope of [-1,1]) for(let row=0;row<5;row++) for(let col=0;col<8;col++) {
    const near=row*.226, far=near+.275;
    const left=-1.36+col*.344 + (row%2?.014:-.009);
    const right=left+.328;
    const offset=noise()*.023;
    const yy=(s:number)=>3.45-s*.67+offset;
    const c=shade[Math.floor(noise()*shade.length)];
    const i=roofPoint(left,yy(near),slope*near,c);
    const j=roofPoint(right,yy(near)+.012,slope*near,c.scale(.95));
    const k=roofPoint(right,yy(far)-.026,slope*far,c.scale(.85));
    const l=roofPoint(left,yy(far)-.018,slope*far,c.scale(.88));
    if (slope===1) ridx.push(i,l,k,i,k,j); else ridx.push(i,j,k,i,k,l);
    const f=roofPoint(right,yy(far)-.065,slope*far,c.scale(.65));
    const g=roofPoint(left,yy(far)-.065,slope*far,c.scale(.68));
    if (slope===1) ridx.push(k,l,g,k,g,f); else ridx.push(l,k,f,l,f,g);
  }
  // Fill the two gables behind the end rafters; the primary approach is end-on.
  for (const end of [-1,1]) for (let n=0;n<11;n++) {
    const a=-1.08+n*.199,b=a+.181;
    const high=(at:number)=>3.412-Math.abs(at)*.673;
    const xx=end*1.273;
    const c=Color3.FromHexString(n%3===0?"#604842":n%3===1?"#725951":"#523e39");
    const i=roofPoint(xx,2.735,a,c.scale(.85));
    const j=roofPoint(xx,high(a),a,c);
    const k=roofPoint(xx,high(b),b,c);
    const l=roofPoint(xx,2.735,b,c.scale(.85));
    if(end>0)ridx.push(i,j,k,i,k,l);else ridx.push(i,k,j,i,l,k);
  }
  apply("staggered slate with vertical cedar gables",rpos,ridx,rc,roof);
  box(oak,0,3.435,0,2.80,.106,.16);
  box(bronze,0,3.486,0,2.72,.044,.074);
  for(const side of [-1,1]) {
    box(grain,0,2.66,side*1.153,2.80,.109,.13);
    for(const end of [-1,1]) {
      box(oak,end*1.28,3.043,side*.56,.096,.095,1.35).rotation.x=side*.60;
    }
  }
  box(bronze,1.08,2.53,.55,.046,.31,.044);
  cylinder(glass,1.08,2.27,.55,.235,.255,.19);
  for(const y of [2.135,2.408]) cylinder(bronze,1.08,y,.55,.266,.066,.201);
  for (let i=0;i<4;i++) {
    const a=i*Math.PI/2;
    box(bronze,1.08+.11*Math.cos(a),2.27,.55+.11*Math.sin(a),.025,.246,.025);
  }
  // Batch by material to keep detail bounded, but never attach physics bodies or pick handlers.
  for(const [m,meshes] of groups) {
    const merged=meshes.length===1 ? meshes[0] : Mesh.MergeMeshes(meshes,true,true);
    if(merged) {
      merged.name=m.name; merged.isPickable=false; merged.freezeWorldMatrix();
    }
  }
}
