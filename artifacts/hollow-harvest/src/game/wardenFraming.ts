type P = {x:number;z:number};
export function encounterAim(eye:P, player:P, warden:P, strength:number) {
  if(strength<=0) return {x:player.x,z:player.z};
  const yaw=Math.atan2(player.x-eye.x,player.z-eye.z);
  const hostile=Math.atan2(warden.x-eye.x,warden.z-eye.z);
  const gap=Math.atan2(Math.sin(hostile-yaw),Math.cos(hostile-yaw));
  const heading=yaw+Math.max(-.48,Math.min(.48,gap*.50))*Math.min(1,strength);
  const d=Math.hypot(player.x-eye.x,player.z-eye.z);
  return {x:eye.x+Math.sin(heading)*d,z:eye.z+Math.cos(heading)*d};
}
