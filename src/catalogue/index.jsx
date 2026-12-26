import useImageNavigation, { arrowStep } from "./useImageNavigation";
import WhatsApp from "../WhatsApp";
import { setMetadata } from "../PageMetadata";
import Toast from "../Toast";
import Icon from "../Icon";
import { Banner } from "./Banner";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useParams, useNavigationType, useLocation } from "react-router-dom";
import { collection, deleteDoc, doc, getDoc, getDocs, query, where, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { useAuth } from "../context/AuthContext";
import { db } from "../firebase";
import "./catalogue.css";
import { ProductToolbar, matchesSizes } from "../SizeFilter";
import { normalizeSizes } from "../productSizes";

function guestSaved(){try{return new Set(JSON.parse(localStorage.getItem("lx-guest-favourites")||"[]"));}catch{return new Set();}}
function saveGuest(set){localStorage.setItem("lx-guest-favourites",JSON.stringify([...set]));}
async function mergeGuest(uid){const ids=guestSaved();for(const id of ids)await setDoc(doc(db,"users",uid,"wishlist",id),{savedAt:serverTimestamp()},{merge:true});if(ids.size)saveGuest(new Set());}
async function shareProduct(id,notify){
  const url="https://lixorhawai.com/product/"+encodeURIComponent(id);
  try{
    if(navigator.share && (!navigator.canShare || navigator.canShare({url})))await navigator.share({url});
    else if(navigator.clipboard){await navigator.clipboard.writeText(url);notify("Product link copied.");}
    else notify("Could not share product on this browser.");
  }catch(e){if(e.name!=="AbortError")notify("Could not share product. Please try again.");}
}
function ShareButton({product,notify}){return <button type="button" className="lx-card-share" aria-label={"Share "+product.name} title="Share product" onClick={()=>shareProduct(product.id,notify)}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-3M9 14l6 3"/></svg></button>;}

const browse=new Map();
function Badge({product}){return ["New Arrival","Best Seller","Coming Soon","Out of Stock"].includes(product.badge)?<span className={"lx-product-badge"+(product.badge==="Out of Stock"?" lx-out-of-stock":"")}>{product.badge}</span>:null;}
function SharePhoto({product,remember,loading, hint=false,notify}) {
  const [revealed,setRevealed]=useState(false);
  const root=useRef(null), timer=useRef(null), touch=useRef(false), wasRevealed=useRef(false);
  function hide(){clearTimeout(timer.current);setRevealed(false);}
  function reveal(){clearTimeout(timer.current);setRevealed(true);timer.current=setTimeout(()=>setRevealed(false),3500);}
  useEffect(()=>{const outside=e=>{if(!root.current?.contains(e.target)){clearTimeout(timer.current);setRevealed(false);}};document.addEventListener("pointerdown",outside);return()=>{document.removeEventListener("pointerdown",outside);clearTimeout(timer.current);};},[]);
  return <div ref={root} className={"lx-share-photo"+(revealed?" lx-share-revealed":"")}
    onPointerDownCapture={e=>{touch.current=e.pointerType==="touch";wasRevealed.current=revealed;if(touch.current)reveal();}}
    onPointerUpCapture={e=>{if(e.pointerType==="touch")reveal();}}
    onClickCapture={e=>{if(touch.current&&!wasRevealed.current&&e.detail!==0&&e.target.closest(".lx-open")){e.preventDefault();e.stopPropagation();reveal();}touch.current=false;}}
    onKeyDown={e=>{if(e.key==="Escape")hide();}}>
    <CardPhoto {...{product,remember,loading,hint}}/><Badge product={product}/><ShareButton product={product} notify={notify}/>
  </div>;
}
function CardPhoto({product,remember,loading="lazy",hint=false}) {
  const photos=[product.image,...(Array.isArray(product.extraPhotos)?product.extraPhotos:[])].filter(Boolean);
  const [index,setIndex]=useState(0);
  const start=useRef(null), suppress=useRef(false), wheelAt=useRef(0);
  const linkRef=useRef(null);
  const [tooltip,setTooltip]=useState(null);
  useEffect(()=>{
    if(!hint)return;
    const card=linkRef.current?.closest("article");
    if(!card)return;
    let showTimer,hideTimer,point=null,shown=false,inside=false;
    const clear=()=>{clearTimeout(showTimer);clearTimeout(hideTimer);setTooltip(null);};
    const enter=e=>{
      if(e.pointerType!=="mouse"||!window.matchMedia("(hover:hover) and (pointer:fine)").matches)return;
      inside=true;shown=false;point={x:e.clientX,y:e.clientY};
      showTimer=setTimeout(()=>{if(inside&&point&&!shown){shown=true;setTooltip(point);hideTimer=setTimeout(()=>setTooltip(null),3000);}},500);
    };
    const motion=e=>{
      if(!inside)return;
      if(e.buttons||e.target.closest("button")){clear();shown=true;return;}
      point={x:e.clientX,y:e.clientY};
      setTooltip(old=>old?point:old);
    };
    const leave=()=>{inside=false;clear();};
    const dismiss=()=>{clear();shown=true;};
    card.addEventListener("pointerenter",enter);card.addEventListener("pointermove",motion);
    card.addEventListener("pointerleave",leave);card.addEventListener("pointerdown",dismiss);
    window.addEventListener("scroll",dismiss,true);window.addEventListener("blur",leave);
    return()=>{clearTimeout(showTimer);clearTimeout(hideTimer);card.removeEventListener("pointerenter",enter);card.removeEventListener("pointermove",motion);card.removeEventListener("pointerleave",leave);card.removeEventListener("pointerdown",dismiss);window.removeEventListener("scroll",dismiss,true);window.removeEventListener("blur",leave);};
  },[hint]);
  const move=step=>setIndex(i=>Math.max(0,Math.min(photos.length-1,i+step)));
  return <Link ref={linkRef} className={"lx-open"+(photos.length>1?" lx-card-gallery":"")} aria-label={"View details for "+product.name} to={"/product/"+encodeURIComponent(product.id)}
    onPointerDown={e=>{suppress.current=false;if(photos.length>1&&e.isPrimary&&e.button===0){start.current={x:e.clientX,y:e.clientY,id:e.pointerId};e.currentTarget.setPointerCapture(e.pointerId);}}}
    onPointerUp={e=>{const a=start.current;start.current=null;if(!a||a.id!==e.pointerId)return;const dx=e.clientX-a.x,dy=e.clientY-a.y;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)){suppress.current=true;move(dx<0?1:-1);}}}
    onPointerCancel={()=>{start.current=null;}}
    onDragStart={e=>e.preventDefault()}
    onWheel={e=>{if(photos.length>1&&Math.abs(e.deltaX)>15&&Math.abs(e.deltaX)>Math.abs(e.deltaY)&&Date.now()-wheelAt.current>350){wheelAt.current=Date.now();move(e.deltaX>0?1:-1);}}}
    onKeyDown={e=>{if(photos.length>1&&["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();move(e.key==="ArrowRight"?1:-1);}}}
    onClick={e=>{if(suppress.current&&e.detail!==0){e.preventDefault();suppress.current=false;return;}remember?.();}}>
    <img alt={product.name} src={photos[Math.min(index,photos.length-1)]} loading={loading} decoding="async" draggable={false}/>{tooltip&&createPortal(<span className="lx-card-tooltip" role="tooltip" style={{left:Math.max(8,Math.min(tooltip.x+14,window.innerWidth-260)),top:tooltip.y+36>window.innerHeight?Math.max(8,tooltip.y-36):tooltip.y+18}}>Click to view product description</span>,document.body)}
  </Link>;
}
function Viewer({ list, start }) {
  const [index, select] = useState(start);
  const [direction, setDirection] = useState("");
  const touch = useRef(null);
  const item = list[index];
  const stage = useRef(null);
  useEffect(()=>{
    const modal=stage.current?.closest("dialog");
    if(!modal)return;
    const handle=e=>{const step=arrowStep(e);if(!step||!modal.open||list.length<2)return;e.preventDefault();e.stopPropagation();move(step);};
    modal.addEventListener("keydown",handle);
    return ()=>modal.removeEventListener("keydown",handle);
  },[list.length]);
  function move(step) {
    setDirection(step > 0 ? "right" : "left");
    select(i => Math.max(0, Math.min(list.length - 1, i + step)));
  }
  return <>
    <div ref={stage} className="lx-stage"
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
    <p aria-live="polite">{item.name} · {index+1} / {list.length}</p>
  </>;
}

export default function Catalogue({ products, loading, error, currentUser, checking }) {
  const uid = currentUser?.uid;
  const [saved, setSaved] = useState(new Set());
  const [ready, setReady] = useState(false);
  const navType=useNavigationType();
  const location=useLocation();
  const initial=useRef((navType==="POP"||location.state?.restoreBrowse)?browse.get(uid||"guest"):null).current;
  const [onlySaved, filter] = useState(initial?.onlySaved||false);
  const [sizes,setSizes]=useState(initial?.sizes||[]);
  const [sort,setSort]=useState(initial?.sort||"Newest");
  const [search, setSearch] = useState(initial?.search||"");
  const [notice, notify] = useState("");
  const [pending, wait] = useState("");
  const [viewer, view] = useState(null);
  const dialog = useRef(null);
  const restored=useRef(false);
  useEffect(()=>{if(!loading&&(!onlySaved||ready)&&!restored.current){restored.current=true;if(initial)requestAnimationFrame(()=>window.scrollTo(0,initial.y));}},[loading,onlySaved,ready,initial]);
  function remember(){browse.set(uid||"guest",{onlySaved,sizes,sort,search,y:window.scrollY});}

  useEffect(() => {
    if (!uid) {setSaved(guestSaved());setReady(true);return;}
    mergeGuest(uid).catch(()=>notify("Guest favourites could not be merged."));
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
    if (!uid) {try{const next=guestSaved();if(next.has(id))next.delete(id);else next.add(id);saveGuest(next);setSaved(next);}catch{notify("Could not save favourites on this device.");}return;}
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

  useEffect(()=>{const reset=()=>{filter(false);setSearch("");setSizes([]);};window.addEventListener("lx:collection",reset);return ()=>window.removeEventListener("lx:collection",reset);},[]);
  const visible = products.filter(p=>(!onlySaved || saved.has(p.id)) && (p.name || "").toLowerCase().includes(search.trim().toLowerCase()) && matchesSizes(p,sizes));
  if(sort==="Oldest")visible.reverse();
  return <div className="lx-shop">
    <header><div className="lx-wrap lx-head">
      <Link className="lx-logo" to="/" onClick={()=>{filter(false);setSearch("");setSizes([]);window.scrollTo(0,0);}}><span className="lx-wordmark lx-brand-mark">LIXOR</span></Link>
      <div className="lx-header-tools"><nav aria-label="Account"><WhatsApp/>
        {<button disabled={!ready} aria-pressed={onlySaved} title={onlySaved ? "Show all designs" : "Show favourites"} onClick={()=>{filter(v=>!v);window.scrollTo(0,0);}}>
          <span className="lx-nav-title">{onlySaved ? "All designs" : "Favourites"}</span><Icon name="heart" filled={onlySaved}/>
        </button>}
        {!checking && <Link to={uid ? "/account" : "/login"} title={uid ? "My account" : "Sign in"}>
          <span className="lx-nav-title">{uid ? "My account" : "Sign in"}</span><Icon name="user"/>
        </Link>}
      </nav></div>
    </div></header>
    <main className="lx-wrap">
      {!onlySaved && products.length > 0 && (
        <Banner products={products} viewing={Boolean(viewer)} open={view} remember={remember} />
      )}
      <h1 id="lx-collection">{onlySaved ? "Favourites" : "Find Your Fit"}</h1>
      <ProductToolbar search={search} onSearch={setSearch} sizes={sizes} onSizes={setSizes} count={visible.length} sort={sort} onSort={setSort}/>
      <Toast message={notice} kind={notice==="Product link copied."?"success":"error"} onDismiss={()=>notify("")}/>
      {error ? <p role="alert">{error}</p> : loading ? <div role="status" aria-label="Loading collection" className="lx-tiles lx-skeletons">{Array.from({length:6},(_,i)=><div key={i} className="lx-skeleton"/>)}</div> :
        !visible.length ? <p className="lx-empty">{(search.trim()||sizes.length) ? "No products found." : onlySaved ? "Select the heart beside a design to save it here." : "New designs coming soon."}</p> :
        <div className="lx-tiles">
          {visible.map((p,i)=><article key={p.id}>
            <SharePhoto product={p} remember={remember} loading={i<4?"eager":"lazy"} hint notify={notify}/>
            <div className="lx-label">
              <h2><Link onClick={remember} to={"/product/"+encodeURIComponent(p.id)}>{p.name}</Link></h2>
              <button className="lx-save" disabled={checking || !!pending || (!!uid && !ready)}
                aria-pressed={saved.has(p.id)} aria-label={(saved.has(p.id)?"Unsave ":"Save ")+p.name}
                onClick={()=>toggle(p.id)}><Icon name="heart" filled={saved.has(p.id)}/></button>
            </div>
          </article>)}
        </div>}
    </main>
    <dialog ref={dialog} aria-label="Product preview" onClose={()=>view(null)}
      onClick={e=>{if(e.target===e.currentTarget) dialog.current.close();}}
      >
      <button className="lx-close" title="Close" aria-label="Close" onClick={()=>dialog.current.close()}><Icon name="close"/></button>
      {viewer && <Viewer {...viewer}/>}
    </dialog>
  </div>;
}

export function ProductPage() {
  const { productId } = useParams();
  const { currentUser, loading: checking } = useAuth();
  return <ProductDetails key={productId+":"+(currentUser?.uid||"guest")} {...{productId,currentUser,checking}} />;
}
function ProductDetails({productId,currentUser,checking}) {
  const uid=currentUser?.uid;
  const [product,setProduct]=useState(null);
  const [photo,setPhoto]=useState(0);
  const [opened,setOpened]=useState(false);
  const swipe=useRef(null);
  const swiped=useRef(false);
  const imageRegion=useRef(null);
  const photos=product?[product.image,...(Array.isArray(product.extraPhotos)?product.extraPhotos:[])].filter(Boolean):[];
  useImageNavigation(imageRegion, !opened && photos.length>1, step=>setPhoto(i=>Math.max(0,Math.min(photos.length-1,i+step))));
  // Base desktop column proportions on the primary image, not the selected slide.
  const primaryPhoto=photos[0];
  const [galleryShare,setGalleryShare]=useState(0.4);
  useEffect(()=>{
    if(!primaryPhoto)return;
    let active=true;
    const image=new Image();
    image.onload=()=>{
      if(active&&image.naturalWidth&&image.naturalHeight){
        const ratio=image.naturalWidth/image.naturalHeight;
        setGalleryShare(Math.max(0.28,Math.min(0.58,0.45*ratio)));
      }
    };
    image.src=primaryPhoto;
    return ()=>{active=false;image.onload=null;};
  },[primaryPhoto]);
  const [related,setRelated]=useState([]);
  useEffect(()=>{let active=true;getDocs(query(collection(db,"products"),where("published","==",true))).then(s=>{if(active)setRelated(s.docs.filter(d=>d.id!==productId).sort((a,b)=>(b.data().createdAt?.toMillis?.()||0)-(a.data().createdAt?.toMillis?.()||0)).slice(0,4).map(d=>({...d.data(),id:d.id})));}).catch(()=>{});return()=>{active=false;};},[productId]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [saved,setSaved]=useState(false);
  const [ready,setReady]=useState(false);
  const [pending,setPending]=useState(false);
  const [notice,setNotice]=useState("");
  const dialog=useRef(null);
  useEffect(()=>{
    let active=true;
    window.scrollTo(0,0);
    getDoc(doc(db,"products",productId)).then(s=>{if(active){if(s.exists()&&s.data().published===true)setProduct({...s.data(),id:s.id});else setError("This product is no longer available.");}}).catch(e=>{if(active)setError(e.code==="permission-denied"?"This product is no longer available.":"Could not load this product. Please try again.");}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[productId]);
  useEffect(()=>{
    if(!uid){setSaved(guestSaved().has(productId));setReady(true);return;}
    mergeGuest(uid).catch(()=>setNotice("Guest favourites could not be merged."));
    return onSnapshot(doc(db,"users",uid,"wishlist",productId),s=>{setSaved(s.exists());setReady(true);},()=>setNotice("Could not load favourite status."));
  },[uid,productId]);
  useEffect(()=>{if(product)setMetadata({title:product.name+" | LIXOR",description:product.description||"Explore this LIXOR footwear design.",path:"/product/"+encodeURIComponent(productId),image:product.image});else if(error)setMetadata({title:"Product unavailable | LIXOR",path:"/product/"+encodeURIComponent(productId),noindex:true});},[product,error,productId]);
  async function toggle(){
    if(!uid){try{const next=guestSaved();if(next.has(productId))next.delete(productId);else next.add(productId);saveGuest(next);setSaved(next.has(productId));}catch{setNotice("Could not save favourites on this device.");}return;}
    if(!ready||pending)return;
    setPending(true);setNotice("");
    try{const ref=doc(db,"users",uid,"wishlist",productId);if(saved)await deleteDoc(ref);else await setDoc(ref,{savedAt:serverTimestamp()});}catch{setNotice("Could not update favourites.");}finally{setPending(false);}
  }
  function share(){return shareProduct(product.id,setNotice);}
  const detailActions = <div className="lx-detail-actions"><button disabled={checking||pending||(!!uid&&!ready)} aria-pressed={saved} aria-label={saved?"Unsave product":"Save product"} title={saved?"Unsave product":"Save product"} onClick={toggle}><Icon name="heart" filled={saved}/></button><button aria-label="Share product" title="Share product" onClick={share}><Icon name="external"/></button></div>;
  return <div className="lx-shop lx-product-page">
    <header><div className="lx-wrap lx-detail-header"><Link to="/" state={{restoreBrowse:true}} aria-label="Back to collection"><Icon name="back"/></Link><Link to="/" className="lx-brand-mark">LIXOR</Link><Link to={uid?"/account":"/login"} aria-label={uid?"My account":"Sign in"} title={uid?"My account":"Sign in"}><span className="lx-detail-account-text">{uid?"My account":"Sign in"}</span><span className="lx-detail-account-icon"><Icon name="user"/></span></Link></div></header>
    <main className="lx-wrap">
      {loading?<p role="status">Loading product…</p>:error?<p role="alert">{error}</p>:product&&<div className="lx-detail-grid" style={{"--lx-gallery-share":`${galleryShare}fr`,"--lx-description-share":`${1-galleryShare}fr`}}>
        <div className="lx-gallery"><div className="lx-gallery-slot"><div className="lx-photo-frame"><button ref={imageRegion} className="lx-detail-image" onTouchStart={e=>{swiped.current=false;swipe.current=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;}} onTouchCancel={()=>{swipe.current=null;}} onTouchEnd={e=>{const a=swipe.current;swipe.current=null;if(!a)return;const dx=e.changedTouches[0].clientX-a.x,dy=e.changedTouches[0].clientY-a.y;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)){swiped.current=true;setPhoto(i=>Math.max(0,Math.min(photos.length-1,i+(dx<0?1:-1))));swipe.current=null;}}} onClick={()=>{if(swiped.current){swiped.current=false;return;}setOpened(true);dialog.current.showModal();}} aria-label="Open full size product photo"><img src={photos[photo]} alt={product.name}/><span className="lx-expand" aria-hidden="true"><Icon name="expand"/></span></button><div className="lx-mobile-photo-actions">{detailActions}</div></div></div>{photos.length>1&&<div className="lx-gallery-controls">{photos.map((url,i)=><button key={i} aria-label={`View photo ${i+1}`} aria-pressed={photo===i} onClick={()=>setPhoto(i)}><span aria-hidden="true"/></button>)}</div>}</div>
        <section className="lx-detail-copy"><div className="lx-detail-title-row"><h1>{product.name}</h1><div className="lx-detail-title-tools"><Badge product={product}/>
          {detailActions}</div></div>
          <Toast message={notice} kind={notice==="Product link copied."?"success":"error"} onDismiss={()=>setNotice("")}/>
          <h2>Available sizes</h2>
          {normalizeSizes(product.sizes).length ? <div className="lx-size-list">{normalizeSizes(product.sizes).map(size=><span key={size}>{size}</span>)}</div> : <p>Contact LIXOR for size availability.</p>}
          <h2>Product description</h2><p className="lx-detail-description">{product.description?.trim()||"Description coming soon."}</p>
          <WhatsApp product={product}/><p className="lx-detail-note">Product enquiries and orders are handled directly by LIXOR outside this website.</p>
        </section>
        <dialog ref={dialog} onClose={()=>setOpened(false)} aria-label="Product photo" onClick={e=>{if(e.target===e.currentTarget)dialog.current.close();}}><button className="lx-close" title="Close photo" aria-label="Close photo" onClick={()=>dialog.current.close()}><Icon name="close"/></button>{opened&&<Viewer list={photos.map((image,i)=>({...product,image,id:i}))} start={photo}/>}</dialog>
      </div>}
      {product&&related.length>0&&<section className="lx-related"><h2>Explore more designs</h2><div className="lx-tiles">{related.map(p=><article key={p.id}><SharePhoto product={p} notify={setNotice}/><div className="lx-label"><h2>{p.name}</h2></div></article>)}</div></section>}
    </main>
  </div>;
}
