import "./admin.css";
import { BannerPicker } from "./catalogue/Banner";
import React, { useState, useEffect, useRef } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, Link } from "react-router-dom";
import { AccountPage, RequireAdmin } from "./account";
import Catalogue from "./catalogue";
import { useAuth } from "./context/AuthContext";
import { db } from "./firebase";
import {
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  updateDoc,
  query,
  orderBy,
} from "firebase/firestore";

// CONFIG
const BACKEND_URL = (process.env.REACT_APP_BACKEND_URL || "").trim().replace(/\/+$/, "");

// Firebase checks the session before mounting the admin dashboard.
export default function AppWrapper() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Store />} />
        <Route path="/login" element={<AccountPage mode="login" />} />
        <Route path="/signup" element={<AccountPage mode="signup" />} />
        <Route path="/forgot-password" element={<AccountPage mode="reset" />} />
        <Route path="/account" element={<AccountPage />} />
        <Route
          path="/admin"
          element={
            <RequireAdmin>
              <Admin />
            </RequireAdmin>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

async function fetchProducts() {
  const q = query(collection(db, "products"), orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id }));
}

function useProducts() {
  const [products, setProducts] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchProducts()
      .then((list) => {
        if (active) setProducts(list);
      })
      .catch(() => {
        if (active) setError("Could not load the collection. Please try refreshing the page.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return { products, setProducts, error, loading };
}

function Store() {
  const { products, loading, error } = useProducts();
  const { currentUser, loading: checking } = useAuth();
  return <Catalogue key={currentUser?.uid || "guest"} {...{ products, loading, error, currentUser, checking }} />;
}

// ================= ADMIN =================
function Photo({item, change, remove, busy}) {
  const defaults = {Zoom: 1, Horizontal: 50, Vertical: 50};
  const [src, setSrc] = useState("");
  const [editing, edit] = useState(false);
  const [settings, adjust] = useState(defaults);
  const [resetView, setResetView] = useState(true);
  const [ready, loaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const image = useRef(null), canvas = useRef(null);
  useEffect(() => {
    loaded(false);
    const path = URL.createObjectURL(editing ? (item.originalFile || item.file) : item.file);
    setSrc(path);
    return () => URL.revokeObjectURL(path);
  }, [item.file, item.originalFile, editing]);
  useEffect(() => {
    if (!editing || resetView || !ready || !image.current || !canvas.current) return;
    const img = image.current, c = canvas.current;
    const w = Math.min(img.naturalWidth, img.naturalHeight * 2 / 3) / settings.Zoom;
    const h = w * 3 / 2;
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(c.width * 3 / 2));
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, Math.max(0, img.naturalWidth-w)*settings.Horizontal/100,
      Math.max(0, img.naturalHeight-h)*settings.Vertical/100, w,h,0,0,c.width,c.height);
  }, [editing, ready, settings, resetView]);
  function cancel() { edit(false); change({editing:false}); setError(""); }
  function save() {
    if (resetView) { change({file:item.originalFile || item.file, editing:false}); edit(false); return; }
    setSaving(true); setError("");
    canvas.current.toBlob(blob => {
      setSaving(false);
      if (!blob) { setError("Could not save crop. Try again."); return; }
      loaded(false);
      change({file:new File([blob], "crop.png", {type:"image/png"}), editing:false});
      edit(false);
    }, "image/png");
  }
  return <article className="queueCard">
    {src && <img style={editing && !resetView ? {display:"none"} : undefined} ref={image} src={src} onLoad={()=>loaded(true)} onError={()=>{loaded(false);setError("Could not open this image.");}} alt={item.name}/>}
    {editing && <div className="da-crop">
      <canvas ref={canvas} hidden={resetView} aria-label="Live crop preview"/>
      <p>Adjust the portrait crop. Increase zoom to move in either direction.</p>
      {Object.keys(settings).map(k=><label key={k}>{k} <output>{k==="Zoom"?settings[k].toFixed(2)+"×":settings[k]+"%"}</output>
        <input type="range" min={k==="Zoom"?1:0} max={k==="Zoom"?4:100} step={k==="Zoom"?0.05:1}
          disabled={busy||saving} value={settings[k]} onChange={e=>{setResetView(false);adjust(old=>({...old,[k]:Number(e.target.value)}));}}/>
      </label>)}
      <div className="da-row"><button className="primary" disabled={busy||saving||!ready} onClick={save}>{saving?"Saving…":"Save Crop"}</button><button disabled={saving} onClick={()=>{adjust(defaults);setResetView(true);}}>Reset</button></div>
    </div>}
    {error && <p role="alert">{error}</p>}
    <input aria-label="Product name" maxLength={180} value={item.name} disabled={busy||saving} onChange={e=>change({name:e.target.value})}/>
    <div className="da-row">
      <button disabled={!ready||busy||saving} onClick={()=>{if(editing)cancel();else{adjust(defaults);setResetView(true);edit(true);change({editing:true});}}}>{editing?"Cancel crop":"Crop"}</button>
      <button className="danger" disabled={busy||saving} onClick={remove}>Remove</button>
    </div>
  </article>;
}

function Admin(){
  const {products,setProducts,loading,error}=useProducts();
  const {currentUser,logoutUser}=useAuth();
  const [tab,show]=useState("Products");
  const [search,find]=useState("");
  const [sort,order]=useState("Newest");
  const [items,queue]=useState([]);
  const [selected,pick]=useState([]);
  const [busy,lock]=useState(false);
  const [message,tell]=useState("");
  const [drafts,write]=useState({});
  const next=useRef(0);
  const [deleteIds,setDeleteIds]=useState([]);
  const confirmDialog=useRef(null);
  useEffect(()=>{if(deleteIds.length && !confirmDialog.current.open)confirmDialog.current.showModal();},[deleteIds]);
  const visible=products.filter(p=>p.name.toLowerCase().includes(search.toLowerCase().trim()));
  if(sort==="Oldest")visible.reverse();
  if(sort==="Name")visible.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
  function choose(files){
    const batch=Array.from(files).filter(f=>f.type.startsWith("image/")).map(file=>({
      id:next.current++,file,originalFile:file,name:file.name.replace(/\.[^/.]+$/,"").slice(0,180)
    }));
    queue(old=>[...old,...batch]);tell("");
  }
  async function upload(){
    lock(true);
    let count=0;
    try {
      for(const item of items){
        tell("Uploading "+(count+1)+" of "+items.length+"…");
        let image=item.image;
        if(!image){
          if (!BACKEND_URL) throw new Error("Backend URL is missing. Check the frontend .env file and restart React.");
          if (!currentUser) throw new Error("Please sign in as an administrator.");
          const token = await currentUser.getIdToken();
          const signatureResponse = await fetch(BACKEND_URL + "/api/upload-signature", {
            method: "POST",
            headers: { Authorization: "Bearer " + token },
          });
          const signed = await signatureResponse.json().catch(() => ({}));
          if (!signatureResponse.ok) throw new Error(signed.error || "Could not authorize upload (" + signatureResponse.status + ").");
          if (!signed.signature || !signed.timestamp || !signed.folder || !signed.apiKey || !signed.cloudName) {
            throw new Error("Backend returned an incomplete upload signature.");
          }
          const form = new FormData();
          form.append("file", item.file);
          form.append("timestamp", String(signed.timestamp));
          form.append("folder", signed.folder);
          form.append("signature", signed.signature);
          form.append("api_key", signed.apiKey);
          const res = await fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(signed.cloudName) + "/image/upload", { method: "POST", body: form });
          const data=await res.json();
          if(!res.ok||!data.secure_url)throw new Error(data.error?.message||"Image upload failed.");
          image=data.secure_url;
          queue(old=>old.map(x=>x.id===item.id?{...x,image}:x));
        }
        const product={name:item.name.trim(),image,createdAt:new Date()};
        const ref=await addDoc(collection(db,"products"),product);
        setProducts(old=>[{...product,id:ref.id},...old]);
        queue(old=>old.filter(x=>x.id!==item.id));count++;
      }
      tell("Published "+count+" of "+items.length+".");
    }catch(e){tell("Saved "+count+" of "+items.length+". "+e.message);}
    finally{lock(false);}
  }
  function clearDraft(id){write(old=>{const next={...old};delete next[id];return next;});}
  function toggleSelection(id){pick(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);}
  async function rename(id){
    const name=drafts[id].trim();
    if(!name)return;
    lock(true);
    try{
      await updateDoc(doc(db,"products",id),{name});
      setProducts(old=>old.map(p=>p.id===id?{...p,name}:p));
      clearDraft(id);tell("Name saved.");
    }catch(e){tell(e.message);}finally{lock(false);}
  }
  async function remove(ids){
    lock(true);tell("");
    let count=0;
    try{
      for(const id of ids){
        await deleteDoc(doc(db,"products",id));
        setProducts(old=>old.filter(p=>p.id!==id));pick(old=>old.filter(v=>v!==id));count++;
      }

    }catch(e){tell("Removed "+count+". "+e.message);}finally{lock(false);}
  }
  return <div className="da">
    <dialog className="da-confirm" ref={confirmDialog} onClose={()=>setDeleteIds([])} aria-labelledby="da-confirm-title">
      <h2 id="da-confirm-title">{deleteIds.length>1?`Do you want to delete these ${deleteIds.length} products?`:"Do you want to delete this product?"}</h2>
      <div className="da-row"><button autoFocus onClick={()=>confirmDialog.current.close()}>No</button><button className="primary" onClick={()=>{const ids=[...deleteIds];confirmDialog.current.close();remove(ids);}}>Yes</button></div>
    </dialog>
    <aside><h1>LIXOR <small>Dashboard</small></h1>
      <Link className="da-view-collection" to="/"><span aria-hidden="true">←</span> View Collection</Link>
      <nav>{["Products","Upload","Banner","Account"].map(t=>
        <button key={t} disabled={busy} aria-pressed={tab===t} onClick={()=>{show(t);tell("");}}>{t}</button>)}</nav>

    </aside>
    <main>
      <div className="da-row"><h2>{tab}</h2>
        {tab==="Products" && <button className="primary" disabled={busy} onClick={()=>show("Upload")}>+ Add photos</button>}
      </div>
      {loading && <p>Loading…</p>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <section hidden={tab!=="Products"}>
        <div className="metrics"><div>Total Published Products<strong>{products.length}</strong></div></div>
        <div className="da-row tools">
          <input type="search" placeholder="Search products" aria-label="Search products" value={search} onChange={e=>{find(e.target.value);pick([]);}}/>
          <select aria-label="Sort products" value={sort} onChange={e=>order(e.target.value)}>
            <option>Newest</option><option>Oldest</option><option value="Name">By name</option>
          </select>
          {!!selected.length && <button className="danger" disabled={busy} onClick={()=>setDeleteIds([...selected])}>Delete selected ({selected.length})</button>}
        </div>
        {!loading&&!visible.length&&<p>No matching products.</p>}
        <div className="da-grid">{visible.map(p=>{
          const editing=Object.prototype.hasOwnProperty.call(drafts,p.id);
          const value=drafts[p.id]??p.name;
          return <article key={p.id} className={selected.includes(p.id)?"da-selected":""}>
            <button type="button" className="da-image-select" aria-label={"Select "+p.name} aria-pressed={selected.includes(p.id)} disabled={busy} onClick={()=>toggleSelection(p.id)}><img src={p.image} loading="lazy" alt={p.name}/></button>
            <input type="checkbox" aria-label={"Select "+p.name} checked={selected.includes(p.id)} disabled={busy} onChange={()=>toggleSelection(p.id)}/>
            {editing ? <>
              <input aria-label={"Edit "+p.name} value={value} maxLength={180} disabled={busy} autoFocus onChange={e=>write(old=>({...old,[p.id]:e.target.value}))}/>
              <div className="da-row"><button disabled={busy||!value.trim()||value.trim()===p.name} onClick={()=>rename(p.id)}>Save</button><button disabled={busy} onClick={()=>clearDraft(p.id)}>Cancel</button></div>
            </> : <><p className="da-product-name">{p.name}</p><div className="da-row da-actions">
              <button aria-label={"Edit "+p.name} title="Edit" disabled={busy} onClick={()=>write(old=>({...old,[p.id]:p.name}))}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 20H4v-8L16 0l8 8-12 12z" transform="translate(2 2) scale(.8)"/><path d="m13 5 6 6"/></svg></button>
              <button className="danger" aria-label={"Delete "+p.name} title="Delete" disabled={busy} onClick={()=>setDeleteIds([p.id])}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg></button>
            </div></>}
          </article>;
        })}</div>
      </section>
      <section hidden={tab!=="Upload"}>
        <label className="da-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)choose(e.dataTransfer.files);}}>
          Choose photos or drop them here
          <input type="file" accept="image/*" multiple disabled={busy} onChange={e=>{choose(e.target.files);e.target.value="";}}/>
        </label>
        <div className="da-grid">{items.map(item=><Photo key={item.id} item={item} busy={busy}
          change={patch=>queue(old=>old.map(x=>x.id===item.id?{...x,...patch,...(patch.file?{image:null}:{})}:x))}
          remove={()=>queue(old=>old.filter(x=>x.id!==item.id))}/>)}</div>
        {items.some(i=>i.editing)&&<p>Apply or cancel each crop before publishing.</p>}
        <button className="primary" disabled={busy||loading||!!error||!items.length||items.some(i=>i.editing||!i.name.trim())} onClick={upload}>Publish photos ({items.length})</button>
      </section>
      <section hidden={tab!=="Banner"}>{!loading&&!error&&<BannerPicker products={products}/>}</section>
      {tab==="Account"&&<section><p>{currentUser.email}</p><div className="da-row"><Link to="/account">My account</Link>
        <button onClick={()=>logoutUser().catch(e=>tell(e.message))}>Sign out</button></div></section>}
      <footer className="da-footer">© 2026 LIXOR by MV Lite. All rights reserved.</footer>
    </main>
  </div>;
}
