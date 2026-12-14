// Integrate the exponential RPM response over the frame, including spin-down.
export function advance(start,target,seconds){
 const rate=target>start?4.1:3
 const change=(target-start)*-Math.expm1(-rate*seconds)
 return {rpm:start+change,degrees:6*(target*seconds-change/rate)}
}
