import Customers from "./Customers";
import ConfirmDialog from "./ConfirmDialog";
import CatalogueTools from "./CatalogueTools";
import PageMetadata from "./PageMetadata";
import TermsAndConditions from "./TermsAndConditions";
import PrivacyPolicy, { privacyVisible } from "./PrivacyPolicy";
import Toast from "./Toast";
import Icon from "./Icon";
import SiteFooter from "./SiteFooter";
import CropEditor from "./CropEditor";
import "./admin.css";
import { ProductToolbar, matchesSizes } from "./SizeFilter";
import { SIZE_OPTIONS, normalizeSizes } from "./productSizes";
import { BannerPicker } from "./catalogue/Banner";
import React, { useState, useEffect, useRef } from "react";
import { BrowserRouter as Router, Routes, Route, Link, useLocation, useSearchParams } from "react-router-dom";
import { AccountPage, RequireAdmin } from "./account";
import Catalogue, { ProductPage } from "./catalogue";
import { useAuth } from "./context/AuthContext";
import { db } from "./firebase";
import {
  collection,
  setDoc,
  getDocs,
  deleteDoc,
  doc,
  updateDoc,
  query,
  orderBy,
  where,
} from "firebase/firestore";

// CONFIG
const BACKEND_URL = (process.env.REACT_APP_BACKEND_URL || "").trim().replace(/\/+$/, "");

// Firebase checks the session before mounting the admin dashboard.
export default function AppWrapper() {
  useEffect(()=>{
    const selector='.lx-size-filter, .lx-sort-menu';
    const close=(except)=>document.querySelectorAll(selector).forEach(d=>{if(d!==except)d.open=false;});
    const outside=e=>close(e.target.closest?.(selector));
    const escape=e=>{if(e.key==='Escape'){const d=document.querySelector(selector.split(', ').map(x=>x+'[open]').join(','));if(d){close();d.querySelector('summary')?.focus();}}};
    const toggle=e=>{if(e.target.matches?.(selector)&&e.target.open)close(e.target);};
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);document.addEventListener('toggle',toggle,true);
    return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);document.removeEventListener('toggle',toggle,true);};
  },[]);
  return (
    <Router>
      <div className="lx-site-shell">
      <PageMetadata />
      <AnimatedRoutes> 
        <Route path="/" element={<Store />} />
        <Route path="/product/:productId" element={<ProductPage />} />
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
        <Route path="/about" element={<InfoPage />} />
        <Route path="/terms-and-conditions" element={<TermsAndConditions />} />
        {privacyVisible && <Route path="/privacy-policy" element={<PrivacyPolicy />} />}<Route path="*" element={<InfoPage missing />} />
      </AnimatedRoutes>
      <SiteFooter />
      </div>
    </Router>
  );
}

function AnimatedRoutes({children}){const location=useLocation();return <div className="lx-route" key={location.pathname}><Routes location={location}>{children}</Routes></div>;}
function InfoPage({missing=false}){return <main className="lx-wrap lx-info-page"><Link className="lx-info-back" to="/">← Collection</Link><section className="lx-info-card"><h1>{missing?"Page not found":"About LIXOR"}</h1>{missing?<p>This page may have moved or is no longer available.</p>:<><p>LIXOR is a footwear brand marketed by Maa Vaishnavi Enterprises, based in Jalandhar, Punjab, with a presence across India.</p><p>Our online catalogue provides a convenient way to explore LIXOR footwear designs, view product details and discover available sizes.</p><p>Explore the LIXOR collection and find your fit.</p><p><strong>Marketed by</strong><br/>Maa Vaishnavi Enterprises<br/>152-A, Basti Guzan,<br/>Jalandhar City, Punjab – 144002, India.</p></>}</section></main>;}
async function fetchProducts(admin) {
  const q = admin ? query(collection(db, "products"), orderBy("createdAt", "desc")) : query(collection(db, "products"), where("published", "==", true));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id })).sort((a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0));
}

function useProducts(admin=false) {
  const [products, setProducts] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchProducts(admin)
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
  }, [admin]);

  return { products, setProducts, error, loading };
}

function Store() {
  const { products, loading, error } = useProducts();
  const { currentUser, loading: checking } = useAuth();
  return <Catalogue key={currentUser?.uid || "guest"} {...{ products, loading, error, currentUser, checking }} />;
}

// ================= ADMIN =================
function SizePicker({value, onChange, disabled}) {
  const sizes=normalizeSizes(value);
  return <fieldset className="da-sizes" disabled={disabled}>
    <legend>Available sizes</legend>
    <div className="da-size-grid">{normalizeSizes([...SIZE_OPTIONS,...sizes]).map(size=><button type="button" key={size} aria-pressed={sizes.includes(size)} onClick={()=>onChange(normalizeSizes(sizes.includes(size)?sizes.filter(s=>s!==size):[...sizes,size]))}>{size}</button>)}</div>
    <div className="da-row"><button type="button" onClick={()=>onChange([...SIZE_OPTIONS])}>Select all</button><button type="button" onClick={()=>onChange([])}>Clear all</button></div>
  </fieldset>;
}

function Extras({value,change,busy}){const photos=value.extraPhotos||[];return <div className="lx-extras"><label>Product badge<select disabled={busy} value={value.badge||""} onChange={e=>change({badge:e.target.value})}>{["","New Arrival","Best Seller","Coming Soon","Out of Stock"].map(b=><option key={b} value={b}>{b||"None"}</option>)}</select></label><label>Additional photographs (up to 5)<input type="file" accept="image/*" multiple disabled={busy||photos.length>=5} onChange={e=>{change({extraPhotos:[...photos,...Array.from(e.target.files).filter(f=>f.type.startsWith("image/"))].slice(0,5)});e.target.value="";}}/></label>{photos.map((photo,i)=><div className="lx-extra-row" key={i}><span>{typeof photo==="string"?`Existing photo ${i+1}`:photo.name}</span><button type="button" disabled={busy} onClick={()=>change({extraPhotos:photos.filter((_,j)=>j!==i)})}>Remove</button></div>)}</div>;}
async function extraUrls(photos,user){const urls=[];for(const photo of photos||[])urls.push(typeof photo==="string"?photo:await uploadImage(photo,user));return urls;}
function Photo({item, change, remove, busy}) {
  const [src,setSrc]=useState("");
  useEffect(()=>{const url=URL.createObjectURL(item.editing?(item.originalFile||item.file):item.file);setSrc(url);return()=>URL.revokeObjectURL(url);},[item.file,item.originalFile,item.editing]);
  return <article className="queueCard">
    {src && (item.editing?<CropEditor src={src} disabled={busy} onCancel={()=>change({editing:false})} onSave={file=>change({file,editing:false})}/>:<img src={src} alt={item.name}/>)}
    <div className="da-row"><button disabled={busy||item.editing} onClick={()=>change({editing:true})}>Crop photograph</button><button disabled={busy||item.editing} onClick={remove}>Remove photograph</button></div>
    <div className="da-upload-step"><h3><span>2</span> Enter product information</h3><label>Product name<input aria-label="Product name" placeholder="Enter product name" maxLength={180} value={item.name} disabled={busy} onChange={e=>change({name:e.target.value})}/></label>
    <label className="da-description-field">Product description (optional)<textarea placeholder="Tell customers about this product..." maxLength={5000} rows={3} value={item.description || ""} disabled={busy} onChange={e=>change({description:e.target.value})}/></label></div>
    <Extras value={item} change={change} busy={busy}/><div className="da-upload-step"><h3><span>3</span> Select available sizes</h3><SizePicker value={item.sizes} disabled={busy} onChange={sizes=>change({sizes})}/></div>
  </article>;
}

async function uploadImage(file,currentUser){
          if (!BACKEND_URL) throw new Error("Backend URL is missing. Check the frontend .env file and restart React.");
          if (!currentUser) throw new Error("Please sign in as an administrator.");
          const token = await currentUser.getIdToken(true);
          // Retry only signature requests, which do not create products or images.
          let signed;
          for(let attempt=0;attempt<3;attempt++){
            try{
              const response=await fetch(BACKEND_URL + "/api/upload-signature", {method:"POST",headers:{Authorization:"Bearer "+token}});
              signed=await response.json().catch(()=>({}));
              if(response.ok && signed.signature)break;
              const failure=new Error(signed.error || "Upload authorization failed ("+response.status+").");
              failure.retryable=response.status>=500 || response.status===429 || response.ok;
              throw failure;
            }catch(e){if(attempt===2 || (!e.retryable && !(e instanceof TypeError)))throw e;await new Promise(resolve=>setTimeout(resolve,1500*(attempt+1)));}
          }
          if (!signed.signature || !signed.timestamp || !signed.folder || !signed.apiKey || !signed.cloudName) {
            throw new Error("Backend returned an incomplete upload signature.");
          }
          const form = new FormData();
          form.append("file", file);
          form.append("timestamp", String(signed.timestamp));
          form.append("folder", signed.folder);
          form.append("signature", signed.signature);
          form.append("api_key", signed.apiKey);
          const res = await fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(signed.cloudName) + "/image/upload", { method: "POST", body: form });
          const data=await res.json();
          if(!res.ok||!data.secure_url)throw new Error(data.error?.message||"Image upload failed.");
          return data.secure_url;
}

function Admin(){
  const [sizes,setSizes]=useState([]);
  const {products,setProducts,loading,error}=useProducts(true);
  const {currentUser}=useAuth();
  const [tabParams,setTabParams]=useSearchParams();
  const tabNames=new Map([["products","Products"],["banner","Banner"],["customers","Customers"],["maintenance","Maintenance Tools"],["upload","Upload"]]);
  const tab=tabNames.get(tabParams.get("tab"))||"Products";
  function show(t,replace=false){
    const key=[...tabNames].find(([,name])=>name===t)?.[0];
    if(!key||tabParams.get("tab")===key)return;
    setTabParams(previous=>{const next=new URLSearchParams(previous);next.set("tab",key);return next;},{replace});
  }
  const [search,find]=useState("");
  const [sort,order]=useState("Newest");
  const draftKey="lx-drafts:"+currentUser.uid;
  const [items,queue]=useState([]);
  const [draftReady,setDraftReady]=useState(false);
  const [previewing,setPreviewing]=useState(false);
  useEffect(()=>{let active=true;draftStore(draftKey).then(v=>{if(active){queue(v||[]);setDraftReady(true);}}).catch(()=>{if(active)setDraftReady(true);});return()=>{active=false;};},[draftKey]);
  useEffect(()=>{if(draftReady)draftStore(draftKey,items).catch(()=>{tell("Draft could not be saved on this device.");});},[items,draftReady,draftKey]);
  function navigateTab(t){show(t);tell("");}
  useEffect(()=>{if(!items.length)return;const warn=e=>{e.preventDefault();e.returnValue="";};window.addEventListener("beforeunload",warn);return ()=>window.removeEventListener("beforeunload",warn);},[items.length]);
  const [selected,pick]=useState([]);
  const [visibility,setVisibility]=useState("all");
  const [view,setView]=useState(()=>{try{return localStorage.getItem("lx-admin-view")==="list"?"list":"grid";}catch{return "grid";}});
  function changeView(v){setView(v);try{localStorage.setItem("lx-admin-view",v);}catch{}}
  const [actionMenu,setActionMenu]=useState(null);
  useEffect(()=>{
    if(!actionMenu)return;
    const outside=e=>{if(!e.target.closest?.('.da-mobile-actions'))setActionMenu(null);};
    const escape=e=>{if(e.key==='Escape')setActionMenu(null);};
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',escape);
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[actionMenu]);
  const legacy=products.filter(p=>typeof p.published!=="boolean");
  async function initializeVisibility(){lock(true);try{for(const p of legacy){await updateDoc(doc(db,"products",p.id),{published:true});setProducts(old=>old.map(x=>x.id===p.id?{...x,published:true}:x));}setMessageKind("success");tell("Existing products marked published.");}catch(e){setMessageKind("error");tell(e.message);}finally{lock(false);}}
  async function changeVisibility(p){if(busy||legacy.length)return;lock(true);try{const published=p.published===false;await updateDoc(doc(db,"products",p.id),{published,updatedAt:new Date(),updatedBy:currentUser.uid});setProducts(old=>old.map(x=>x.id===p.id?{...x,published}:x));pick(old=>old.filter(id=>id!==p.id));}catch(e){setMessageKind("error");tell(e.message);}finally{lock(false);}}
  const [busy,lock]=useState(false);
  const [message,tell]=useState("");
  const [messageKind,setMessageKind]=useState("success");
  const publishing=useRef(false);
  const [draft,setDraft]=useState(null);
  const editDialog=useRef(null);
  useEffect(()=>{if(draft&&!editDialog.current.open)editDialog.current.showModal();},[draft]);
  const [discard,setDiscard]=useState(false);
  const original=products.find(p=>p.id===draft?.id);
  const dirty=!!draft && (!!draft.file || draft.editing || draft.badge!==(original?.badge||"") || (draft.extraPhotos||[]).some(x=>typeof x!=="string") || JSON.stringify(draft.extraPhotos||[])!==JSON.stringify(original?.extraPhotos||[]) || draft.name!==original?.name || draft.description!==(original?.description||"") || JSON.stringify(normalizeSizes(draft.sizes))!==JSON.stringify(normalizeSizes(original?.sizes)));
  function finishEdit(){setDiscard(false);editDialog.current.close();setDraft(null);}
  function closeEdit(){if(busy)return;if(discard){setDiscard(false);return;}if(dirty)setDiscard(true);else finishEdit();}

  const [deleteIds,setDeleteIds]=useState([]);

  const visible=products.filter(p=>(visibility==="all"||(visibility==="hidden"?p.published===false:p.published!==false)) && (p.name||"").toLowerCase().includes(search.toLowerCase().trim()) && matchesSizes(p,sizes));
  if(sort==="Oldest")visible.reverse();
  if(sort==="Name")visible.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
  function choose(files){
    const batch=Array.from(files).filter(f=>f.type.startsWith("image/")).map(file=>({
      id:crypto.randomUUID(),productId:doc(collection(db,"products")).id,file,originalFile:file,name:file.name.replace(/\.[^/.]+$/,"").slice(0,180)
    }));
    queue(old=>[...old,...batch]);tell("");
  }
  async function upload(){
    if(publishing.current)return;
    publishing.current=true;setMessageKind("progress");
    lock(true);
    let count=0;
    try {
      for(const item of items){
        tell("Uploading "+(count+1)+" of "+items.length+"…");
        let image=item.image;
        if(!image){
          image=await uploadImage(item.file,currentUser);
          queue(old=>old.map(x=>x.id===item.id?{...x,image}:x));
        }
        const extraPhotos=await extraUrls(item.extraPhotos,currentUser);
        queue(old=>old.map(x=>x.id===item.id?{...x,extraPhotos}:x));
        const product={published:true,extraPhotos,badge:item.badge||"",name:item.name.trim(),description:(item.description || "").trim(),sizes:normalizeSizes(item.sizes),image,createdAt:new Date(),updatedAt:new Date(),updatedBy:currentUser.uid};
        const ref=doc(db,"products",item.productId);
        await setDoc(ref,product);
        setProducts(old=>[{...product,id:ref.id},...old.filter(p=>p.id!==ref.id)]);
        queue(old=>old.filter(x=>x.id!==item.id));count++;
      }
      setMessageKind("success");tell("Published "+count+" of "+items.length+".");show("Products",true);
    }catch(e){setMessageKind("error");tell("Published "+count+" of "+items.length+". "+(e.message||"Upload failed")+". Retry the remaining photos.");}
    finally{publishing.current=false;lock(false);}
  }
  function toggleSelection(id){pick(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);}
  async function rename(){
    if(!draft||!draft.name.trim()||draft.editing)return;
    lock(true);setDraft(d=>({...d,error:""}));
    try{const {id}=draft;const patch={extraPhotos:await extraUrls(draft.extraPhotos,currentUser),badge:draft.badge||"",name:draft.name.trim(),description:draft.description.trim(),sizes:normalizeSizes(draft.sizes),updatedAt:new Date(),updatedBy:currentUser.uid};
      if(draft.file)patch.image=await uploadImage(draft.file,currentUser);
      await updateDoc(doc(db,"products",id),patch);
      setProducts(old=>old.map(p=>p.id===id?{...p,...patch}:p));editDialog.current.close();setDraft(null);setMessageKind("success");tell("Product details saved.");
    }catch(e){setDraft(d=>({...d,error:"Could not save product. Please try again."}));}finally{lock(false);}
  }
  async function remove(ids){
    lock(true);tell("");
    let count=0;
    try{
      for(const id of ids){
        await deleteDoc(doc(db,"products",id));
        setProducts(old=>old.filter(p=>p.id!==id));pick(old=>old.filter(v=>v!==id));count++;
      }
      setMessageKind("success");tell(count===1?"Product deleted.":`${count} products deleted.`);
    }catch(e){setMessageKind("error");tell("Removed "+count+". "+e.message);}finally{lock(false);}
  }
  return <div className="da">
    <dialog ref={editDialog} className="da-edit-dialog" aria-labelledby="edit-title" onCancel={e=>{e.preventDefault();closeEdit();}}>
      <ConfirmDialog open={discard} title="Discard unsaved changes?" description="Your changes to this product will be lost." no="Continue Editing" yes="Discard Changes" onCancel={()=>setDiscard(false)} onConfirm={finishEdit}/>

      {draft&&<div inert={discard||undefined} aria-hidden={discard||undefined}><EditFields draft={draft} change={patch=>setDraft(d=>({...d,...patch}))} busy={busy} close={closeEdit} save={rename}/></div>}
    </dialog>
    <ConfirmDialog open={deleteIds.length>0} title={deleteIds.length>1?`Do you want to delete these ${deleteIds.length} products?`:"Do you want to delete this product?"} onCancel={()=>setDeleteIds([])} onConfirm={()=>{const ids=[...deleteIds];setDeleteIds([]);remove(ids);}}/>
    <aside><div className="da-heading"><h1><span className="lx-brand-mark">LIXOR</span> <small>Dashboard</small></h1><Link className="da-profile-link da-mobile-profile" to="/account" aria-label="My account" title="My account"><span>{(currentUser.displayName||currentUser.email||"A").charAt(0).toUpperCase()}</span>{currentUser.photoURL&&<img src={currentUser.photoURL} alt="" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.style.display="none";}}/>}</Link></div>
      <Link className="da-view-collection" to="/"><span aria-hidden="true"><Icon name="back"/></span> View Collection</Link>
      <nav>{["Products","Banner","Maintenance Tools","Customers"].map(t=>
        <button key={t} className={t==="Customers"?"lx-customers-nav":undefined} disabled={busy} aria-pressed={tab===t||(tab==="Upload"&&t==="Products")} onClick={()=>navigateTab(t)}><Icon name={t==="Products"?"grid":t==="Banner"?"image":t==="Customers"?"user":"tools"}/> <span className="da-nav-full">{t}</span><span className="da-nav-short">{t==="Maintenance Tools"?"Maintenance":t}</span></button>)}</nav>

    </aside>
    <main>
      <div className={"da-row"+(tab==="Products"?" da-products-heading":"")}><h2>{tab==="Upload"?"Add a new product":tab}</h2>{tab==="Products"&&<div className="da-product-counts" aria-label="Catalogue product counts" aria-live="polite">{[["Total",products.length],["Published",products.filter(p=>p.published!==false).length],["Hidden",products.filter(p=>p.published===false).length]].map(([label,count])=><div key={label}><strong>{loading||error?"—":count}</strong><span>{label}</span></div>)}</div>}
        {tab==="Products" && <button className="primary" disabled={busy||!draftReady} onClick={()=>{tell("");show("Upload");}}><Icon name="plus"/> Add Photos</button>}
        {tab==="Products"&&<Link className="da-profile-link da-desktop-profile" to="/account" aria-label="My account" title="My account"><span>{(currentUser.displayName||currentUser.email||"A").charAt(0).toUpperCase()}</span>{currentUser.photoURL&&<img src={currentUser.photoURL} alt="" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.style.display="none";}}/>}</Link>}
      </div>
      {loading && <p>Loading…</p>}
      {error && <p role="alert">{error}</p>}
      <Toast message={message} kind={messageKind} onDismiss={()=>tell("")}/>
      <section hidden={tab!=="Products"}>
        <ProductToolbar search={search} onSearch={v=>{find(v);pick([]);}} sizes={sizes} onSizes={v=>{setSizes(v);pick([]);}} count={visible.length} sort={sort} onSort={order} byName visibility={visibility} onVisibility={v=>{setVisibility(v);pick([]);}} view={view} onView={changeView}/>
        {legacy.length>0&&<div className="da-bulk-row"><button disabled={busy} onClick={initializeVisibility}>Initialize visibility for {legacy.length} existing products</button></div>}

        {selected.length>=2 && <div className="da-bulk-row"><button className="danger" disabled={busy} onClick={()=>setDeleteIds([...selected])}>Delete selected ({selected.length})</button></div>}
        {!loading&&!error&&!visible.length&&<p>No matching products.</p>}
        <div className={"da-grid"+(view==="list"?" da-list-view":"")}>{visible.map(p=>{
          return <article key={p.id} className={selected.includes(p.id)?"da-selected":""}>
            <button type="button" className="da-image-select" aria-label={"Select "+p.name} aria-pressed={selected.includes(p.id)} disabled={busy} onClick={()=>toggleSelection(p.id)}><img src={p.image} loading="lazy" decoding="async" alt={p.name}/></button>
            <input type="checkbox" aria-label={"Select "+p.name} checked={selected.includes(p.id)} disabled={busy} onChange={()=>toggleSelection(p.id)}/>
            <><p className="da-product-name">{p.name}</p><p className="da-visibility-status">{p.published===false?"Hidden":"Published"}</p><p className="da-size-summary">Sizes: {normalizeSizes(p.sizes).join(", ")||"Not specified"}</p><p className="da-description-preview">{p.description || "No description yet"}</p><div className="da-row da-actions">
              <button aria-label={"Edit "+p.name} title="Edit" disabled={busy} onClick={()=>setDraft({id:p.id,image:p.image,badge:p.badge||"",extraPhotos:p.extraPhotos||[],name:p.name,description:p.description||"",sizes:normalizeSizes(p.sizes)})}><Icon name="edit"/><span className="da-action-label">Edit</span></button>
              <button aria-label={(p.published===false?"Publish ":"Hide ")+p.name} title={p.published===false?"Unhide":"Hide"} disabled={busy||legacy.length>0} onClick={()=>changeVisibility(p)}><Icon name={p.published===false?"eye":"eye-off"}/><span className="da-action-label">{p.published===false?"Unhide":"Hide"}</span></button>
              <button className="danger" aria-label={"Delete "+p.name} title="Delete" disabled={busy} onClick={()=>setDeleteIds([p.id])}><Icon name="trash"/><span className="da-action-label">Delete</span></button>
            </div>
            <div className="da-mobile-actions">
              <button type="button" className="da-more" aria-label={"Actions for "+p.name} aria-expanded={actionMenu===p.id} disabled={busy} onClick={()=>setActionMenu(old=>old===p.id?null:p.id)}><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg></button>
              {actionMenu===p.id&&<div className="da-mobile-action-pop" role="group" aria-label={"Actions for "+p.name}>
              <button aria-label={"Edit "+p.name} title="Edit" disabled={busy} onClick={()=>{setActionMenu(null);setDraft({id:p.id,image:p.image,badge:p.badge||"",extraPhotos:p.extraPhotos||[],name:p.name,description:p.description||"",sizes:normalizeSizes(p.sizes)});}}><Icon name="edit"/><span className="da-action-label">Edit</span></button>
              <button aria-label={(p.published===false?"Publish ":"Hide ")+p.name} title={p.published===false?"Unhide":"Hide"} disabled={busy||legacy.length>0} onClick={()=>{setActionMenu(null);changeVisibility(p);}}><Icon name={p.published===false?"eye":"eye-off"}/><span className="da-action-label">{p.published===false?"Unhide":"Hide"}</span></button>
              <button className="danger" aria-label={"Delete "+p.name} title="Delete" disabled={busy} onClick={()=>{setActionMenu(null);setDeleteIds([p.id]);}}><Icon name="trash"/><span className="da-action-label">Delete</span></button>
              </div>}
            </div></>
          </article>;
        })}</div>
      </section>
      <section className="da-upload-form" hidden={tab!=="Upload"}><button disabled={busy} onClick={()=>navigateTab("Products")}><Icon name="back"/> Back to products</button><h3><span>1</span> Add product photograph</h3>
        <label className="da-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)choose(e.dataTransfer.files);}}>
          <strong><Icon name="plus"/> Choose photograph</strong><small>Select one or more photos from your device, or drop them here</small>
          <input type="file" accept="image/*" multiple disabled={busy} onChange={e=>{choose(e.target.files);e.target.value="";}}/>
        </label>
        <div className="da-upload-queue">{items.map(item=><Photo key={item.id} item={item} busy={busy}
          change={patch=>queue(old=>old.map(x=>x.id===item.id?{...x,...patch,...(patch.file?{image:null}:{})}:x))}
          remove={()=>queue(old=>old.filter(x=>x.id!==item.id))}/>)}</div>
        {items.some(i=>i.editing)&&<p>Apply or cancel each crop before publishing.</p>}
        <button disabled={busy||!items.length} onClick={()=>setPreviewing(v=>!v)}>{previewing?"Close preview":"Preview before publishing"}</button>{previewing&&<div className="lx-draft-preview">{items.map(i=><DraftPreview key={i.id} item={i}/>)}</div>}<button className="primary" disabled={busy||loading||!!error||!items.length||items.some(i=>i.editing||!i.name.trim())} onClick={upload}>{busy?"Publishing…":items.length>1?`Publish Products (${items.length})`:"Publish Product"}</button><p className="da-publish-note">Publishing makes the product visible to customers.</p>
      </section>
      {tab==="Customers"&&<Customers user={currentUser} backend={BACKEND_URL}/>}
      {tab==="Maintenance Tools"&&<CatalogueTools user={currentUser} backend={BACKEND_URL}/>}
      <section hidden={tab!=="Banner"}>{!loading&&!error&&<BannerPicker products={products.filter(p=>p.published!==false)}/>}</section>


    </main>
  </div>;
}

function EditFields({draft,change,busy,close,save}){
 const [src,setSrc]=useState(draft.image);
 const picker=useRef(null);
 useEffect(()=>{if(!draft.file){setSrc(draft.image);return;}const url=URL.createObjectURL(draft.file);setSrc(url);return()=>URL.revokeObjectURL(url);},[draft.file,draft.image]);
 return <div className="da-edit-fields"><div className="da-edit-heading"><h2 id="edit-title">Edit Product</h2><button className="da-icon-control" disabled={busy} onClick={close} title="Close edit dialog" aria-label="Close edit dialog"><Icon name="close"/></button></div>
 {draft.editing?<CropEditor src={src} disabled={busy} onCancel={()=>change({editing:false})} onSave={file=>change({file,editing:false})}/>:<div className="da-edit-photo"><img src={src} alt={draft.name}/><div><strong>Product photograph</strong><input ref={picker} type="file" accept="image/*" hidden disabled={busy} onChange={e=>{const file=e.target.files[0];if(file)change({file});e.target.value="";}}/><div className="da-photo-controls"><button type="button" disabled={busy} onClick={()=>picker.current.click()}>Change Photo</button><button type="button" className="da-icon-control" disabled={busy} title="Crop photo" aria-label="Crop photo" onClick={()=>change({editing:true})}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/></svg></button></div></div></div>}
 <label>Product name<input autoFocus maxLength={180} value={draft.name} disabled={busy} onChange={e=>change({name:e.target.value})}/></label>
 <label>Product description (optional)<textarea rows={4} maxLength={5000} value={draft.description} disabled={busy} onChange={e=>change({description:e.target.value})}/></label>
 <Extras value={draft} change={change} busy={busy}/><SizePicker value={draft.sizes} disabled={busy} onChange={sizes=>change({sizes})}/>{draft.error&&<p role="alert">{draft.error}</p>}
 <div className="da-row"><button disabled={busy} onClick={close}>Cancel</button><button disabled={busy||draft.editing||!draft.name.trim()} onClick={save}>{busy?"Saving…":"Save Changes"}</button></div></div>;
}

function draftStore(key,value){return new Promise((resolve,reject)=>{const req=indexedDB.open("lixor-admin-drafts",1);req.onupgradeneeded=()=>req.result.createObjectStore("drafts");req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result;const tx=db.transaction("drafts",value===undefined?"readonly":"readwrite");const op=value===undefined?tx.objectStore("drafts").get(key):tx.objectStore("drafts").put(value,key);tx.oncomplete=()=>{db.close();resolve(op.result);};tx.onerror=()=>{db.close();reject(tx.error);};};});}
function DraftPreview({item}){const [url,setUrl]=useState("");useEffect(()=>{const u=URL.createObjectURL(item.file);setUrl(u);return()=>URL.revokeObjectURL(u);},[item.file]);return <article><img src={url} alt={item.name}/><h3>{item.name}</h3><p>{item.badge}</p><p>Sizes: {normalizeSizes(item.sizes).join(", ")}</p><p>{item.description}</p></article>;}

