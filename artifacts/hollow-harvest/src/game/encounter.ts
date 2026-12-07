// Pure encounter logic; the runtime owns rendering, storage and inputs.
export const FARMSTEAD_KEY = "hollow-harvest:farmstead-cleared:v1";
export const LANTERN = {x: 0, z: 2.1};
export const WARDEN = {x: 0, z: 7.8};
export const BURST_RADIUS = 2.55;
export const HEARTH_RANGE = 2.55;
export const CAST_RANGE = 8.5;
type Point = {x: number; z: number};
type Phase = "gather" | "return" | "warning" | "opening" | "regroup" | "retry" | "cleared";
export type Trial = {phase:Phase; left:number; strikes:number; guard:number; target:Point|null};
export const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.z-b.z);
export function beginTrial(embersComplete:boolean, cleared:boolean):Trial {
  return {phase:cleared && embersComplete?"cleared":embersComplete?"return":"gather",left:0,strikes:0,guard:3,target:null};
}
export function needsHearth(phase:Phase) {
  return phase==="return" || phase==="retry";
}
export function canLightHearth(phase:Phase,player:Point) {
  return needsHearth(phase) && distance(player,LANTERN)<HEARTH_RANGE;
}
export function advanceTrial(s:Trial, dt:number, player:Point, action:boolean, embersComplete:boolean):Trial {
  if(s.phase==="gather") return embersComplete ? beginTrial(true,false):s;
  if(s.phase==="cleared") return s;
  if(needsHearth(s.phase)) {
    return embersComplete && action && canLightHearth(s.phase,player)
      ? {...beginTrial(true,false),phase:"warning",left:2.1,target:{...player}} : s;
  }
  const left=Math.max(0,s.left-dt);
  if(s.phase==="warning" && left===0) {
    const guard=s.guard-Number(s.target!==null && distance(player,s.target)<BURST_RADIUS);
    return guard===0
      ? {...s,phase:"regroup",left:1.2,guard,target:null}
      : {...s,phase:"opening",left:2.8,guard,target:null};
  }
  if(s.phase==="opening" && left>0 && action && distance(player,WARDEN)<CAST_RANGE) {
    const strikes=s.strikes+1;
    return {...s,phase:strikes===3?"cleared":"warning",strikes,left:2.1,target:strikes===3?null:{...player}};
  }
  if(s.phase==="opening" && left===0) return {...s,phase:"warning",left:2.1,target:{...player}};
  if(s.phase==="regroup" && left===0) return {...s,phase:"retry",left:0};
  return {...s,left};
}
