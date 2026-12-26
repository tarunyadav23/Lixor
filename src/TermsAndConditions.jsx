import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import config from "./privacy-config.json";
import content from "./terms-content.json";
import { privacyVisible } from "./PrivacyPolicy";
import "./privacy.css";

export default function TermsAndConditions() {
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const phones = [config.phone1, config.phone2].map(v => (v || "").trim()).filter(Boolean);
  return <main className="lx-wrap lx-info-page lx-privacy-page">
    <Link className="lx-info-back" to="/">← Collection</Link>
    <article className="lx-info-card lx-privacy-card">
      <h1>Terms and Conditions</h1>
      <p>{content.intro}</p>
      {content.sections.map(([heading, paragraphs]) => <section key={heading}><h2>{heading}</h2>{paragraphs.map((paragraph,i) => <p key={i}>{paragraph}</p>)}</section>)}
      <address><strong>Maa Vaishnavi Enterprises</strong><br/>152-A, Basti Guzan,<br/>Jalandhar City, Punjab – 144002, India</address>
      {phones.map((phone,i) => <p key={i}>Business contact: <a href={`tel:${phone.replace(/[^+0-9]/g, "")}`}>{phone}</a></p>)}
      <p>Website: <Link to="/">lixorhawai.com</Link></p>
      {privacyVisible && <p><Link to="/privacy-policy">Privacy Policy</Link></p>}
    </article>
  </main>;
}
