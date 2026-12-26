import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Icon from "./Icon";

export default function SiteHeader({onlySaved=false, onFavourites, onHome, ready=true, backTo}) {
  const {currentUser, loading}=useAuth();
  const navigate=useNavigate();
  return <header><div className="lx-wrap lx-head">
    {backTo && <Link className="lx-header-back" to={backTo} state={backTo==="/"?{restoreBrowse:true}:undefined} aria-label="Go back" title="Go back"><Icon name="back"/></Link>}
    <Link className="lx-logo" to="/" onClick={onHome}><span className="lx-wordmark lx-brand-mark">LIXOR</span></Link>
    <nav aria-label="Account">
      <button disabled={!ready} aria-pressed={onlySaved} title={onlySaved?"Show all designs":"Show favourites"} onClick={onFavourites||(()=>{navigate("/",{state:{showFavourites:true}});window.scrollTo(0,0);})}>
        <span className="lx-nav-title">{onlySaved?"All designs":"Favourites"}</span><Icon name="heart" filled={onlySaved}/>
      </button>
      {!loading && <Link to={currentUser?"/account":"/login"} title={currentUser?"My account":"Sign in"}><span className="lx-nav-title">{currentUser?"My account":"Sign in"}</span><Icon name="user"/></Link>}
    </nav>
  </div></header>;
}
