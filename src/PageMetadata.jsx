import { useEffect } from "react";
import { useLocation } from "react-router-dom";
const origin="https://lixorhawai.com";
export function setMetadata({title="LIXOR | Footwear Collection",description="Explore LIXOR footwear designs and available sizes.",path="/",image=origin+"/lixor-share.png",noindex=false}) {
 document.title=title;
 const meta=(key,value,property=false)=>{const attr=property?"property":"name";let el=document.head.querySelector(`meta[${attr}="${key}"]`);if(!el){el=document.createElement("meta");el.setAttribute(attr,key);document.head.appendChild(el);}el.content=value;};
 meta("description",description);meta("robots",noindex?"noindex,follow":"index,follow");
 for(const [key,value] of Object.entries({title,description,url:origin+path,image,type:"website",site_name:"LIXOR"}))meta("og:"+key,value,true);
 meta("twitter:card","summary_large_image");meta("twitter:title",title);meta("twitter:description",description);meta("twitter:image",image);
 let canonical=document.head.querySelector('link[rel="canonical"]');if(!canonical){canonical=document.createElement("link");canonical.rel="canonical";document.head.appendChild(canonical);}canonical.href=origin+path;
}
export default function PageMetadata(){const {pathname}=useLocation();useEffect(()=>{setMetadata({path:pathname,title:pathname==="/about"?"About LIXOR":"LIXOR | Footwear Collection",noindex:!['/','/about'].includes(pathname)});},[pathname]);return null;}
