import type { Trial } from "./encounter.ts";

const clamp = (x:number) => Number.isFinite(x)?Math.max(0,Math.min(1,x)):0;

// Shapes are mutually exclusive so the shift is visible without relying
// only on hue. Visual output cannot modify the encounter or hit geometry.
export function wardenSignal(phase:Trial["phase"],left:number) {
  const warning=phase==="warning";
  const opening=phase==="opening" && left>0;
  const signal=warning?clamp(1-left/2.1):0;
  return {body:warning||opening, ward:warning, aperture:opening,
    telegraph:signal, openingFraction:opening?clamp(left/2.8):0};
}
