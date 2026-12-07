import type { Trial } from "./encounter";

export const EMBER_CUE_DURATION=.82;

export function acceptedEmberCue(before:Trial,after:Trial):boolean {
 return before.phase==="opening" && (after.phase==="warning"||after.phase==="cleared") &&
   after.strikes===before.strikes+1;
}
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const ease=(x:number)=>{const q=clamp(x);return q*q*(3-2*q);};

/** Presentation only: charge, arc and arrival do not participate in encounter rules. */
export function emberCue(age:number) {
 const live=Number.isFinite(age)&&age>=0&&age<EMBER_CUE_DURATION;
 if(!live)return {orb:false,impact:false,progress:0,arc:0,burst:0,throwPose:0};
 const progress=clamp((age-.065)/.34);
 const burst=clamp((age-.405)/.415);
 const throwPose=ease(age/.08)*(1-ease((age-.16)/.28));
 return {orb:age<.405,impact:age>=.405,progress,arc:Math.sin(progress*Math.PI)*1.13,burst,throwPose};
}
