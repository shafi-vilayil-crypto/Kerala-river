// The river, the rain and the insects are worked out from numbers, not recorded, and that is much arithmetic. It runs
// here, on another core, so that the flight never waits for it. See soundmaker.js.
import { murmur } from './watersound.js';
import { taps, hush, rumble } from './rainsound.js';
import { crickets, cicadas, machine } from './airsound.js';

const MAKE = { murmur, taps, hush, rumble, crickets, cicadas, machine };
onmessage = ({ data: { id, kind, o } }) => {
  let out; for (const v of MAKE[kind](o)) if (v) out = v;
  postMessage({ id, out }, [...new Set((Array.isArray(out) ? out : [out]).map((a) => a.buffer))]);
};
