import Presence from "../Presence";
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
} from "react";

import { onAuthStateChanged } from "firebase/auth";

import {
  auth,
  isAdmin,
  registerUser,
  loginUser,
  loginWithGoogle,
  logoutUser,
  resetPassword,
  resendVerificationEmail,
} from "../firebase";

// Create authentication context
const AuthContext = createContext(null);

// Custom authentication hook
export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside an AuthProvider"
    );
  }

  return context;
};

// Authentication provider
export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Monitor authentication changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        setCurrentUser(user);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  // Authentication information and functions
  const value = {
    currentUser,
    loading,

    isLoggedIn: Boolean(currentUser),
    isAdmin: isAdmin(currentUser),
    isVerified: Boolean(currentUser?.emailVerified),

    registerUser,
    loginUser,
    loginWithGoogle,
    logoutUser,
    resetPassword,
    resendVerificationEmail,
  };

  return (
    <AuthContext.Provider value={value}>
      <Presence user={currentUser} />
      {children}
    </AuthContext.Provider>
  );
};