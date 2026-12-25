import React,{useEffect,useRef,useId} from 'react';
import Icon from './Icon';
export default function ConfirmDialog({open,title,description,onCancel,onConfirm,yes='Yes',no='No',kind='warning',single=false}){
 const ref=useRef(null),id=useId();
 useEffect(()=>{const d=ref.current;if(open&&!d.open)d.showModal();else if(!open&&d.open)d.close();},[open]);
 return <dialog ref={ref} className="lx-unified-dialog" aria-labelledby={id} onCancel={e=>{e.preventDefault();onCancel();}}>
 <span className={'lx-dialog-mark lx-dialog-'+kind}><Icon name={kind==='error'?'close':kind==='success'?'check':'warning'}/></span>
 <h2 id={id}>{title}</h2>{description&&<p>{description}</p>}
 <div className="lx-dialog-actions">{!single&&<button type="button" autoFocus onClick={onCancel}>{no}</button>}<button type="button" autoFocus={single} className="lx-dialog-primary" onClick={onConfirm}>{yes}</button></div>
 </dialog>;
}
