import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";

// Visual geometry only: existing stance, reach, animation pivots and collisions own gameplay.
export function createHarvestKeeper(scene: Scene, skin: TransformNode) {
  const cloth = new StandardMaterial("keeper-painted-surfaces", scene);
  cloth.diffuseColor = Color3.White();
  cloth.specularColor = new Color3(.17,.14,.12);
  cloth.specularPower = 22;
  cloth.backFaceCulling = false;
  const ember = new StandardMaterial("keeper-eye-embers", scene);
  ember.diffuseColor = Color3.FromHexString("#f9b55c");
  ember.emissiveColor = Color3.FromHexString("#ffb051").scale(.8);
  ember.backFaceCulling = false;

  type V = readonly [number, number, number];
  type Ring = readonly [number, number, number, number, number];
  type Geometry = { p:number[]; i:number[]; c:number[] };
  const geometry = new Map<TransformNode, Geometry>();
  const data = (parent:TransformNode) => {
    let g = geometry.get(parent);
    if (!g) {g={p:[],i:[],c:[]}; geometry.set(parent,g);}
    return g;
  };
  const node = (name:string, parent:TransformNode, [x,y,z]:V) => {
    const n=new TransformNode(name,scene);n.parent=parent;n.position.set(x,y,z);return n;
  };
  const point=(g:Geometry,v:V,col:Color3,shade=1) => {
    const index=g.p.length/3;
    g.p.push(...v);g.c.push(col.r*shade,col.g*shade,col.b*shade,1);
    return index;
  };
  const quad=(g:Geometry,a:number,b:number,c:number,d:number)=>g.i.push(a,b,c,a,c,d);
  function profile(parent:TransformNode, rings:readonly Ring[], tint:string, facets=20, ripple=0) {
    const g=data(parent), col=Color3.FromHexString(tint);
    const loop:number[][]=[];
    rings.forEach(([y,rx,rz,cx,cz],row)=>{
      loop.push(Array.from({length:facets},(_,n)=>{
        const a=n*2*Math.PI/facets;
        const wave=Math.sin(a*5+.52*row), crease=Math.cos(a*3-.28*row);
        const rf=1+ripple*(wave*.65+crease*.35);
        // Sculpted cross sections and baked hue shifts preserve shape under the cool moonlight.
        return point(g,[cx+rx*rf*Math.sin(a),y+ripple*rx*wave,cz+rz*rf*Math.cos(a)],col,
          .91+Math.cos(a+.76)*.10+wave*.061+(.11*row)/rings.length);
      }));
    });
    for(let j=0;j<loop.length-1;j++) for(let n=0;n<facets;n++){
      const next=(n+1)%facets;quad(g,loop[j][n],loop[j+1][n],loop[j+1][next],loop[j][next]);
    }
    for(const row of [0,rings.length-1]){
      const [y,,,x,z]=rings[row],c=point(g,[x,y,z],col,.91);
      for(let n=0;n<facets;n++){
        const next=(n+1)%facets;
        if(row===0)g.i.push(c,loop[row][n],loop[row][next]);else g.i.push(c,loop[row][next],loop[row][n]);
      }
    }
  }
  function trim(parent:TransformNode, path:readonly V[], radius:number, tint:string) {
    const g=data(parent),col=Color3.FromHexString(tint);
    const p=path.map(v=>new Vector3(...v));const sides=6;
    const loops=p.map((v,j)=>{
      const dir=p[Math.min(j+1,p.length-1)].subtract(p[Math.max(j-1,0)]).normalize();
      const first=Vector3.Cross(dir, Math.abs(dir.y)>.91 ? Vector3.Forward() : Vector3.Up()).normalize();
      const next=Vector3.Cross(dir,first);
      return Array.from({length:sides},(_,i)=>{
        const a=i*2*Math.PI/sides, k=v.add(first.scale(radius*Math.cos(a))).add(next.scale(radius*Math.sin(a)));
        return point(g,[k.x,k.y,k.z],col,.88+i*.045);
      });
    });
    for(let j=0;j<loops.length-1;j++)for(let n=0;n<sides;n++){
      const k=(n+1)%sides;quad(g,loops[j][n],loops[j][k],loops[j+1][k],loops[j+1][n]);
    }
  }
  function surface(parent:TransformNode, rows:readonly (readonly V[])[], tint:string) {
    const g=data(parent),col=Color3.FromHexString(tint);
    const id=rows.map((row,r)=>row.map((v,c)=>point(g,v,col,.76 + .28*Math.sin(1+c*.8+r*.26))));
    for(let y=0;y<id.length-1;y++)for(let x=0;x<id[y].length-1;x++)quad(g,id[y][x],id[y][x+1],id[y+1][x+1],id[y+1][x]);
  }
  const torso=node("keeper-coat-pivot",skin,[0,1.24,0]);
  profile(torso,[[-.42,.364,.215,.006,-.033],[-.32,.338,.222,0,-.011],[-.14,.274,.207,0,0],
    [.06,.326,.204,0,0],[.242,.374,.203,.008,0],[.344,.247,.155,.006,.013],[.406,.165,.136,0,.017]],
    "#58455d",24,.11);
  profile(torso,[[-.244,.299,.229,0,-.008],[-.177,.293,.231,0,-.005]],"#80563f",24,.028);
  for(const side of [-1,1]){
    const sg=side;
    surface(torso,[
      [[sg*.08,.31,-.147],[sg*.237,.289,-.165]],
      [[sg*.109,.204,-.20],[sg*.277,.173,-.166]],
      [[sg*.126,.05,-.206],[sg*.31,.08,-.153]],
    ],"#807384");
    trim(torso, [[sg*.081,.31,-.154],[sg*.109,.2,-.206],[sg*.126,.052,-.212]],.013,"#ad8272");
    trim(torso, [[sg*.13,.28,.145],[sg*.19,.14,.195],[sg*.20,-.022,.187],[sg*.167,-.18,.193]],.014,"#9c7056");
  }
  trim(torso, [[.019,.29,-.154],[.033,.138,-.218],[.025,-.095,-.221],[.014,-.33,-.239]],.009,"#b28066");
  surface(torso,[[[-.229,-.02,-.19],[-.152,-.031,-.211]],[[-.232,-.163,-.189],[-.14,-.151,-.218]]],"#344952");
  for(let i=0;i<5;i++){
    const x=-.21+i*.012;
    trim(torso,[[x,-.03,-.201],[x+.014,-.054,-.211]],.006,"#d4a67c");
  }

  const hat=node("keeper-hat",skin,[0,2.11,.008]);
  const brim=(r:number, y:number, tint:string) => {
    const steps=36,g=data(hat),st=Color3.FromHexString(tint);
    const rings=[r,r*.93,r*.55,r*.40].map((rad,j)=>Array.from({length:steps},(_,k)=>{
      const a=k*Math.PI*2/steps,shape=1+.075*Math.cos(a-1.4)+.05*Math.sin(3*a+.8);
      return point(g,[Math.sin(a)*rad*shape,y+.095*Math.sin(a-.7)*(1-j*.20)+.042*Math.cos(a*3+.4)*(1-j*.25),
        Math.cos(a)*rad*.86*shape],st,.84+.13*Math.cos(a-.8)+.055*j);
    }));
    for(let j=0;j<rings.length-1;j++)for(let k=0;k<steps;k++){
      const n=(k+1)%steps;quad(g,rings[j][k],rings[j][n],rings[j+1][n],rings[j+1][k]);
    }
    return rings[0];
  };
  const edgeTop=brim(.554,.011,"#604658");
  const edgeBottom=brim(.550,-.024,"#362c3c");
  for(let k=0;k<edgeTop.length;k++){
    const n=(k+1)%edgeTop.length;
    quad(data(hat),edgeTop[k],edgeBottom[k],edgeBottom[n],edgeTop[n]);
  }
  profile(hat,[[-.008,.30,.238,.008,.008],[.071,.278,.218,-.014,.014],
    [.191,.257,.20,-.041,.02],[.258,.207,.168,-.067,.030],[.332,.108,.105,-.14,-.014],[.315,.031,.044,-.223,-.069]],
    "#483342",26,.11);
  profile(hat,[[.034,.295,.25,0,.007],[.106,.295,.234,-.023,.014]],"#9c5949",24,.06);
  trim(hat,[[-.295,.102,-.063],[-.317,.205,-.094],[-.265,.338,-.106],[-.223,.388,-.096]],.018,"#d2a367");
  trim(hat,[[-.291,.105,-.063],[-.346,.23,-.065],[-.337,.302,-.054]],.009,"#ad8555");

  const head=node("keeper-burlap-mask",skin,[0,1.846,.019]);
  profile(head,[[-.257,.139,.143,0,.034],[-.194,.213,.181,0,.05],[-.076,.28,.214,0,.032],
    [.052,.268,.225,.007,.017],[.162,.24,.2,.009,.009],[.253,.179,.166,.009,-.01]],
    "#9f7654",24,.071);
  for(const side of [-1,1]){
    const xx=side*.122;
    surface(head,[[[xx-.066,.098,.214],[xx+.06,.089,.226]],[[xx-.051,-.011,.232],[xx+.055,-.006,.24]]],"#3b272a");
    const eye=node("keeper-ember-"+side,head,[xx,.037,.251]);
    profile(eye,[[-.032,.019,.010,0,0],[0,.054,.021,0,.004],[.029,.014,.008,0,0]],"#ffc47b",12);
    trim(head,[[side*.236,.021,-.106],[side*.28,-.055,-.005],[side*.232,-.132,.036]],.016,"#b99566");
    for(let i=0;i<3;i++){
      const len=.15+i*.034, x=side*(.205+i*.024);
      trim(head,[[x,.033,-.106-.040*i],[x+side*.045,-.043,-.146-.043*i],[x+side*.094,-len,-.170-.038*i]],
        .014,"#bc945e");
    }
  }
  trim(head,[[-.111,-.135,.239],[-.046,-.147,.25],[.038,-.137,.256],[.104,-.115,.236]],.011,"#342335");
  for(let i=0;i<5;i++){
    const x=-.099+.044*i;
    trim(head,[[x-.012,-.119,.254],[x+.004,-.155,.255]],.008,"#d3ab78");
  }

  const scarf=node("keeper-scarf-pivot",skin,[.06,1.59,-.03]);
  profile(scarf,[[-.035,.195,.181,-.06,.021],[.028,.23,.196,-.062,.019],[.101,.206,.179,-.061,0]],
    "#ae4c44",24,.12);
  surface(scarf,[[[-.085,.025,-.161],[.13,.036,-.145],[.205,.072,-.073]],
    [[.024,-.119,-.228],[.185,-.103,-.203],[.303,-.087,-.13]],
    [[.103,-.256,-.268],[.261,-.241,-.247],[.326,-.192,-.165]],
    [[.173,-.398,-.286],[.247,-.342,-.28],[.305,-.375,-.239]]],"#ad5044");
  trim(scarf,[[.114,.029,-.163],[.186,-.104,-.213],[.258,-.24,-.253],[.243,-.349,-.29]],.013,"#ce7563");

  const limbs=[-1,1].map(side=>{
    const arm=node("arm",skin,[side*.39,1.48,0]);
    const leg=node("leg",skin,[side*.18,.89,0]);
    profile(arm,[[-.584,.087,.081,side*.002,.0],[-.502,.115,.102,side*.02,-.025],
      [-.316,.10,.115,-side*.009,-.018],[-.163,.134,.123,-side*.005,0],[.061,.137,.142,0,-.008],[.11,.083,.091,0,0]],
      "#735a71",18,.12);
    profile(arm,[[-.56,.105,.101,side*.005,-.006],[-.488,.111,.108,side*.008,-.01]],"#827888",16,.04);
    profile(arm,[[-.706,.044,.048,-side*.008,.037],[-.66,.079,.075,0,.017],[-.572,.073,.073,0,0]],"#b98a60",14,.08);
    trim(arm,[[side*.092,.017,-.078],[side*.108,-.17,-.09],[side*.072,-.3,-.09],[side*.104,-.478,-.082]],.012,"#ab8177");
    profile(leg,[[-.663,.083,.089,.007,-.004],[-.526,.104,.113,0,.006],[-.355,.125,.114,0,.004],[-.16,.124,.132,0,0],[.018,.131,.136,0,-.013]],
      "#514859",20,.13);
    profile(leg,[[-.888,.123,.182,0,.075],[-.852,.127,.199,0,.073],[-.787,.12,.194,0,.08],
      [-.733,.105,.142,0,.065],[-.656,.09,.106,0,0],[-.598,.096,.103,0,-.008]],"#3b303c",20,.04);
    profile(leg,[[-.891,.127,.19,0,.077],[-.857,.13,.2,0,.076]],"#252832",20,.015);
    trim(leg, [[side*.079,-.63,-.061],[side*.092,-.672,-.045],[side*.091,-.75,-.049]],.011,"#926854");
    return {arm,leg};
  });
  for(const [parent,g] of geometry) {
    const normals:number[]=[];VertexData.ComputeNormals(g.p,g.i,normals);
    const v=new VertexData();v.positions=g.p;v.indices=g.i;v.normals=normals;v.colors=g.c;
    const mesh=new Mesh(parent.name+"-painted-mesh",scene);v.applyToMesh(mesh);
    mesh.parent=parent;mesh.isPickable=false;
    mesh.material=parent.name.startsWith("keeper-ember-")?ember:cloth;
  }
  return {torso,scarf,limbs};
}
