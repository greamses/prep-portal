// Keep the original form values and change events, including keyboard navigation.
let dismiss=()=>{}
export function enhance(s){
 if(s.dataset.enhanced)return
 s.dataset.enhanced='yes'
 const b=document.createElement('button')
 b.type='button';b.className='picker';b.setAttribute('aria-haspopup','listbox')
 const name=s.getAttribute('aria-label')||({mix:'Listen from',pace:'Teaching speed'})[s.id]
 s.after(b);s.classList.add('native')
 function sync(){
 b.textContent=s.selectedOptions[0]?.textContent||name
 b.setAttribute('aria-label',name===b.textContent?name:name+' · '+b.textContent);b.disabled=s.disabled
 b.setAttribute('aria-expanded','false')
 }
 s.addEventListener('change',sync);s.sync=sync;sync()
 b.onclick=e=>{
 e.preventDefault();dismiss()
 const menu=document.createElement('div');menu.className='choices';menu.setAttribute('role','listbox');menu.setAttribute('aria-label',name)
 const host=s.closest('#mixer')||document.body;host.append(menu)
 b.setAttribute('aria-expanded','true')
 const close=()=>{menu.remove();document.removeEventListener('pointerdown',outside,true);window.removeEventListener('resize',close);document.removeEventListener('scroll',scroll,true);sync();dismiss=()=>{}}
 function scroll(e){if(!menu.contains(e.target))close()}
 function outside(e){if(!menu.contains(e.target))close()}
 dismiss=close
 for(let opt of s.options){
 const item=document.createElement('button');item.type='button';item.textContent=opt.textContent
 item.setAttribute('role','option');item.setAttribute('aria-selected',String(opt.selected))
 item.onclick=()=>{s.selectedIndex=opt.index;close();b.focus({preventScroll:true});s.dispatchEvent(new Event('change',{bubbles:true}))}
 menu.append(item)
 }
 const r=b.getBoundingClientRect(),w=Math.min(innerWidth-20,Math.max(176,r.width,menu.scrollWidth+18))
 menu.style.width=w+'px';menu.style.left=Math.max(10,Math.min(innerWidth-w-10,r.right-w))+'px'
 const above=r.top>innerHeight-r.bottom
 menu.style.maxHeight=Math.max(80,Math.min(330,(above?r.top:innerHeight-r.bottom)-18))+'px'
 menu.style[above?'bottom':'top']=(above?innerHeight-r.top+7:r.bottom+7)+'px'
 menu.onkeydown=e=>{
 if(!['ArrowDown','ArrowUp','Escape','Tab','Home','End'].includes(e.key))return
 e.stopPropagation()
 if(e.key==='Escape'||e.key==='Tab'){close();b.focus();return}
 e.preventDefault()
 const n=menu.children.length,i=[...menu.children].indexOf(document.activeElement)
 menu.children[e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowDown'?1:n-1))%n].focus()
 }
 menu.children[Math.max(0,s.selectedIndex)]?.focus({preventScroll:true})
 menu.scrollTop=Math.max(0,s.selectedIndex*40-80)
 document.addEventListener('pointerdown',outside,true);window.addEventListener('resize',close);document.addEventListener('scroll',scroll,true)
 }
}
document.querySelectorAll('select').forEach(enhance)
document.querySelector('#mixer').addEventListener('toggle',()=>dismiss())
