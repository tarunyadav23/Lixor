import { privacyVisible } from "../PrivacyPolicy";
import ConfirmDialog from "../ConfirmDialog";
import Toast from "../Toast";
import Icon from "../Icon";
import React, { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { isAdminIdentity } from "../firebase";
import { updateProfile } from "firebase/auth";
import "./account.css";

const messages = {
  "auth/invalid-email": "Enter a valid email address.",
  "auth/email-already-in-use": "This email already has an account. Sign in or reset your password.",
  "auth/weak-password": "Use a stronger password with at least six characters.",
  "auth/password-does-not-meet-requirements": "Choose a stronger password that meets the account requirements.",
  "auth/invalid-credential": "Check your email address and password.",
  "auth/wrong-password": "Check your email address and password.",
  "auth/user-not-found": "Check your email address and password.",
  "auth/user-disabled": "This account is disabled. Please contact the store.",
  "auth/network-request-failed": "Check your connection and try again.",
  "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
  "auth/popup-closed-by-user": "Google sign-in was cancelled.",
  "auth/popup-blocked": "Enable pop-ups for this website and try Google sign-in again.",
  "auth/unauthorized-domain": "This website address is missing from Firebase's authorized domains.",
  "auth/operation-not-allowed": "This sign-in method is disabled in Firebase.",
  "auth/account-exists-with-different-credential": "Use the sign-in method you originally chose for this email.",
};

export function AccountLink() {
  const { currentUser, loading } = useAuth();
  return (
    <nav className="lx-user-link" aria-label="Account">
      {!loading && (
        <Link to={currentUser ? "/account" : "/login"}>
          {currentUser ? "My account" : "Sign in"}
        </Link>
      )}
    </nav>
  );
}

export function RequireAdmin({ children }) {
  const { currentUser, loading, isAdmin } = useAuth();
  if (loading) return <p className="lx-wait">Checking your session…</p>;
  if (!currentUser) return <Navigate to="/login" state={{ fromAdmin: true }} replace />;
  if (!isAdmin) return <Navigate to="/account" state={{ denied: true }} replace />;
  return children;
}

export function AccountPage({ mode = "account" }) {
  // Reset form fields when switching between sign-in, registration and reset.
  return <AccountForm key={mode} mode={mode} />;
}

function AccountForm({ mode }) {
  const {
    currentUser, loading, isAdmin, loginUser, loginWithGoogle, registerUser,
    logoutUser, resetPassword, resendVerificationEmail,
  } = useAuth();
  const [confirmLogout,setConfirmLogout]=useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const location = useLocation();
  const signup = mode === "signup";
  const reset = mode === "reset";
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [savedName, setSavedName] = useState(null);
  const googleProfile = currentUser?.providerData?.find(p => p.providerId === "google.com");
  const accountName = (savedName?.uid === currentUser?.uid ? savedName?.name : null) || currentUser?.displayName?.trim() || googleProfile?.displayName?.trim() || "";
  const needsName = Boolean(currentUser && !googleProfile && !accountName);

  async function saveName(e) {
    e.preventDefault();
    const name = nameDraft.trim();
    if (!name || !currentUser || busy) return;
    setBusy("name"); setError("");
    try {
      await updateProfile(currentUser, { displayName: name });
      setSavedName({ uid: currentUser.uid, name });
      setEditingName(false);
    } catch (e) {
      setError("Could not save your name. Please try again.");
    } finally { setBusy(""); }
  }

  if (loading) return <p className="lx-wait">Checking your session…</p>;
  if (signedOut) return <Navigate to="/" replace />;
  if (mode === "account" && !currentUser && !busy) return <Navigate to="/login" replace />;
  if (currentUser && !busy && !error && !needsName && mode !== "account") {
    return <Navigate to="/" replace />;
  }

  async function run(action) {
    if (busy) return;
    setBusy(action);
    setError("");
    setMessage("");
    try {
      if (action === "signup") {
        if (!fullName.trim()) { setError("Enter your name."); return; }
        await registerUser(fullName.trim(), email.trim(), password);
      } else if (action === "login") {
        await loginUser(email.trim(), password);
      } else if (action === "google") {
        await loginWithGoogle();
      } else if (action === "reset") {
        await resetPassword(email.trim());
        setMessage("If an account exists for this address, check your inbox for a reset link.");
      } else if (action === "resend") {
        await resendVerificationEmail();
        setMessage("Verification email sent. Check your inbox and spam folder.");
      } else if (action === "refresh") {
        await currentUser.reload();
        await currentUser.getIdToken(true);
        window.location.replace("/account");
      } else if (action === "logout") {
        await logoutUser();
        setSignedOut(true);
      }
    } catch (e) {
      if (action === "reset" && e.code === "auth/user-not-found") {
        setMessage("If an account exists for this address, check your inbox for a reset link.");
      } else {
        setError(messages[e.code] || "We couldn't complete that request. Please try again.");
      }
    } finally {
      setBusy("");
    }
  }

  const account = currentUser && (mode === "account" || (!busy && error));

  const title = needsName && !busy ? "Enter your name" : account ? "My account" : signup ? "Create account" : reset ? "Reset password" : "Welcome to LIXOR";
  const actionText = signup ? "Create account" : reset ? "Send reset link" : "Sign in";
  const disabled = Boolean(busy);
  return (
    <main className={`lx-auth${account ? " lx-account-page" : ""}`}>
      <ConfirmDialog open={confirmLogout} title="Are you sure you want to sign out?" onCancel={()=>setConfirmLogout(false)} onConfirm={()=>{setConfirmLogout(false);run("logout");}}/>
      <Link className="lx-back-top" to={!currentUser && (signup || reset) ? "/login" : "/"} aria-label={!currentUser && (signup || reset) ? "Back to sign in" : "Back to catalogue"}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7" /></svg>
      </Link>
      <div className="lx-layout">
        
        <Link className="lx-brand" to="/"><span className="lx-brand-mark">LIXOR</span></Link>
        {account && isAdmin && <Link className="lx-admin-entry" to="/admin"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg> Admin Dashboard <span aria-hidden="true"><Icon name="right"/></span></Link>}
        <section className="lx-panel" aria-labelledby="lx-title">
          <h1 id="lx-title">{title}</h1>
          {error && <p className="lx-error" role="alert">{error}</p>}
          <Toast message={message} onDismiss={()=>setMessage("")}/>
          {needsName && (busy === "" || busy === "name") ? (
            <form className="lx-name-edit" onSubmit={saveName}>
              <p>Please enter your name to complete your profile.</p>
              <label>Full name<input autoComplete="name" required maxLength={100} value={nameDraft} onChange={e=>setNameDraft(e.target.value)} /></label>
              <button className="lx-primary" disabled={disabled || !nameDraft.trim()} type="submit">{busy === "name" ? "Saving…" : "Save and continue"}</button>
            </form>
          ) : account ? (
            <>
              {location.state?.denied && <p className="lx-error" role="alert">{isAdminIdentity(currentUser)?"Verify your email and refresh your session to access the administrator dashboard.":"This account does not have administrator access."}</p>}
              <div className="lx-account-grid">
                <aside className="lx-account-profile">
                  {currentUser.photoURL ? <img className="lx-account-avatar" src={currentUser.photoURL} alt="" referrerPolicy="no-referrer" /> : <div className="lx-account-avatar lx-account-initial" aria-hidden="true">{(accountName || "User").charAt(0).toUpperCase()}</div>}
                  <h2>{accountName || "Name not set"}</h2>
                  {isAdminIdentity(currentUser)&&<span className="lx-account-role">Administrator</span>}
                  <button type="button" className="lx-text lx-center" disabled={disabled} onClick={() => setConfirmLogout(true)}>
                    {busy === "logout" ? "Signing out…" : "Sign out"}
                  </button>
                </aside>
                <div className="lx-account-info">
                  <h2>Personal information</h2>
                  <dl className="lx-account-fields">
                    <div><dt>Full name</dt><dd>{editingName ? (
                      <form className="lx-inline-name" onSubmit={saveName}>
                        <input aria-label="Full name" autoComplete="name" autoFocus required maxLength={100} value={nameDraft} disabled={disabled} onChange={e=>setNameDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Escape"&&!disabled){setEditingName(false);setError("");}}} />
                        <button type="submit" aria-label="Save name" title="Save name" disabled={disabled || !nameDraft.trim()}><Icon name="check"/></button>
                        <button type="button" aria-label="Cancel editing" title="Cancel editing" disabled={disabled} onClick={()=>{setEditingName(false);setError("");}}><Icon name="close"/></button>
                      </form>
                    ) : <>{accountName || "Name not set"}<button type="button" className="lx-text lx-name-button" disabled={disabled} onClick={()=>{setNameDraft(accountName);setEditingName(true);setError("");}}><Icon name="edit"/> Edit name</button></>}</dd></div>
                    <div><dt>Email address</dt><dd>{currentUser.email}</dd></div>{currentUser.metadata.creationTime&&<div><dt>Member since</dt><dd>{new Date(currentUser.metadata.creationTime).toLocaleDateString()}</dd></div>}
                    </dl>
                </div><div className="lx-account-info lx-security-card"><h2>Account security</h2><dl className="lx-account-fields"><div><dt>Email verification</dt><dd>{currentUser.emailVerified ? <><Icon name="check"/> Verified</> : "Not verified"}</dd></div></dl>
                  {!currentUser.emailVerified && (
                    <div className="lx-verify">
                      <p>{location.state?.registered ? "Check your inbox for a verification link." : "Your email is unverified."} {isAdminIdentity(currentUser)?" Verification is required for administrator access.":" Verification is optional."}</p>
                      <button type="button" className="lx-text" disabled={disabled} onClick={() => run("resend")}>
                        {busy === "resend" ? "Sending…" : "Resend verification email"}
                      </button><button type="button" className="lx-text" disabled={disabled} onClick={()=>run("refresh")}>I have verified my email</button>
                    </div>
                  )}

                </div>
              </div>
            </>
          ) : (
            <>
              {!reset && (
                <>
                  <button type="button" className="lx-secondary" onClick={() => run("google")} disabled={disabled}>
                    <svg className="lx-google-icon" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
                      <path fill="#4285F4" d="M43.61 24.46c0-1.36-.12-2.66-.35-3.92H24v7.42h11a9.4 9.4 0 0 1-4.08 6.17v5.14h6.61c3.87-3.56 6.08-8.8 6.08-14.81z"/>
                      <path fill="#34A853" d="M24 44c5.51 0 10.13-1.83 13.51-4.73l-6.61-5.14c-1.83 1.23-4.17 1.96-6.9 1.96-5.32 0-9.83-3.59-11.44-8.42H5.74v5.3A20 20 0 0 0 24 44z"/>
                      <path fill="#FBBC05" d="M12.56 27.67a12 12 0 0 1 0-7.34v-5.3H5.74a20 20 0 0 0 0 17.94z"/>
                      <path fill="#EA4335" d="M24 11.91c3 0 5.69 1.03 7.81 3.06l5.86-5.86C34.12 5.8 29.5 4 24 4A20 20 0 0 0 5.74 15.03l6.82 5.3C14.17 15.5 18.68 11.91 24 11.91z"/>
                    </svg>
                    {busy === "google" ? "Connecting…" : "Continue with Google"}
                  </button>
                  <div className="lx-divider">or</div>
                </>
              )}
              {!reset && privacyVisible && <p className="lx-privacy-notice">Learn how we handle your information in our <Link to="/privacy-policy" target="_blank" rel="noopener noreferrer">Privacy Policy</Link>.</p>}
              <form onSubmit={e => { e.preventDefault(); run(mode); }}>
                {signup && <label>Full name
                  <input autoComplete="name" required maxLength={100} value={fullName} onChange={e => setFullName(e.target.value)} />
                </label>}
                <label>Email address
                  <input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
                </label>
                {!reset && (
                  <>
                    <label htmlFor="lx-password">Password</label>
                    <div className="lx-password">
                      <input id="lx-password" type={show ? "text" : "password"} required
                        autoComplete={signup ? "new-password" : "current-password"} minLength={signup ? 6 : undefined}
                        value={password} onChange={e => setPassword(e.target.value)} />
                      <button type="button" className="lx-text" onClick={() => setShow(v => !v)}>{show ? "Hide" : "Show"}</button>
                    </div>
                    {!signup && <Link className="lx-forgot" to="/forgot-password">Forgot password?</Link>}
                  </>
                )}
                <button type="submit" className="lx-primary" disabled={disabled}>{busy === mode ? "Please wait…" : actionText}</button>
              </form>
              <p className="lx-switch">
                {reset ? <Link to="/login">Back to sign in</Link> : signup ?
                  <>Already registered? <Link to="/login">Sign in</Link></> :
                  <>New to LIXOR? <Link to="/signup">Create account</Link></>}
              </p>
            </>
          )}
        </section>

      </div>
    </main>
  );
}
