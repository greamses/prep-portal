import {enhanceSelect} from '/utils/components/pp-select.js'

// Keep the shared select in the top layer above transformed toolbars.
export function enhance(s){
 const root=enhanceSelect(s)
 if(!root)return
 const trigger=root.querySelector('button'),menu=root.querySelector('.pp-select-menu')
 const name=s.getAttribute('aria-label')||'Listen from'
 trigger.setAttribute('aria-haspopup','listbox')
 trigger.setAttribute('aria-expanded','false')
 menu.setAttribute('role','listbox')
 menu.setAttribute('aria-label',name)
 menu.setAttribute('popover','manual')
 function sync(){
   trigger.setAttribute('aria-label',name===trigger.textContent?name:name+' · '+trigger.textContent)
   if(trigger.disabled!==s.disabled)trigger.disabled=s.disabled
 }
 s.sync=()=>{if(trigger.textContent!==s.selectedOptions[0]?.textContent.trim())s.value=s.value;sync()}
 sync()
 new MutationObserver(sync).observe(trigger,{childList:true,subtree:true})
 new MutationObserver(sync).observe(s,{attributes:true,attributeFilter:['disabled']})
 const close=()=>root.classList.remove('open')
 let listeners
 function place(){
   const rect=trigger.getBoundingClientRect()
   const above=rect.top>innerHeight-rect.bottom
   const w=Math.min(innerWidth-16,Math.max(168,rect.width,menu.scrollWidth+12))
   Object.assign(menu.style,{
     width:w+'px',left:Math.max(8,Math.min(innerWidth-w-8,rect.right-w))+'px',
     maxHeight:Math.min(260,(above?rect.top:innerHeight-rect.bottom)-12)+'px',
     top:above?'auto':rect.bottom+5+'px',bottom:above?innerHeight-rect.top+5+'px':'auto'
   })
 }
 new MutationObserver(()=>{
   const open=root.classList.contains('open')&&root.isConnected
   trigger.setAttribute('aria-expanded',String(open))
   listeners?.abort()
   if(!open){menu.hidePopover();return}
   for(const item of menu.children){
     item.tabIndex=-1
     item.setAttribute('role','option')
     item.setAttribute('aria-selected',String(item.classList.contains('active')))
   }
   menu.showPopover()
   place()
   const selected=menu.querySelector('.active')||menu.firstElementChild
   selected?.focus({preventScroll:true})
   selected?.scrollIntoView({block:'nearest'})
   listeners=new AbortController()
   const options={signal:listeners.signal}
   window.addEventListener('resize',close,options)
   document.addEventListener('pointerdown',e=>{if(!root.contains(e.target))close()},{...options,capture:true})
   document.addEventListener('scroll',e=>{if(!menu.contains(e.target))close()},{...options,capture:true})
 }).observe(root,{attributes:true,attributeFilter:['class']})
 menu.addEventListener('click',()=>trigger.focus({preventScroll:true}))
 root.addEventListener('keydown',e=>{
   const open=root.classList.contains('open')
   if(!open){
     if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();trigger.click()}
     return
   }
   e.stopPropagation()
   if(e.key==='Tab'){close();trigger.focus();return}
   e.preventDefault()
   if(e.key==='Escape'){close();trigger.focus();return}
   if(e.key==='Enter'||e.key===' '){if(menu.contains(e.target))e.target.click();return}
   const items=[...menu.children],i=items.indexOf(document.activeElement),n=items.length
   const next={Home:0,End:n-1,ArrowDown:(i+1)%n,ArrowUp:(i+n-1)%n}[e.key]
   items[next]?.focus()
 })
}
document.querySelectorAll('select').forEach(enhance)
document.querySelector('#mixer').addEventListener('toggle',e=>{
 if(e.newState==='closed')e.target.querySelector('.pp-select')?.classList.remove('open')
})
