/** Visual rig only. This must never alter motion, timers, collisions, or the warning ring. */
export function advanceDodgePose(blend: number, dt: number, driving: boolean) {
  const k = driving ? 30 : 19;
  const next = (driving ? 1 : 0) + (blend - (driving ? 1 : 0)) * Math.exp(-k * Math.max(0, dt));
  return !driving && next < .007 ? 0 : next;
}

export function dodgePose(blend: number, stride: number, phase: number) {
  const b = Math.max(0, Math.min(1, blend));
  const mix = (a: number, v: number) => a + (v-a)*b;
  const wave = Math.sin(phase) * stride;
  return {
    pitch: .33*b,
    drop: -.11*b,
    torsoBob: Math.sin(phase*2)*stride*.035*(1-b),
    scarfPitch: -.30*b,
    scarfRoll: -.25-.13*b,
    armPitch: [mix(-wave*.48, -.76), mix(wave*.48, .51)],
    armRoll: [mix(-.26,-.49), mix(.26,.57)],
    legPitch: [mix(wave*.61, .66), mix(-wave*.61, -.43)],
    legRoll: [-.07*b,.12*b],
  };
}
