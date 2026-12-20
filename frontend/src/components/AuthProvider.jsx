"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { usePathname } from "next/navigation";
import { apiRequest } from "@/lib/api";

const AuthContext = createContext(null);
const LEGACY_AUTH_CACHE_KEY = "kaduna_explorer_user";
const SIGNED_OUT_KEY = "kaduna_explorer_signed_out";
const AUTH_EVENT_KEY = "kaduna_explorer_auth_event";
const AUTH_CHANNEL_NAME = "kaduna-explorer-auth";
const LAST_VISITED_ROUTE_KEY = "kaduna_explorer_last_visited_route";
const SELLER_APPLICATION_CACHE_PREFIX = "kaduna_explorer_seller_application:";

function getUserCacheId(user) {
  const id = user?._id || user?.id;
  return id ? String(id) : null;
}

function readSellerApplicationCache(userId) {
  if (!userId) return null;
  try {
    const raw = window.localStorage.getItem(
      `${SELLER_APPLICATION_CACHE_PREFIX}${userId}`,
    );
    if (!raw) return { found: false, application: null };
    const cached = JSON.parse(raw);
    return cached && Object.prototype.hasOwnProperty.call(cached, "application")
      ? { found: true, application: cached.application }
      : { found: false, application: null };
  } catch {
    return { found: false, application: null };
  }
}

function writeSellerApplicationCache(userId, application) {
  if (!userId) return;
  try {
    window.localStorage.setItem(
      `${SELLER_APPLICATION_CACHE_PREFIX}${userId}`,
      JSON.stringify({ application, savedAt: Date.now() }),
    );
  } catch {
    // Seller status remains available in provider state for this session.
  }
}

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
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [authStatus, setAuthStatus] = useState("checking");
  const [sellerApplication, setSellerApplication] = useState(null);
  const [sellerApplicationStatus, setSellerApplicationStatus] =
    useState("loading");

  const sellerRequestVersion = useRef(0);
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
    if (!updatedUser) {
      sellerRequestVersion.current += 1;
      setSellerApplication(null);
      setSellerApplicationStatus("ready");
    }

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
      } catch (error) {
        if (requestVersion !== authVersion.current) return null;

        // Only an explicit authentication/authorization rejection should end
        // a confirmed session. Temporary network, timeout and server errors
        // must not log out a user who has already been authenticated.
        if (error?.status === 401 || error?.status === 403) {
          setUser(null);
          setAuthStatus("unauthenticated");
          clearLegacyAuthCache();
          clearLegacyCredentialCaches();
        }

        // If the initial check is temporarily unavailable, leave the status
        // as "checking". Protected pages remain in their loading state rather
        // than incorrectly redirecting the visitor to login. A later page
        // restore/visibility event can retry the verification.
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

  const refreshSellerApplication = useCallback(async () => {
    if (authStatus !== "authenticated" || !user) return null;

    const userId = getUserCacheId(user);
    const requestVersion = ++sellerRequestVersion.current;

    try {
      const response = await apiRequest("marketplace-sellers/me", {
        method: "GET",
      });
      if (requestVersion !== sellerRequestVersion.current) return null;

      const application = response?.data?.application || null;
      setSellerApplication(application);
      setSellerApplicationStatus("ready");
      writeSellerApplicationCache(userId, application);
      return application;
    } catch {
      if (requestVersion !== sellerRequestVersion.current) return null;
      setSellerApplicationStatus((current) =>
        current === "ready" ? "ready" : "error",
      );
      return null;
    }
  }, [authStatus, user]);

  // Seller status is shared by every header instance. Restore the last
  // verified display value for this user, then reconcile it with the server.
  // This cache is presentation-only and never grants seller permissions.
  useEffect(() => {
    if (authStatus !== "authenticated" || !user) {
      sellerRequestVersion.current += 1;
      setSellerApplication(null);
      setSellerApplicationStatus(
        authStatus === "checking" ? "loading" : "ready",
      );
      return undefined;
    }

    const userId = getUserCacheId(user);
    const cachedSellerStatus = readSellerApplicationCache(userId);
    if (cachedSellerStatus.found) {
      setSellerApplication(cachedSellerStatus.application);
      setSellerApplicationStatus("ready");
    } else {
      setSellerApplication(null);
      setSellerApplicationStatus("loading");
    }

    void refreshSellerApplication();
    return undefined;
  }, [authStatus, user?._id, user?.id, refreshSellerApplication]);

  // Remember the last page visited so login can return users to the exact
  // page they were trying to access, even when a page forgets to pass returnTo.
  useEffect(() => {
    if (typeof window === "undefined" || !pathname) return;

    const excludedRoutes = [
      "/login",
      "/signup",
      "/forgot-password",
      "/resetPassword",
    ];

    if (
      excludedRoutes.some(
        (route) => pathname === route || pathname.startsWith(`${route}/`),
      )
    ) {
      return;
    }

    const lastVisitedRoute = `${pathname}${window.location.search}${window.location.hash}`;

    // Avoid storing an excessively long or malformed destination.
    if (lastVisitedRoute.length > 2048 || !lastVisitedRoute.startsWith("/"))
      return;

    try {
      window.sessionStorage.setItem(LAST_VISITED_ROUTE_KEY, lastVisitedRoute);
    } catch {
      // Login still works with its normal returnTo query parameter.
    }
  }, [pathname]);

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
        sellerRequestVersion.current += 1;
        setSellerApplication(null);
        setSellerApplicationStatus("ready");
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
        sellerApplication,
        sellerApplicationStatus,
        refreshSellerApplication,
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
