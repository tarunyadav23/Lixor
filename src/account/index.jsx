import React, { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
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

  if (loading) return <p className="lx-wait">Checking your session…</p>;
  if (signedOut) return <Navigate to="/" replace />;
  if (mode === "account" && !currentUser && !busy) return <Navigate to="/login" replace />;
  if (currentUser && !busy && !error && mode !== "account") {
    if (location.state?.fromAdmin && isAdmin) return <Navigate to="/admin" replace />;
    return <Navigate to="/account" replace state={{
      denied: Boolean(location.state?.fromAdmin && !isAdmin),
      registered: signup,
    }} />;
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
  const title = account ? "My account" : signup ? "Create account" : reset ? "Reset password" : "Welcome back";
  const actionText = signup ? "Create account" : reset ? "Send reset link" : "Sign in";
  const disabled = Boolean(busy);
  return (
    <main className="lx-auth">
      <div className="lx-layout">
        <Link className="lx-brand" to="/">LIXOR <span>by MV Lite</span></Link>
        <section className="lx-panel" aria-labelledby="lx-title">
          <h1 id="lx-title">{title}</h1>
          {error && <p className="lx-error" role="alert">{error}</p>}
          {message && <p className="lx-note" role="status">{message}</p>}
          {account ? (
            <>
              {location.state?.denied && <p className="lx-error" role="alert">This account does not have administrator access.</p>}
              <div className="lx-details">
                {currentUser.displayName && <strong>{currentUser.displayName}</strong>}
                <span>{currentUser.email}</span>
              </div>
              {!currentUser.emailVerified && (
                <div className="lx-verify">
                  <p>{location.state?.registered ? "Check your inbox for a verification link." : "Your email is unverified."} Reload this page after verifying.</p>
                  <button type="button" className="lx-text" disabled={disabled} onClick={() => run("resend")}>
                    {busy === "resend" ? "Sending…" : "Resend verification email"}
                  </button>
                </div>
              )}
              <Link className="lx-primary" to="/">Browse collection</Link>
              {isAdmin && <Link className="lx-secondary" to="/admin">Admin dashboard</Link>}
              <button type="button" className="lx-text lx-center" disabled={disabled} onClick={() => run("logout")}>
                {busy === "logout" ? "Signing out…" : "Sign out"}
              </button>
            </>
          ) : (
            <>
              {!reset && (
                <>
                  <button type="button" className="lx-secondary" onClick={() => run("google")} disabled={disabled}>
                    {busy === "google" ? "Connecting…" : "Continue with Google"}
                  </button>
                  <div className="lx-divider">or</div>
                </>
              )}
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
        <Link className="lx-back" to="/">← Back to collection</Link>
      </div>
    </main>
  );
}
