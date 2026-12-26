import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import config from "./privacy-config.json";
import content from "./privacy-content.json";
import "./privacy.css";
export const privacyPublished = config.approvedForPublication === true && Boolean(config.effectiveDate.trim());
export const privacyVisible = import.meta.env.DEV || privacyPublished;
export default function PrivacyPolicy() {
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const phones = [config.phone1, config.phone2].map(v => v.trim()).filter(Boolean);
  return <main className="lx-wrap lx-info-page lx-privacy-page">
    <Link className="lx-info-back" to="/">← Collection</Link>
    <article className="lx-info-card lx-privacy-card">
      <h1>Privacy Policy</h1>
      {!privacyPublished && <p className="lx-privacy-draft">Local preview — draft pending approval.</p>}
      {config.effectiveDate.trim() && <p className="lx-privacy-date">Effective date: {config.effectiveDate}</p>}
      <p>{content.intro}</p>
      {content.sections.map(([heading, paragraphs]) => <section key={heading}><h2>{heading}</h2>{paragraphs.map((paragraph,i) => <p key={i}>{paragraph}</p>)}</section>)}
      <address><strong>Maa Vaishnavi Enterprises</strong><br/>152-A, Basti Guzan,<br/>Jalandhar City, Punjab – 144002, India</address>
      {phones.map((phone,i) => <p key={i}>Business contact: <a href={`tel:${phone.replace(/[^+0-9]/g, "")}`}>{phone}</a></p>)}
      {config.email.trim() && <p>Email: <a href={`mailto:${config.email.trim()}`}>{config.email.trim()}</a></p>}
      {config.grievanceContact.trim() && <p>Privacy and grievance contact: {config.grievanceContact}</p>}
      <p>Website: <a href="https://lixorhawai.com">lixorhawai.com</a></p>
      <p><a href="https://policies.google.com/privacy">Google Privacy Policy</a></p>
    </article>
  </main>;
}
