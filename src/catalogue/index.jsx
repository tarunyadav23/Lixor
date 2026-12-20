import { Banner } from "./Banner";
import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import "./catalogue.css";

function Viewer({ list, start }) {
  const [index, select] = useState(start);
  const [direction, setDirection] = useState("");
  const touch = useRef(null);
  const item = list[index];
  function move(step) {
    setDirection(step > 0 ? "right" : "left");
    select(i => Math.max(0, Math.min(list.length - 1, i + step)));
  }
  return <>
    <div className="lx-stage"
      onTouchStart={e => {touch.current = e.touches.length === 1 ? e.touches[0] : null;}}
      onTouchCancel={() => {touch.current = null;}}
      onTouchEnd={e => {
        if (!touch.current) return;
        const dx = e.changedTouches[0].clientX - touch.current.clientX;
        const dy = e.changedTouches[0].clientY - touch.current.clientY;
        touch.current = null;
        if (Math.abs(dx) > Math.max(45, Math.abs(dy))) move(dx < 0 ? 1 : -1);
      }}>
      <img key={item.id} className={direction} src={item.image} alt={item.name}/>
    </div>
    <button className="lx-prev" aria-label="Previous photo" disabled={!index} onClick={()=>move(-1)}>‹</button>
    <button className="lx-next" aria-label="Next photo" disabled={index===list.length-1} onClick={()=>move(1)}>›</button>
    <p aria-live="polite">{item.name} · {index+1} / {list.length}</p>
  </>;
}

export default function Catalogue({ products, loading, error, currentUser, checking }) {
  const uid = currentUser?.uid;
  const navigate = useNavigate();
  const [saved, setSaved] = useState(new Set());
  const [ready, setReady] = useState(false);
  const [onlySaved, filter] = useState(false);
  const [search, setSearch] = useState("");
  const [notice, notify] = useState("");
  const [pending, wait] = useState("");
  const [viewer, view] = useState(null);
  const dialog = useRef(null);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(collection(db, "users", uid, "wishlist"),
      snapshot => { setSaved(new Set(snapshot.docs.map(d=>d.id))); setReady(true); },
      () => notify("Could not load favourites. Please refresh or check wishlist permissions."));
  }, [uid]);

  useEffect(() => {
    if (!viewer) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current.showModal();
    return () => {document.body.style.overflow = previous;};
  }, [viewer]);

  async function toggle(id) {
    if (!uid) {navigate("/login"); return;}
    if (!ready || pending) return;
    wait(id);
    notify("");
    try {
      const ref = doc(db, "users", uid, "wishlist", id);
      if (saved.has(id)) await deleteDoc(ref);
      else await setDoc(ref, { savedAt: serverTimestamp() });
    } catch {
      notify("Could not update favourites. Please try again.");
    } finally { wait(""); }
  }

  const visible = products.filter(p=>(!onlySaved || saved.has(p.id)) && (p.name || "").toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="lx-shop">
    <header><div className="lx-wrap lx-head">
      <Link className="lx-logo" to="/" onClick={()=>{filter(false);setSearch("");window.scrollTo(0,0);}}><span className="lx-wordmark">LIXOR</span><span className="lx-brandline">by MV Lite</span></Link>
      <nav aria-label="Account">
        {uid && <button disabled={!ready} aria-pressed={onlySaved} title={onlySaved ? "Show all designs" : "Show favourites"} onClick={()=>{filter(v=>!v);window.scrollTo(0,0);}}>
          <span className="lx-nav-title">{onlySaved ? "All designs" : "Favourites"}</span><span className="lx-heart-mark" aria-hidden="true"/>
        </button>}
        {!checking && <Link to={uid ? "/account" : "/login"} title={uid ? "My account" : "Sign in"}>
          <span className="lx-nav-title">{uid ? "My account" : "Sign in"}</span><span className="lx-user-mark" aria-hidden="true"/>
        </Link>}
      </nav>
    </div></header>
    <main className="lx-wrap">
      {!onlySaved && products.length > 0 && (
        <Banner products={products} viewing={Boolean(viewer)} open={view} />
      )}
      <h1 id="lx-collection">{onlySaved ? "Favourites" : "The collection"}<span>.</span></h1>
      <div className="lx-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><input type="search" aria-label="Search products" placeholder="Search products..." value={search} onChange={e=>setSearch(e.target.value)}/>{search && <button aria-label="Clear search" onClick={()=>setSearch("")}>×</button>}</div>
      {notice && <p role="alert">{notice}</p>}
      {error ? <p role="alert">{error}</p> : loading ? <p role="status">Loading collection…</p> :
        !visible.length ? <p>{search.trim() ? "No products found." : onlySaved ? "Select the heart beside a design to save it here." : "New designs coming soon."}</p> :
        <div className="lx-tiles">
          {visible.map((p,i)=><article key={p.id}>
            <button className="lx-open" aria-label={"Preview "+p.name} onClick={()=>view({list:visible,start:i})}>
              <img alt={p.name} src={p.image} loading={i<4?"eager":"lazy"}/>
            </button>
            <div className="lx-label">
              <h2>{p.name}</h2>
              <button className="lx-save" disabled={checking || !!pending || (!!uid && !ready)}
                aria-pressed={saved.has(p.id)} aria-label={(!uid?"Sign in to save ":saved.has(p.id)?"Unsave ":"Save ")+p.name}
                onClick={()=>toggle(p.id)}>{saved.has(p.id)?"♥":"♡"}</button>
            </div>
          </article>)}
        </div>}
    </main>
    <footer className="lx-bottom">
      <div className="lx-wrap">
        <div className="lx-foot-row">
          <strong>LIXOR <small>by MV Lite</small></strong>
          <div>
            <button onClick={()=>{
              filter(false);setSearch("");
              document.getElementById("lx-collection")?.scrollIntoView();
            }}>Collection</button>
            {!checking && <Link to={uid ? "/account" : "/login"}>{uid ? "My account" : "Sign in"}</Link>}
            <button onClick={()=>window.scrollTo(0,0)}>Back to top ↑</button>
          </div>
        </div>
        <p>© {new Date().getFullYear()} LIXOR by MV Lite. All rights reserved.</p>
      </div>
    </footer>
    <dialog ref={dialog} aria-label="Product preview" onClose={()=>view(null)}
      onClick={e=>{if(e.target===e.currentTarget) dialog.current.close();}}
      onKeyDown={e=>{
        if(e.key==="ArrowLeft")dialog.current.querySelector(".lx-prev")?.click();
        if(e.key==="ArrowRight")dialog.current.querySelector(".lx-next")?.click();
      }}>
      <button className="lx-close" aria-label="Close" onClick={()=>dialog.current.close()}>×</button>
      {viewer && <Viewer {...viewer}/>}
    </dialog>
  </div>;
}
