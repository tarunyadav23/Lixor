// import { initializeApp } from "firebase/app";
// import { getFirestore } from "firebase/firestore";

// const firebaseConfig = {
//   apiKey: "AIzaSyC8PsUvdLKaToL0lXZPepUi6khte3sy1kM",
//   authDomain: "lixor-9fdbc.firebaseapp.com",
//   projectId: "lixor-9fdbc",
//   storageBucket: "lixor-9fdbc.firebasestorage.app",
//   messagingSenderId: "670680554357",
//   appId: "1:670680554357:web:8870dc7c8cd265085a913c",
//   measurementId: "G-5X7BBMYJ71"
// };

// const app = initializeApp(firebaseConfig);

// export const db = getFirestore(app);



import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  signOut,
} from "firebase/auth";

// ================= FIREBASE CONFIGURATION =================

const firebaseConfig = {
  apiKey: "AIzaSyC8PsUvdLKaToL0lXZPepUi6khte3sy1kM",
  authDomain: "lixor-9fdbc.firebaseapp.com",
  projectId: "lixor-9fdbc",
  storageBucket: "lixor-9fdbc.firebasestorage.app",
  messagingSenderId: "670680554357",
  appId: "1:670680554357:web:8870dc7c8cd265085a913c",
  measurementId: "G-5X7BBMYJ71",
};

// ================= INITIALIZATION =================

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);

// ================= GOOGLE AUTHENTICATION =================

export const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({
  prompt: "select_account",
});

// ================= ADMIN CONFIGURATION =================

const ADMIN_UIDS = [
  "aBN4kQT8Q1OCfE6kceENpNKalNh1",
  "UpN5pHZyzXbQgOZkDi4L8qH7eqZ2",
];

export const isAdminIdentity = (user) => {
  return Boolean(user && ADMIN_UIDS.includes(user.uid));
};

export const isAdmin = user => isAdminIdentity(user) && user.emailVerified === true;

// ================= CUSTOMER SIGN UP =================

export const registerUser = async (name, email, password) => {
  const result = await createUserWithEmailAndPassword(
    auth,
    email.trim(),
    password
  );

  await updateProfile(result.user, {
    displayName: name.trim(),
  });

  try { await sendEmailVerification(result.user); } catch (error) { console.warn("Verification email could not be sent", error.code); }

  return result.user;
};

// ================= EMAIL LOGIN =================

export const loginUser = async (email, password) => {
  const result = await signInWithEmailAndPassword(
    auth,
    email.trim(),
    password
  );

  return result.user;
};

// ================= GOOGLE LOGIN =================

export const loginWithGoogle = async () => {
  const result = await signInWithPopup(
    auth,
    googleProvider
  );

  return result.user;
};

// ================= FORGOT PASSWORD =================

export const resetPassword = async (email) => {
  await sendPasswordResetEmail(auth, email.trim());
};

// ================= EMAIL VERIFICATION =================

export const resendVerificationEmail = async () => {
  if (!auth.currentUser) {
    throw new Error("No user is currently logged in.");
  }

  await sendEmailVerification(auth.currentUser);
};

// ================= LOGOUT =================

export const logoutUser = async () => {
  const { stopPresenceBeforeLogout } = await import("./Presence");
  await stopPresenceBeforeLogout();
  await signOut(auth);
};

export default app;