export const DODGE_DURATION = .34;
export const DODGE_DISTANCE = 3.55;
export const DODGE_RECOVERY = .58;

export function dodgeDirection(mx:number,mz:number,cameraYaw:number,facing:number) {
  const length=Math.hypot(mx,mz);
  if(length<.12) return {x:Math.sin(facing),z:Math.cos(facing)};
  return {x:(mx*Math.cos(cameraYaw)+mz*Math.sin(cameraYaw))/length,
    z:(-mx*Math.sin(cameraYaw)+mz*Math.cos(cameraYaw))/length};
}

// Sweep in small increments so a frame hitch cannot jump a solid corner.
// Unlike walking, a dodge stops on contact instead of sliding sideways.
export function sweepDodge(x:number,z:number,dx:number,dz:number,distance:number,
    blocked:(x:number,z:number)=>boolean) {
  const steps=Math.max(1,Math.ceil(distance/.115));
  const sx=dx*distance/steps,sz=dz*distance/steps;
  for(let i=0;i<steps;i++){
    if(blocked(x+sx,z+sz)) return {x,z,blocked:true};
    x+=sx;z+=sz;
  }
  return {x,z,blocked:false};
}
