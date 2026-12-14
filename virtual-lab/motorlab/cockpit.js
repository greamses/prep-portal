// Independent SVG IDs keep each dashboard usable while the other is hidden.
function artwork(prefix,source){
 return '<svg aria-hidden="true" viewBox="0 0 100 100">'+source.replaceAll('id="','id="'+prefix).replaceAll('url(#','url(#'+prefix)+'</svg>'
}
const metal=`<defs>
<linearGradient id="alloy" x1="0" y1=".1" x2="1" y2=".8">
<stop stop-color="#030509"/><stop offset=".1" stop-color="#959697"/><stop offset=".18" stop-color="#fcffff"/><stop offset=".32" stop-color="#717981"/><stop offset=".47" stop-color="#e1e4e6"/><stop offset=".64" stop-color="#3f4348"/><stop offset=".8" stop-color="#fff"/><stop offset="1" stop-color="#727882"/></linearGradient>
<radialGradient id="rubber"><stop stop-color="#363b42"/><stop offset=".8" stop-color="#121316"/><stop offset=".95" stop-color="#303237"/><stop offset="1" stop-color="#09090a"/></radialGradient>
<linearGradient id="paint" x2=".8" y2=".4"><stop stop-color="#5e0201"/><stop offset=".11" stop-color="#fd4930"/><stop offset=".18" stop-color="#e70f09"/><stop offset=".66" stop-color="#c40708"/><stop offset=".91" stop-color="#8b0402"/><stop offset=".97" stop-color="#fc372d"/><stop offset="1" stop-color="#690400"/></linearGradient>
<radialGradient id="red" cx=".37" cy=".24" r=".78"><stop stop-color="#ff5944"/><stop offset=".52" stop-color="#ee1610"/><stop offset=".86" stop-color="#bb0303"/><stop offset="1" stop-color="#770100"/></radialGradient>
</defs>`
const ignition=metal+`
<circle cx="50" cy="47" r="45" fill="#060708" stroke="#41474c" stroke-width="1.2"/>
<circle cx="50" cy="46" r="41.5" fill="url(#alloy)"/>
<circle cx="50" cy="46" r="38" fill="url(#rubber)" stroke="#08090a" stroke-width="2"/>
<g class="keyface">
<g font-family="Arial" font-size="10" font-weight="bold" text-anchor="middle" fill="white"><text x="24" y="33">0</text><text x="74" y="31">II</text></g>
<path d="M30 33l3 2m34-1 3-3" stroke="white" stroke-width="2"/>
<circle cx="50" cy="46" r="20" fill="url(#alloy)" stroke="#050608" stroke-width="2"/>
<circle cx="50" cy="46" r="16" fill="none" stroke="#54585a"/>
<g class="keyturn">
<rect x="42" y="33" width="16" height="26" rx="3" fill="#121313"/>
<path d="M46 35h8v25h-8z" fill="url(#alloy)"/>
<path d="M50 30l-4 5h8z" fill="#ffeed5"/>
<path d="M32 52Q31 41 40 40H60Q69 41 68 52L64 81Q63 92 54 93H46Q37 92 36 81Z" fill="#280506" stroke="#0d0806" stroke-width="2"/>
<path d="M32 50Q32 41 40 40H60Q68 41 68 50L63 80Q62 88 54 89H46Q38 88 37 80Z" fill="url(#paint)"/>
<path d="M36 58L35 49Q35 43 42 43H57" fill="none" stroke="#ffb2a3" stroke-width="1.3"/>
<path d="M40 48H60L58 70Q50 75 42 70Z" fill="url(#rubber)" stroke="#6e0505"/>
<path d="M43 55H57M44 63H56" stroke="#08080c" stroke-width="1.3"/>
<path d="M46 79h8" stroke="#440100" stroke-width="5" stroke-linecap="round"/>
<ellipse cx="50" cy="87" rx="6.5" ry="9" stroke="url(#alloy)" stroke-width="2.7" fill="none"/>
</g></g>
<g class="starterface">
<circle cx="50" cy="46" r="34.5" fill="url(#red)" stroke="#660302" stroke-width="2"/>
<path d="M20 35Q33 4 66 18" stroke="#ffac94" stroke-width="1.4" fill="none"/>
<g fill="#fff" font-weight="bold" font-family="Arial" font-size="12" text-anchor="middle"><text x="50" y="44">ENGINE</text><text x="50" y="57">START</text></g>
</g>`
const pedal=metal+`
<defs><linearGradient id="brushed" x2=".97" y2=".12"><stop stop-color="#7d848d"/><stop offset=".15" stop-color="#eceff1"/><stop offset=".4" stop-color="#c7ccd1"/><stop offset=".7" stop-color="#a1abb4"/><stop offset=".88" stop-color="#dce2e5"/><stop offset="1" stop-color="#676c75"/></linearGradient>
<pattern id="brushing" patternUnits="userSpaceOnUse" width="5" height="4"><path stroke="#fff" stroke-opacity=".3" stroke-width=".5" d="M0 0h5M0 2.4h5"/><path stroke="#111" stroke-opacity=".19" stroke-width=".45" d="M0 1h5M0 3h5"/></pattern>
<g id="hole"><circle r="4.8" fill="url(#alloy)"/><circle r="3.85" fill="#050609"/><ellipse cy="1.3" rx="3.2" ry="2.15" fill="#252933"/><path d="M-3.6 3Q0 6 3.6 3" stroke="#fff" fill="none" stroke-width=".68"/></g>
</defs>
<rect x="41" y="0" width="16" height="88" rx="3" fill="url(#rubber)" stroke="#050609"/>
<path fill="#050608" stroke="#42464e" d="M28 87H75L80 97H23Z"/>
<rect x="27" y="87" width="48" height="8" rx="4" fill="url(#alloy)"/>
<g class="footplate"><path fill="#090b0e" stroke="#1d2227" stroke-width="4" d="M26 11L67 8 75 86 69 94H31Z"/>
<path id="pad" d="M27 12Q26 6 32 6L63 4Q70 4 70 10L73 82Q73 88 68 88L36 90Q31 90 31 85Z" fill="url(#brushed)" stroke="url(#alloy)" stroke-width="3"/>
<use href="#pad" fill="url(#brushing)" style="opacity:.14"/>
<path d="M29 10L66 6 70 86 33 88Z" fill="url(#brushing)" stroke="#e1e2e5" stroke-width=".8"/>
<g transform="rotate(-3 50 46)">${Array.from({length:18},(_,i)=>'<use href="#hole" x="'+(37+i%3*13)+'" y="'+(15+Math.floor(i/3)*12.7)+'"/>').join('')}</g>
</g>`
export function installControls(id,accelerator){
 const key=document.getElementById(id),gas=document.getElementById(accelerator)
 key.innerHTML=artwork(id,ignition)+'<span>Turn key</span>'
 gas.innerHTML=artwork(accelerator,pedal.replaceAll('href="#','href="#'+accelerator))+'<span>Accelerator</span>'
 gas.setAttribute('aria-label','Accelerator pedal')
 gas.title='Hold to rev or slide down for more throttle. Release to idle.'
 return {key,gas}
}
