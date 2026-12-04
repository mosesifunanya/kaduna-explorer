"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { apiRequest } from "@/lib/api";

const AuthContext = createContext(null);
const LEGACY_AUTH_CACHE_KEY = "kaduna_explorer_user";
const SIGNED_OUT_KEY = "kaduna_explorer_signed_out";
const AUTH_EVENT_KEY = "kaduna_explorer_auth_event";
const AUTH_CHANNEL_NAME = "kaduna-explorer-auth";

function clearLegacyAuthCache() {
  for (const storageName of ["localStorage", "sessionStorage"]) {
    try {
      window[storageName].removeItem(LEGACY_AUTH_CACHE_KEY);
    } catch {
      // Storage can be unavailable in restricted browser contexts.
    }
  }
}

function hasExplicitSignedOutMarker() {
  try {
    return (
      window.localStorage.getItem(SIGNED_OUT_KEY) === "1" ||
      window.sessionStorage.getItem(SIGNED_OUT_KEY) === "1"
    );
  } catch {
    try {
      return window.sessionStorage.getItem(SIGNED_OUT_KEY) === "1";
    } catch {
      return false;
    }
  }
}

function writeSignedOutMarker() {
  try {
    window.localStorage.setItem(SIGNED_OUT_KEY, "1");
  } catch {
    // Keep a tab-scoped marker as a fallback.
  }

  try {
    window.sessionStorage.setItem(SIGNED_OUT_KEY, "1");
  } catch {
    // In-memory auth state is still cleared below.
  }
}

function clearSignedOutMarker() {
  try {
    window.localStorage.removeItem(SIGNED_OUT_KEY);
  } catch {
    // Continue with the session-scoped marker.
  }

  try {
    window.sessionStorage.removeItem(SIGNED_OUT_KEY);
  } catch {
    // A successful login still updates the current provider state.
  }
}

function clearLegacyCredentialCaches() {
  for (const storageName of ["localStorage", "sessionStorage"]) {
    try {
      const storage = window[storageName];
      storage.removeItem("token");
      storage.removeItem("jwt");
    } catch {
      // Ignore unavailable storage.
    }
  }
}

function publishAuthEvent(event) {
  const payload = {
    ...event,
    timestamp: Date.now(),
    nonce: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  };

  try {
    const channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
    channel.postMessage(payload);
    channel.close();
  } catch {
    // The localStorage event below is the fallback.
  }

  try {
    window.localStorage.setItem(AUTH_EVENT_KEY, JSON.stringify(payload));
  } catch {
    // Current-tab state has already been updated.
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authStatus, setAuthStatus] = useState("checking");

  const authVersion = useRef(0);
  const refreshPromiseRef = useRef(null);
  const lastAuthEventNonceRef = useRef(null);

  // This is the only client-side entry point for a confirmed login or logout.
  // A display profile is never restored from browser storage.
  const setAuthenticatedUser = useCallback((nextUser) => {
    authVersion.current += 1;
    refreshPromiseRef.current = null;

    const updatedUser =
      nextUser && typeof nextUser === "object" ? nextUser : null;

    clearLegacyAuthCache();
    if (!updatedUser) clearLegacyCredentialCaches();

    setUser(updatedUser);
    setAuthStatus(updatedUser ? "authenticated" : "unauthenticated");

    if (updatedUser) {
      // Only successful login/signup/profile flows should provide a user here.
      clearSignedOutMarker();
      publishAuthEvent({ type: "login" });
    } else {
      // Remember an explicit logout across reloads and other open tabs.
      writeSignedOutMarker();
      publishAuthEvent({ type: "logout" });
    }
  }, []);

  // A cached name/photo is not proof of a valid server session. Every
  // authenticated state must be established by the HttpOnly cookie check.
  const refreshUser = useCallback(() => {
    if (typeof window !== "undefined" && hasExplicitSignedOutMarker()) {
      setUser(null);
      setAuthStatus("unauthenticated");
      clearLegacyAuthCache();
      return Promise.resolve(null);
    }

    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    const requestVersion = authVersion.current;

    const requestPromise = (async () => {
      try {
        const response = await apiRequest("users/me", {
          method: "GET",
        });

        if (requestVersion !== authVersion.current) return null;

        const verifiedUser = response?.data?.user || null;

        setUser(verifiedUser);
        setAuthStatus(verifiedUser ? "authenticated" : "unauthenticated");
        clearLegacyAuthCache();

        return verifiedUser;
      } catch {
        if (requestVersion !== authVersion.current) return null;

        // Fail closed on 401/403, network errors and server errors. Never
        // show a previously cached profile when verification did not succeed.
        setUser(null);
        setAuthStatus("unauthenticated");
        clearLegacyAuthCache();

        return null;
      } finally {
        if (refreshPromiseRef.current === requestPromise) {
          refreshPromiseRef.current = null;
        }
      }
    })();

    refreshPromiseRef.current = requestPromise;
    return requestPromise;
  }, []);

  // Keep all tabs in sync. A remote login causes this tab to verify the
  // shared HttpOnly session; a remote logout immediately clears its identity.
  useEffect(() => {
    const applyAuthEvent = (event) => {
      if (event?.nonce && lastAuthEventNonceRef.current === event.nonce) {
        return;
      }
      if (event?.nonce) lastAuthEventNonceRef.current = event.nonce;

      if (event?.type === "logout") {
        authVersion.current += 1;
        refreshPromiseRef.current = null;
        writeSignedOutMarker();
        clearLegacyAuthCache();
        clearLegacyCredentialCaches();
        setUser(null);
        setAuthStatus("unauthenticated");
        return;
      }

      if (event?.type === "login") {
        authVersion.current += 1;
        refreshPromiseRef.current = null;
        clearSignedOutMarker();
        setUser(null);
        setAuthStatus("checking");
        void refreshUser();
      }
    };

    let channel = null;
    try {
      channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
      channel.addEventListener("message", (event) => {
        applyAuthEvent(event.data);
      });
    } catch {
      channel = null;
    }

    const handleStorage = (event) => {
      if (event.key === AUTH_EVENT_KEY && event.newValue) {
        try {
          applyAuthEvent(JSON.parse(event.newValue));
        } catch {
          // Ignore malformed cross-tab events.
        }
        return;
      }

      if (event.key === SIGNED_OUT_KEY && event.newValue === "1") {
        applyAuthEvent({ type: "logout" });
      }
    };

    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("storage", handleStorage);
      channel?.close();
    };
  }, [refreshUser]);

  // Start as a visitor until the backend confirms a live session. Also recheck
  // when a tab is restored through browser Back/Forward or the BFCache.
  useEffect(() => {
    clearLegacyAuthCache();

    if (hasExplicitSignedOutMarker()) {
      setUser(null);
      setAuthStatus("unauthenticated");
    } else {
      void refreshUser();
    }

    const revalidateWhenRestored = () => {
      if (hasExplicitSignedOutMarker()) {
        setUser(null);
        setAuthStatus("unauthenticated");
        return;
      }

      void refreshUser();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        revalidateWhenRestored();
      }
    };

    window.addEventListener("pageshow", revalidateWhenRestored);
    window.addEventListener("popstate", revalidateWhenRestored);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("pageshow", revalidateWhenRestored);
      window.removeEventListener("popstate", revalidateWhenRestored);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [refreshUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        authStatus,
        setAuthenticatedUser,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
