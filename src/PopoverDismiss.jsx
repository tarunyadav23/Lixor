import {useEffect} from 'react';
const selector='details.da-theme, details.lx-size-filter, details.lx-sort-menu';
export default function PopoverDismiss(){
 useEffect(()=>{
  const close=(except)=>document.querySelectorAll(selector).forEach(el=>{if(el!==except)el.open=false;});
  const outside=e=>{const inside=e.target instanceof Element?e.target.closest(selector):null;close(inside);};
  const escape=e=>{if(e.key==='Escape'){const open=document.querySelector('details.da-theme[open], details.lx-size-filter[open], details.lx-sort-menu[open]');if(open){close();open.querySelector('summary')?.focus();}}};
  const toggle=e=>{if(e.target instanceof Element&&e.target.matches(selector)&&e.target.open)close(e.target);};
  document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape);document.addEventListener('toggle',toggle,true);
  return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape);document.removeEventListener('toggle',toggle,true);};
 },[]);return null;
}
