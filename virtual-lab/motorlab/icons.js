// Match the 24-unit artwork and theme colours in PrepPortal's nav-icons.js.
const colour = token => token === 'white' ? '#fff' : 'var(--accent-'+token+')'
const disk = (c,r=10,x=12,y=12) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${colour(c)}"/>`
const path = (c,d) => `<path fill="${colour(c)}" d="${d}"/>`
const line = (c,d,w=2.6) => `<path fill="none" stroke="${colour(c)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`
const blue='secondary', gold='primary', red='danger', green='success', purple='purple', white='white'
const frame=line(blue,'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4',3)
const eye=path(blue,'M1 12Q12 -5 23 12Q12 29 1 12')+disk(white,5.5)+disk(purple,3.8)+disk(white,1,13,11)
const icons={
 cube:path(blue,'M2 7l10 5v11L2 17z')+path(purple,'M22 7l-10 5v11l10-6z')+path(gold,'M2 7l10-5 10 5-10 5z')+line(white,'M6 7l6-3',1.3),
 layers:[green,blue,gold].map((c,i)=>path(c,'M1 '+(17-5*i)+'l11-5 11 5-11 5z')).join('')+line(white,'M6 7l6-2.6',1.4),
 gear:disk(blue,8.5)+[0,45,90,135].map(a=>`<rect x="9.5" y="1" width="5" height="22" rx="1.5" transform="rotate(${a} 12 12)" fill="${colour(blue)}"/>`).join('')+disk(white,5)+disk(gold,3.4),
 cycle:line(blue,'M3 10a9 9 0 0 1 16-3M20 3v5h-5',3)+line(green,'M21 14a9 9 0 0 1-16 3M4 21v-5h5',3)+disk(gold,3),
 cam:path(blue,'M2 8Q2 6 4 6h3l2-3h6l2 3h3Q22 6 22 8v10q0 2-2 2H4q-2 0-2-2z')+disk(white,5,12,13)+disk(purple,3.4,12,13)+disk(gold,1.4,19,9),
 hand:line(gold,'M5 14l4 5q5 5 10-2l1-8M9 16V6m4 10V4m4 11V6',3.6)+path(gold,'M8 11h12l-2 8H9z')+line(blue,'M11 21h6',3),
 reset:line(blue,'M4 9a8.5 8.5 0 1 1 1 9M3 4v6h6',3)+disk(gold,3,12,13),
 full:frame+path(gold,'M8 8h8v8H8z'),fit:frame+disk(red,5)+disk(white,2),
 sound:path(blue,'M2 9h4l7-6v18l-7-6H2z')+line(gold,'M16 9q3 3 0 6M19 5q7 7 0 14'),
 back:disk(blue)+line(white,'M17 12H7m5-5-5 5 5 5'),
 fold:line(blue,'M6 9l6-6 6 6')+line(purple,'M6 15l6 6 6-6'),
 search:line(gold,'M15 15l6 6',4)+disk(blue,8,10,10)+disk(white,5,10,10)+line(blue,'M7 10q0-3 3-3',1.5),
 eye,off:eye+line(red,'M4 4l16 16',3),
 plus:disk(blue)+line(white,'M12 7v10M7 12h10'),minus:disk(purple)+line(white,'M7 12h10'),
 spin:disk(gold,6,12,10)+line(green,'M4 9C-4 19 26 21 21 10m-5 1 5-2 1 5'),
 info:disk(blue)+disk(white,1.6,12,7.5)+line(white,'M11 12h1v5'),
 right:line(blue,'M9 6l6 6-6 6',3.5),down:line(purple,'M6 9l6 6 6-6',3.5),
 play:disk(green)+path(white,'M9 6l9 6-9 6z'),pause:disk(blue)+line(white,'M9 8v8m6-8v8'),
 x:disk(red)+line(white,'M8 8l8 8m0-8-8 8')
}
export const icon = name => `<svg class="motor-icon" viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`
