export const river = z => 158 + 52 * Math.sin(z / 87);
export const bank = (x, z) => Math.abs(x - river(z)) - 21 - 6 * Math.cos(z / 37);
const ramp = t => Math.min(1, Math.max(0, t));

export function elevation(x, z) {
  const d = bank(x, z);
  const edge = Math.max(Math.abs(x), Math.abs(z));
  const peaks = 0.5 + 0.2 * Math.cos(x / 51 + z / 37)
    + 0.19 * Math.cos(z / 66 - x / 31) + 0.09 * Math.sin(x / 13 + z / 24);
  const hills = ramp((Math.hypot(x, z) - 120) / 270) * (12 + peaks * 61);
  const mountains = ramp((edge - 420) / 205) * (19 + peaks * 70);
  return Math.max(-6, Math.min(0, d * 0.42)) + ramp(d / 90) * hills + mountains;
}

export const floor = (x, z) => Math.max(-1, elevation(x, z),
  Math.abs(x - river(z)) < 65 && Math.min(Math.abs(z - 146), Math.abs(z + 160)) < 6 ? 7 : -1);
