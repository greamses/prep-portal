import {icon} from '../motorlab/icons.js'
import {enhanceSelect} from '/utils/components/pp-select.js'
for(const [id,name] of Object.entries({home:'back',quiz:'play',guide:'info',menu:'layers',front:'cube',back:'spin',labels:'fold',less:'minus',more:'plus',reset:'reset'})){
 const el=document.getElementById(id)
 if(id==='less'||id==='more')el.replaceChildren()
 el.insertAdjacentHTML('afterbegin',icon(name))
}
const actions=document.getElementById('actions')
function update(){actions.querySelectorAll('select:not([data-atlas])').forEach(el=>{el.dataset.atlas='true';enhanceSelect(el)})}
new MutationObserver(update).observe(actions,{childList:true})
update()
