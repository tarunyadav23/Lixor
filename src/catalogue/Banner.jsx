import Icon from "../Icon";
import {useNavigate} from "react-router-dom";
import React, { useEffect, useRef, useState } from "react";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "../firebase";

const settings = () => doc(db, "settings", "homepage");
const limit = 5;

function useBannerIds() {
  const [ids, setIds] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => onSnapshot(settings(), snap => {
    const value = snap.data()?.productIds;
    setIds(Array.isArray(value) ? Array.from(new Set(value)).slice(0,limit) : []);
  }, () => setError(true)), []);
  return { ids, error };
}

export function BannerPicker({products}) {
  const {ids,error} = useBannerIds();
  const [draft, edit] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, say] = useState("");
  const drag=useRef(null);
  const [previewIndex,setPreviewIndex]=useState(0);
  const selected = (draft ?? ids ?? []).filter(id => products.some(p => p.id === id));
  const previewList=selected.length?selected.map(id=>products.find(p=>p.id===id)):products.slice(0,limit);
  const preview=previewList[previewIndex%Math.max(1,previewList.length)];
  function change(next) {edit(next);say("");setPreviewIndex(0);}
  function move(from,to){if(from===to||from<0||to<0||to>=selected.length)return;const next=[...selected];next.splice(to,0,next.splice(from,1)[0]);change(next);}
  async function save() {
    setBusy(true);
    try {
      await setDoc(settings(), {productIds:selected});
      edit(null);
      say("Banner saved.");
    } catch {say("Could not save. Please try again or contact your website administrator.");}
    finally {setBusy(false);}
  }
  return <section className="lx-picker">
    <h2>Homepage banner</h2>
    {error ? <p role="alert">Could not load the banner. Please refresh and try again.</p> :
      !ids ? <p>Loading banner…</p> : <>
      <p>{selected.length ? "Products rotate in the order below." : "Automatic mode uses the five newest designs."}</p>
      {preview&&<div className="da-banner-preview"><div className="da-banner-art"><img className="da-banner-blur" src={preview.image} alt=""/><img className="da-banner-photo" src={preview.image} alt={preview.name}/></div><strong>{preview.name}</strong><div className="da-row da-banner-controls"><button onClick={()=>setPreviewIndex(i=>(i+previewList.length-1)%previewList.length)}><Icon name="back"/> Previous</button><span>{previewIndex%previewList.length+1} / {previewList.length}</span><button onClick={()=>setPreviewIndex(i=>(i+1)%previewList.length)}>Next <Icon name="right"/></button></div><small>Preview before saving</small></div>}
      <fieldset disabled={busy}>
        {selected.map((id,i)=>{
          const item = products.find(p=>p.id===id);
          return <div className="lx-choice" key={id} draggable={!busy} onDragStart={e=>{drag.current=i;e.dataTransfer.setData("text/plain",id);}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy&&drag.current!==null)move(drag.current,i);drag.current=null;}} onDragEnd={()=>{drag.current=null;}}>
            <img src={item.image} alt=""/><strong>{i+1}. {item.name}</strong>
            <button className="da-banner-up" aria-label="Move up" title="Move up" disabled={i===0} onClick={()=>move(i,i-1)}><Icon name="up"/> <span>Move up</span></button><button className="da-banner-down" aria-label="Move down" title="Move down" disabled={i===selected.length-1} onClick={()=>move(i,i+1)}><Icon name="down"/> <span>Move down</span></button>
            <button className="da-banner-remove" aria-label="Remove" title="Remove" onClick={()=>change(selected.filter(v=>v!==id))}><span className="da-banner-remove-icon"><Icon name="trash"/></span><span className="da-banner-remove-text">Remove</span></button>
          </div>;
        })}
        <select aria-label="Add to homepage banner" value="" disabled={selected.length>=limit}
          onChange={e=>change([...selected,e.target.value])}>
          <option value="" disabled>Add a product ({selected.length}/5)</option>
          {products.filter(p=>!selected.includes(p.id)).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <button onClick={()=>change([])}>Use newest designs</button>
        <button className="lx-commit" onClick={save}>{busy?"Saving…":"Save banner"}</button>
      </fieldset>
      {message&&<div role="status">{message}</div>}
    </>}
  </section>;
}

export function Banner({products, viewing, open, remember}) {
  const navigate = useNavigate();
  const {ids} = useBannerIds();
  const picks = (ids || []).map(id=>products.find(p=>p.id===id)).filter(Boolean);
  const list = picks.length ? picks : products.slice(0,limit);
  const count = list.length;
  const [position, setPosition] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, pause] = useState(()=>Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches));
  const [hovered, setHovered] = useState(false);
  const touch = useRef(null);
  const lastSwipe = useRef(0);
  const index = count ? position % count : 0;
  const item = list[index];
  useEffect(()=>{
    if (paused || hovered || viewing || count<2) return;
    const timer = setInterval(()=>{if(!document.hidden){setDirection(1);setPosition(i=>(i+1)%count);}},3000);
    return ()=>clearInterval(timer);
  },[count,paused,hovered,viewing]);
  if (!item) return null;
  function move(step){
    if(count<2) return;
    setDirection(step);
    setPosition(i=>((i % count)+count+step)%count);
  }
  function preview(){
    if(Date.now()-lastSwipe.current>400) open({list:products,start:products.findIndex(p=>p.id===item.id)});
  }
  return <div className="lx-rotator">
    <section className="lx-feature" style={{"--lx-slide-from": direction > 0 ? "32px" : "-32px"}} aria-label="Featured designs"
      onPointerEnter={e=>{if(e.pointerType==="mouse")setHovered(true);}}
      onPointerLeave={()=>setHovered(false)}
      onKeyDown={e=>{
        if(viewing || count<2 || e.altKey || e.ctrlKey || e.metaKey) return;
        if(e.key==="ArrowLeft" || e.key==="ArrowRight"){
          e.preventDefault();move(e.key==="ArrowLeft"?-1:1);
        }
      }}
      onTouchStart={e=>{touch.current=e.touches.length===1?e.touches[0]:null;}}
      onTouchCancel={()=>{touch.current=null;}}
      onTouchEnd={e=>{
        if(!touch.current)return;
        const dx=e.changedTouches[0].clientX-touch.current.clientX;
        const dy=e.changedTouches[0].clientY-touch.current.clientY;
        touch.current=null;
        if(count>1 && Math.abs(dx)>Math.max(40,Math.abs(dy))){
          lastSwipe.current=Date.now();pause(true);setDirection(dx<0?1:-1);setPosition((index+count+(dx<0?1:-1))%count);
        }
      }}>
      <div className="lx-feature-copy">
        <span>{picks.length?"Featured design":"Latest designs"}</span>
        <h2 key={item.id}>{item.name}</h2>
        <button onClick={()=>{if(Date.now()-lastSwipe.current<=400)return;remember?.();navigate("/product/"+encodeURIComponent(item.id));}}>View design <Icon name="external"/></button>
      </div>
      <button className="lx-feature-art" aria-label={"Preview "+item.name} onClick={preview}>
        <img key={item.id} className="lx-wash" src={item.image} alt=""/>
        <span className="lx-poster-frame"><img key={item.id} className="lx-poster" src={item.image} alt={item.name}/></span>
      </button>
      {count>1 && <>
        <button type="button" className="lx-banner-arrow lx-banner-prev" aria-label="Previous banner" onClick={()=>move(-1)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>
        </button>
        <button type="button" className="lx-banner-arrow lx-banner-next" aria-label="Next banner" onClick={()=>move(1)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
        </button>
      </>}
    </section>
    {count>1 && <div className="lx-dots">
      {list.map((p,i)=><button key={p.id} aria-label={"Show "+p.name} aria-pressed={index===i}
        onClick={()=>{pause(true);setDirection(i>=index?1:-1);setPosition(i);}}/>)}
      <button className="lx-pause" aria-label={paused?"Play slideshow":"Pause slideshow"} title={paused?"Play":"Pause"} onClick={()=>pause(!paused)}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{paused?<path d="M8 5v14l12-7z"/>:<><rect x="7" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></>}</svg></button>
    </div>}
  </div>;
}
