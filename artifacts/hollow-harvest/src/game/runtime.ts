import { acceptedEmberCue } from "./emberCue";
import { advanceDodgePose } from "./dodgePose";
import { DODGE_DURATION, DODGE_DISTANCE, DODGE_RECOVERY, dodgeDirection, sweepDodge } from "./dodge";
import { encounterAim } from "./wardenFraming";
import { advanceTrial, beginTrial, canLightHearth, CAST_RANGE, distance, FARMSTEAD_KEY, LANTERN, needsHearth, WARDEN, type Trial } from "./encounter";
import { Engine } from "@babylonjs/core/Engines/engine";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Ray } from "@babylonjs/core/Culling/ray";
import { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { createFarm, FAMILY_MEMBERS, LIMIT, obstacles, SPAWN, WISP_SAVE_KEY } from "./farm";

export const SAVE_KEY = "hollow-harvest:foundation:v1";
export type Mode = "webgl" | "webgpu";
export type NearbyAction = { id: string; kind: "wisp" | "family" | "hearth" | "cast"; label: string };
export type Dialogue = { speaker: string; text: string };
export type Guidance = { name: string; distance: number; angle: number };
export type Stats = { fps: number; ms: number; backend: string; notice: string; location: string; wisps: number; totalWisps: number; nearby: NearbyAction | null; dialogue: Dialogue | null; guidance: Guidance | null; trial: Trial };
type Checkpoint = typeof SPAWN;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const TAU = Math.PI * 2;
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function obstructed(x: number, z: number) {
  return obstacles.some(o => Math.abs(x-o.x) < o.w/2+0.38 && Math.abs(z-o.z) < o.d/2+0.38);
}
function restore(): Checkpoint {
  try {
    const p = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null");
    if (p && [p.x,p.z,p.yaw,p.pitch].every(Number.isFinite) &&
        Math.abs(p.x)<=LIMIT && Math.abs(p.z)<=LIMIT && !obstructed(p.x,p.z)) {
      return {x:p.x,z:p.z,yaw:angle(p.yaw),pitch:clamp(p.pitch,0.10,0.88)};
    }
  } catch { /* A missing or unreadable save does not block play. */ }
  return {...SPAWN};
}
function restoreWisps(validIds: Set<string>) {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(WISP_SAVE_KEY) ?? "[]");
    return new Set(Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string" && validIds.has(id)) : []);
  } catch {
    return new Set<string>();
  }
}
function placeName(x: number, z: number) {
  if (z > 7 && Math.abs(x)<13) return "The Old Barn";
  if (Math.hypot(x+14,z-2)<7) return "The Stone Well";
  if (z < -10 && Math.abs(x)<14) return "The Pumpkin Rows";
  if (Math.abs(x)>25 || Math.abs(z)>34) return "The Tree Line";
  return "Moonlit Farm";
}
function cameraClearance(target: Vector3, end: Vector3) {
  const delta=end.subtract(target), len=delta.length();
  const ray=new Ray(target,delta.normalize(),len);
  let distance=len;
  for(const o of obstacles) {
    const height=o.height ?? 1.5;
    const lo=new Vector3(o.x-o.w/2-0.22,-0.25,o.z-o.d/2-0.22);
    const hi=new Vector3(o.x+o.w/2+0.22,height,o.z+o.d/2+0.22);
    if(!ray.intersectsBoxMinMax(lo,hi)) continue;
    let near=0,far=len;
    for(const k of ["x","y","z"] as const) {
      if(Math.abs(ray.direction[k])<1e-8) continue;
      const a=(lo[k]-target[k])/ray.direction[k], b=(hi[k]-target[k])/ray.direction[k];
      near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
    }
    if(near<=far) distance=Math.min(distance,Math.max(0.35,near-0.26));
  }
  return target.add(ray.direction.scale(distance));
}

export async function startGame(
  canvas: HTMLCanvasElement, stick: HTMLElement, interactButton: HTMLButtonElement, dodgeButton: HTMLButtonElement, mode: Mode,
  onStats: (s:Stats)=>void, signal: AbortSignal,
): Promise<()=>void> {
  const initial=restore();
  let surface=canvas;
  let notice="";
  let engine: Engine | import("@babylonjs/core/Engines/webgpuEngine").WebGPUEngine | undefined;
  let cleanup=()=>{};
  const removeGpuSurface=()=>{
    if(surface===canvas) return;
    surface.remove();
    if(!canvas.parentElement?.querySelector("[data-hollow-gpu]")) canvas.style.visibility="";
  };
  // A failed WebGPU attempt can permanently associate a GPU context with
  // its canvas. Use a disposable sibling so WebGL can still use the original.
  try {
    if(mode==="webgpu") {
      try {
        const {WebGPUEngine}=await import("@babylonjs/core/Engines/webgpuEngine");
        signal.throwIfAborted();
        if(!await WebGPUEngine.IsSupportedAsync) throw new Error("Adapter unavailable");
        signal.throwIfAborted();
        surface=canvas.cloneNode(false) as HTMLCanvasElement;
        surface.removeAttribute("id"); surface.dataset.hollowGpu=""; canvas.after(surface); canvas.style.visibility="hidden";
        engine=new WebGPUEngine(surface,{antialias:true,enableAllFeatures:false});
        await engine.initAsync();
        signal.throwIfAborted();
      } catch (e) {
        engine?.dispose();engine=undefined;
        removeGpuSurface();surface=canvas;
        if(signal.aborted) throw e;
        notice="WebGPU unavailable. Running on WebGL.";
      }
    }
    signal.throwIfAborted();
    engine ??= new Engine(surface,true,{antialias:true,preserveDrawingBuffer:false,stencil:true});
    const renderer=engine;
    renderer.setHardwareScalingLevel(Math.max(1, Math.min(3, (window.devicePixelRatio || 1)/1.4)));
    const scene=new Scene(renderer);
    const farm=createFarm(scene);
    const collected=restoreWisps(new Set(farm.wisps.map(wisp=>wisp.id)));
    for(const wisp of farm.wisps) if(collected.has(wisp.id)) wisp.root.setEnabled(false);
    let cleared=false;
    try {cleared=localStorage.getItem(FARMSTEAD_KEY)==="1";} catch { /* Storage may be disabled. */ }
    let trial=beginTrial(collected.size===farm.wisps.length,cleared);
    let trialDirty=false;
    farm.stage(trial,0,initial.x,initial.z);
    let nearby: NearbyAction | null = null;
    let dialogue: Dialogue | null = null;
    let dialogueExpiresAt = 0;
    let guidance: Guidance | null = null;
    const camera=new FreeCamera("third-person",Vector3.Zero(),scene);
    camera.minZ=0.08;camera.maxZ=170;camera.fov=0.91;
    scene.activeCamera=camera;
    let x=initial.x,z=initial.z,yaw=initial.yaw,pitch=initial.pitch,facing=yaw;
    let vx=0,vz=0,stride=0,phase=0,dirty=false,storageError=false;
    let lx=0,ly=0,stickPointer:number|null=null,lookPointer:number|null=null,actionPressed=false;
    let lookX=0,lookY=0,cx=0,cy=0;
    const keys=new Set<string>();
    type Direction=ReturnType<typeof dodgeDirection>;
    let pendingDodge:Direction|null=null, dodge:Direction|null=null, dodgeLeft=0, recovery=0, dodgeBlend=0;
    let camYaw=yaw,camPitch=pitch;
    const held=(...codes:string[])=>codes.some(key=>keys.has(key));
    const movement=()=>({
      mx:lx+Number(held("KeyD","ArrowRight"))-Number(held("KeyA","ArrowLeft")),
      mz:ly+Number(held("KeyW","ArrowUp"))-Number(held("KeyS","ArrowDown")),
    });
    const requestDodge=()=>{
      if(recovery>0 || (trial.phase!=="warning"&&trial.phase!=="opening")) return;
      const {mx,mz}=movement();
      pendingDodge=dodgeDirection(mx,mz,camYaw,facing);
    };
    const listeners=new AbortController();
    const opts={signal:listeners.signal};
    const keyset=new Set(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","KeyQ","KeyE","KeyF","ShiftLeft","ShiftRight","Space"]);
    const setStick=(sx:number,sy:number)=>{
      lx=sx;ly=sy;
      stick.style.setProperty("--stick-x",`${sx*36}px`);
      stick.style.setProperty("--stick-y",`${-sy*36}px`);
    };
    const reset=()=>{ keys.clear();stickPointer=null;lookPointer=null;actionPressed=false;pendingDodge=null;dodge=null;dodgeLeft=0;dodgeBlend=0;setStick(0,0);vx=0;vz=0; };
    const save=()=>{
      if(!dirty) return;
      try {localStorage.setItem(SAVE_KEY,JSON.stringify({x,z,yaw,pitch}));dirty=false;storageError=false;}
      catch {storageError=true;}
    };
    let progressDirty=false;
    const saveProgress=()=>{
      if(!progressDirty && !trialDirty) return;
      try {if(progressDirty){localStorage.setItem(WISP_SAVE_KEY,JSON.stringify([...collected]));progressDirty=false;}
        if(trialDirty){localStorage.setItem(FARMSTEAD_KEY,"1");trialDirty=false;}storageError=false;}
      catch {storageError=true;}
    };
    const guideFrom=(x:number,z:number,camYaw:number): Guidance|null=>{
         const nextEmber=farm.wisps
           .filter(wisp=>!collected.has(wisp.id))
           .reduce<typeof farm.wisps[number] | undefined>((closest,wisp)=>
             !closest || Math.hypot(wisp.x-x,wisp.z-z)<Math.hypot(closest.x-x,closest.z-z) ? wisp : closest,
           undefined);
         return nextEmber ? {
           name:nextEmber.name,
           distance:Math.hypot(nextEmber.x-x,nextEmber.z-z),
           angle:Math.atan2(nextEmber.x-x,nextEmber.z-z)-camYaw,
         } : needsHearth(trial.phase)?{name:"Family Hearth",distance:distance({x,z},LANTERN),angle:Math.atan2(LANTERN.x-x,LANTERN.z-z)-camYaw}:null;
    };
    const blur=()=>{reset();save();saveProgress();};
    cleanup=()=>{listeners.abort();save();saveProgress();reset();};
    window.addEventListener("keydown",e=>{
      if(!keyset.has(e.code)||e.altKey||e.metaKey||e.ctrlKey ||
         (e.target instanceof HTMLElement && e.target.closest("button,select,input,textarea,[contenteditable],summary"))) return;
      if(e.code==="Space"){e.preventDefault();if(!e.repeat) requestDodge();return;}
      if(e.code==="KeyF"){
        e.preventDefault();
        if(!e.repeat) actionPressed=true;
        return;
      }
      e.preventDefault();keys.add(e.code);
    },opts);
    window.addEventListener("keyup",e=>{keys.delete(e.code);},opts);
    window.addEventListener("blur",blur,opts);
    window.addEventListener("pagehide",blur,opts);
    document.addEventListener("visibilitychange",()=>{if(document.hidden) blur();},opts);
    document.addEventListener("focusin",e=>{if(e.target instanceof HTMLElement && e.target.closest("button,select,input,textarea,summary")) reset();},opts);
    interactButton.addEventListener("pointerdown",e=>e.preventDefault(),opts);
    interactButton.addEventListener("click",()=>{ if(nearby){actionPressed=true;surface.focus({preventScroll:true});} },opts);
    dodgeButton.addEventListener("pointerdown",e=>{
      if(e.button!==0) return;
      e.preventDefault();requestDodge();
    },opts);
    // Multi-touch need not synthesize a click; keyboard and AT activation still work.
    dodgeButton.addEventListener("click",e=>{if(e.detail===0) requestDodge();},opts);
    function updateStick(e:PointerEvent) {
      const dx=e.clientX-cx,dy=cy-e.clientY,d=Math.hypot(dx,dy);
      if(d<5) setStick(0,0);
      else {const scale=Math.min(1,(d-5)/31)/d;setStick(dx*scale,dy*scale);}
    }
    stick.addEventListener("pointerdown",e=>{
      if(stickPointer!==null||e.button!==0) return;
      e.preventDefault();stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);
      const rect=stick.getBoundingClientRect();cx=rect.left+rect.width/2;cy=rect.top+rect.height/2;
      surface.focus({preventScroll:true});updateStick(e);
    },opts);
    stick.addEventListener("pointermove",e=>{if(e.pointerId===stickPointer) updateStick(e);},opts);
    for(const event of ["pointerup","pointercancel","lostpointercapture"] as const) {
      stick.addEventListener(event,e=>{if(e.pointerId===stickPointer){stickPointer=null;setStick(0,0);}},opts);
      surface.addEventListener(event,e=>{if(e.pointerId===lookPointer)lookPointer=null;},opts);
    }
    surface.addEventListener("pointerdown",e=>{
      if(lookPointer!==null||e.button!==0) return;
      e.preventDefault();surface.focus({preventScroll:true});lookPointer=e.pointerId;
      surface.setPointerCapture(e.pointerId);lookX=e.clientX;lookY=e.clientY;
    },opts);
    surface.addEventListener("pointermove",e=>{
      if(lookPointer!==e.pointerId) return;
      yaw=(yaw+(e.clientX-lookX)*0.007)%TAU;pitch=clamp(pitch+(e.clientY-lookY)*0.006,0.10,0.88);
      lookX=e.clientX;lookY=e.clientY;dirty=true;
    },opts);
    const resize=()=>renderer.resize();
    const observer=new ResizeObserver(resize);observer.observe(surface);
    const oldCleanup=cleanup;
    cleanup=()=>{oldCleanup();observer.disconnect();};
    resize();
    surface.focus({preventScroll:true});
    const target=new Vector3(x,1.56,z), wanted=new Vector3(), combatAim=new Vector3();
    let framing=0;
    let statTime=0,frames=0,frameTime=0,saveTime=0,fps=0,ms=0,lastLocation="";
    const backend=renderer instanceof Engine ? "WebGL" : "WebGPU";
    const publishStats=()=>onStats({
      fps,ms,backend,notice,location:placeName(x,z),
      wisps:collected.size,totalWisps:farm.wisps.length,nearby,dialogue,guidance,trial,
    });
    publishStats();
    renderer.runRenderLoop(()=>{
      const raw=renderer.getDeltaTime()/1000,dt=Math.min(raw||0.016,0.05);
      if(document.hidden) return;
      const orbit=Number(held("KeyE"))-Number(held("KeyQ"));
      if(orbit){yaw=(yaw+orbit*1.85*dt)%TAU;dirty=true;}
      camYaw+=angle(yaw-camYaw)*(1-Math.exp(-18*dt));
      camPitch+=(pitch-camPitch)*(1-Math.exp(-18*dt));
      const {mx,mz}=movement();
      const mag=Math.max(1,Math.hypot(mx,mz)),speed=held("ShiftLeft","ShiftRight")?9.8:5.6;
      const dx=(mx*Math.cos(camYaw)+mz*Math.sin(camYaw))/mag;
      const dz=(-mx*Math.sin(camYaw)+mz*Math.cos(camYaw))/mag;
      const damp=1-Math.exp(-15*dt);
      recovery=Math.max(0,recovery-dt);
      if(pendingDodge && recovery===0){
        dodge=pendingDodge;dodgeLeft=DODGE_DURATION;recovery=DODGE_DURATION+DODGE_RECOVERY;
        facing=Math.atan2(dodge.x,dodge.z);vx=vz=0;
      }
      pendingDodge=null;
      const dash=dodge;
      let groundSpeed=0;
      if(dash){
        const step=Math.min(dt,dodgeLeft);
        const next=sweepDodge(x,z,dash.x,dash.z,step*DODGE_DISTANCE/DODGE_DURATION,
          (px,pz)=>Math.abs(px)>LIMIT||Math.abs(pz)>LIMIT||obstructed(px,pz));
        groundSpeed=Math.hypot(next.x-x,next.z-z)/dt;
        if(next.x!==x||next.z!==z) dirty=true;
        x=next.x;z=next.z;dodgeLeft-=step;
        if(next.blocked || dodgeLeft<=1e-8){dodge=null;dodgeLeft=0;}
      }else{
        vx+=(dx*speed-vx)*damp;vz+=(dz*speed-vz)*damp;
        const nx=clamp(x+vx*dt,-LIMIT,LIMIT), nz=clamp(z+vz*dt,-LIMIT,LIMIT);
        if(!obstructed(nx,z)) x=nx; else vx=0;
        if(!obstructed(x,nz)) z=nz; else vz=0;
        groundSpeed=Math.hypot(vx,vz);
        if(groundSpeed>0.025) dirty=true;
        if(Math.hypot(dx,dz)>0.04) facing+=angle(Math.atan2(dx,dz)-facing)*(1-Math.exp(-18*dt));
      }
      if(dodgeButton.disabled!==(recovery>0)) dodgeButton.disabled=recovery>0;
      farm.actor.position.set(x,0,z);farm.actor.rotation.y=facing;
      stride+=(Math.min(1,groundSpeed/5)-stride)*damp;phase+=groundSpeed*1.65*dt;
       const time=performance.now()/1000;
       dodgeBlend=advanceDodgePose(dodgeBlend,dt,dash!==null&&groundSpeed>.01);

       if(dialogue && time>=dialogueExpiresAt){
         dialogue=null;
         publishStats();
       }
       const candidates=[
         ...farm.wisps.filter(wisp=>!collected.has(wisp.id)).map(wisp=>({...wisp,kind:"wisp" as const,label:wisp.name})),
         ...farm.family.map(member=>({...member,kind:"family" as const,label:member.name})),
       ];
       const candidate=candidates
         .sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];
       const actionTarget=candidate && Math.hypot(candidate.x-x,candidate.z-z)<3.1 ? candidate : undefined;
       const player={x,z};
       const previousTrial=trial;
       const ritual=canLightHearth(trial.phase,player);
       const cast=trial.phase==="opening"&&distance(player,WARDEN)<CAST_RANGE;
       const inFight=trial.phase==="warning"||trial.phase==="opening"||trial.phase==="regroup";
       const press=actionPressed;
       trial=advanceTrial(trial,dt,player,press,collected.size===farm.wisps.length);
       if(acceptedEmberCue(previousTrial,trial)) farm.releaseEmber(x,z);
       const castCue=farm.drawEmber(dt);
       farm.pose(stride,phase,time,x,z,dodgeBlend,castCue.pose);
       farm.stage(trial,time,x,z);
       if(trial.phase!==previousTrial.phase){
         if(trial.phase==="cleared"){trialDirty=true;saveProgress();}
         if(trial.phase!=="gather") { notice=""; guidance=null; }
         if(trial.phase==="warning") dialogue=null;
         publishStats();
       }
       const nextNearby:NearbyAction|null=trial.phase==="opening" && distance(player,WARDEN)<CAST_RANGE
         ? {id:"warden-cast",kind:"cast",label:"Cast ember"}
         : canLightHearth(trial.phase,player)
         ? {id:trial.phase==="retry"?"hearth-retry":"hearth",kind:"hearth",label:trial.phase==="retry"?"Retry the Warden":"Light the hearth"}
         : !inFight && trial.phase!=="warning" && actionTarget ? {id:actionTarget.id,kind:actionTarget.kind,label:actionTarget.label} : null;
       if(nextNearby?.id!==nearby?.id || nextNearby?.kind!==nearby?.kind){
         nearby=nextNearby;
         interactButton.hidden=!nearby;
         const prompt=nearby ? `${nearby.kind==="wisp"?"Gather ":nearby.kind==="family"?"Talk to ":""}${nearby.label}` : "Interact";
         interactButton.textContent=prompt;
         interactButton.setAttribute("aria-label",prompt);
         publishStats();
       }
       if(actionPressed){
         actionPressed=false;
         if(ritual||cast||inFight){ /* The trial consumed this input. */ }
         else if(actionTarget?.kind==="wisp"){
           collected.add(actionTarget.id);
           actionTarget.root.setEnabled(false);
           progressDirty=true;
           const complete=collected.size===farm.wisps.length;
           if(complete) trial=advanceTrial(trial,0,player,false,true);
           guidance=guideFrom(x,z,camYaw);
           saveProgress(); // A confirmed pickup is a durable milestone, not a movement autosave.
           notice=storageError ? "Progress could not be saved in this browser."
             : complete ? "All three embers found. Return to the Family Hearth."
             : `${actionTarget.label} ember found · ${collected.size}/${farm.wisps.length}`;
           publishStats();
         } else if(actionTarget?.kind==="family"){
           const member=FAMILY_MEMBERS.find(person=>person.id===actionTarget.id);
           if(member){
             dialogue={
               speaker:member.name,
               text:trial.phase==="cleared" ? "The field is ours again. We face whatever comes next together."
                 : collected.size===farm.wisps.length ? "Bring the embers to the hearth. Stay close when it wakes." : member.line,
             };
             dialogueExpiresAt=time+4.5;
             publishStats();
           }
         }
       }
      target.x+=(x-target.x)*(1-Math.exp(-16*dt));target.z+=(z-target.z)*(1-Math.exp(-16*dt));
      const opponentNear=distance({x,z},WARDEN)<CAST_RANGE+1.2;
      const engage=opponentNear && (trial.phase==="opening"||trial.phase==="warning"||(trial.phase==="cleared"&&castCue.active));
      framing+=((engage?1:0)-framing)*(1-Math.exp(-15*dt));
      const standOff=6.3+framing*1.12;
      const back=Math.cos(camPitch)*standOff;
      wanted.set(target.x-Math.sin(camYaw)*back+Math.cos(camYaw)*0.58,
        target.y+Math.sin(camPitch)*standOff+.58*framing,
        target.z-Math.cos(camYaw)*back-Math.sin(camYaw)*0.58);
      camera.position.copyFrom(cameraClearance(target,wanted));
      const point=encounterAim(camera.position,target,WARDEN,framing);
      combatAim.set(point.x,target.y+.78*framing,point.z);
      camera.setTarget(combatAim);
      scene.render();
      statTime+=raw;frameTime+=raw;frames++;saveTime+=raw;
       if(saveTime>=1.25){save();saveProgress();saveTime=0;}
      const location=placeName(x,z);
      if(statTime>=0.5){
        ms=1000*frameTime/frames;fps=ms>0?1000/ms:0;
         guidance=guideFrom(x,z,camYaw);
         if(storageError) notice="Progress could not be saved in this browser.";
         publishStats();
        statTime=0;frames=0;frameTime=0;lastLocation=location;
      } else if(location!==lastLocation){
         lastLocation=location;
         if(storageError) notice="Progress could not be saved in this browser.";
         publishStats();
      }
    });
    const dispose=()=>{
      signal.removeEventListener("abort",dispose);
      cleanup();renderer.dispose();
      removeGpuSurface();
    };
    signal.addEventListener("abort",dispose,{once:true});
    return ()=>{if(!signal.aborted) dispose();};
  } catch(e) {
    cleanup();engine?.dispose();
    removeGpuSurface();
    throw e;
  }
}
