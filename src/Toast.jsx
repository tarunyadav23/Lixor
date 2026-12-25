import ConfirmDialog from "./ConfirmDialog";
import React, {useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import Icon from './Icon';
export default function Toast({message,onDismiss,kind='success'}){
  const dismiss=useRef(onDismiss);
  useEffect(()=>{dismiss.current=onDismiss;},[onDismiss]);
  useEffect(()=>{if(!message||kind!=='success')return;const timer=setTimeout(()=>dismiss.current(),1500);return ()=>clearTimeout(timer);},[message,kind]);
  if(!message)return null;
  if(kind==='error'||kind==='warning')return <ConfirmDialog open title={kind==='error'?'Something went wrong':'Please note'} description={message} kind={kind} single yes="OK" onCancel={onDismiss} onConfirm={onDismiss}/>;
  if(kind!=='success')return createPortal(<div className={'lx-toast lx-toast-'+kind}><span role={kind==='error'?'alert':'status'}>{message}</span>{kind!=='progress'&&<button type="button" aria-label="Dismiss notification" onClick={onDismiss}><Icon name="close"/></button>}</div>,document.body);
  return createPortal(<div className="lx-success-overlay"><div className="lx-success-dialog" role="status" aria-live="polite"><span className="lx-success-mark"><Icon name="check"/></span><span>{message}</span></div></div>,document.body);
}
