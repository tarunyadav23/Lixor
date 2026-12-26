import { privacyVisible } from "./PrivacyPolicy";
import Icon from "./Icon";
import React, {useEffect,useState} from "react";
import {Link, useLocation, useNavigate} from "react-router-dom";
import {useAuth} from "./context/AuthContext";
export default function SiteFooter(){
 const {currentUser,loading}=useAuth();
 const [scrollable,setScrollable]=useState(false);
 useEffect(()=>{const check=()=>setScrollable(document.documentElement.scrollHeight>window.innerHeight+2);check();const observer=new ResizeObserver(check);observer.observe(document.body);window.addEventListener("resize",check);return()=>{observer.disconnect();window.removeEventListener("resize",check);};},[]);
 const location=useLocation(); const navigate=useNavigate();
 useEffect(()=>{if(location.pathname==="/" && location.hash==="#lx-collection"){document.getElementById("lx-collection")?.scrollIntoView();}},[location]);
 function collection(){if(location.pathname==="/"){window.dispatchEvent(new Event("lx:collection"));requestAnimationFrame(()=>document.getElementById("lx-collection")?.scrollIntoView());}else navigate("/#lx-collection");}
 return <footer className="lx-bottom lx-site-footer"><div className="lx-wrap"><div className="lx-foot-row"><strong className="lx-brand-mark">LIXOR<sup>™</sup></strong><div><button type="button" onClick={collection}>Collection</button><Link to="/about">About LIXOR</Link>{privacyVisible && <Link to="/privacy-policy">Privacy Policy</Link>}<Link to="/terms-and-conditions">Terms and Conditions</Link>{!loading && <Link to={currentUser?"/account":"/login"}>{currentUser?"My account":"Sign in"}</Link>}{scrollable&&<button type="button" onClick={()=>window.scrollTo(0,0)}>Back to top <Icon name="up"/></button>}</div></div><p>© 2026 LIXOR™. All rights reserved.</p></div></footer>;
}
