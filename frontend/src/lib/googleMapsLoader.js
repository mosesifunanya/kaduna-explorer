const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY;
const GOOGLE_SCRIPT_ID = "kaduna-explorer-google-maps-script";
const GOOGLE_CALLBACK_NAME = "__kadunaGoogleMapsReady";

/**
 * Loads Google Maps once and resolves only after Google's documented callback
 * fires. Do not rely on the script element's load event: with loading=async,
 * that event can occur before the Maps API constructors are ready.
 *
 * The marker library is requested for the destination map. The seller GPS map
 * itself only needs Map + Geocoder and does not display or require a pin.
 */
export function loadGoogleMaps() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Maps requires a browser."));
  }

  if (window.__kadunaGoogleMapsPromise) {
    return window.__kadunaGoogleMapsPromise;
  }

  const validateMaps = () => {
    const maps = window.google?.maps;

    if (typeof maps?.Map !== "function") {
      throw new Error(
        "Google Maps loaded, but its Map constructor is unavailable. Check the Maps JavaScript API configuration and reload.",
      );
    }

    if (typeof maps.Geocoder !== "function") {
      throw new Error(
        "Google Maps loaded, but Geocoder is unavailable. Check that Geocoding is available to the Maps JavaScript API key.",
      );
    }

    // AdvancedMarkerElement is used by the destination map, not by seller GPS.
    if (maps.marker?.AdvancedMarkerElement) {
      maps.__kadunaMarkerLibrary = maps.marker;
    }

    maps.__kadunaMapClass = maps.Map;
    maps.__kadunaGeocoderClass = maps.Geocoder;
    return maps;
  };

  // Reuse a fully initialized API if another component loaded it first.
  if (typeof window.google?.maps?.Map === "function") {
    try {
      window.__kadunaGoogleMapsPromise = Promise.resolve(validateMaps());
      return window.__kadunaGoogleMapsPromise;
    } catch (error) {
      return Promise.reject(error);
    }
  }

  if (!GOOGLE_MAPS_KEY) {
    return Promise.reject(
      new Error("Google Maps API key is missing. Check frontend/.env.local."),
    );
  }

  window.__kadunaGoogleMapsPromise = new Promise((resolve, reject) => {
    let script = document.getElementById(GOOGLE_SCRIPT_ID);
    let timeoutId;
    let settled = false;

    const cleanup = () => {
      window.clearTimeout(timeoutId);
      delete window[GOOGLE_CALLBACK_NAME];
    };

    const fail = (error) => {
      if (settled) return;
      settled = true;
      cleanup();
      window.__kadunaGoogleMapsPromise = null;
      reject(error);
    };

    window[GOOGLE_CALLBACK_NAME] = () => {
      if (settled) return;
      try {
        const maps = validateMaps();
        settled = true;
        cleanup();
        if (script) script.dataset.loaded = "true";
        resolve(maps);
      } catch (error) {
        fail(error);
      }
    };

    if (
      script?.dataset.loaded === "true" &&
      typeof window.google?.maps?.Map === "function"
    ) {
      try {
        const maps = validateMaps();
        settled = true;
        cleanup();
        resolve(maps);
      } catch (error) {
        fail(error);
      }
      return;
    }

    if (!script) {
      script = document.createElement("script");
      script.id = GOOGLE_SCRIPT_ID;
      script.async = true;
      script.defer = true;
      const params = new URLSearchParams({
        key: GOOGLE_MAPS_KEY,
        v: "weekly",
        loading: "async",
        callback: GOOGLE_CALLBACK_NAME,
        libraries: "marker,geocoding",
      });
      script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
      document.head.appendChild(script);
    }

    script.addEventListener(
      "error",
      () => fail(new Error("Unable to load the Google Maps JavaScript API.")),
      { once: true },
    );

    timeoutId = window.setTimeout(
      () =>
        fail(
          new Error(
            "Google Maps did not finish initializing within 20 seconds.",
          ),
        ),
      20000,
    );
  });

  return window.__kadunaGoogleMapsPromise;
}
