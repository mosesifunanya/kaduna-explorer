"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, MapPin, Search } from "lucide-react";
import { apiRequest } from "@/lib/api";
import styles from "./MarketplaceAddressAutocomplete.module.css";

export default function MarketplaceAddressAutocomplete({
  value,
  onChange,
  onSelect,
  searchEnabled = false,
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const requestId = useRef(0);
  const rootRef = useRef(null);
  const autoResolveTimerRef = useRef(null);
  const lastResolvedAddressRef = useRef("");
  const resolvingPromiseRef = useRef(null);

  useEffect(() => {
    const query = String(value || "").trim();
    if (!searchEnabled || query.length < 3 || selecting) {
      setSuggestions([]);
      setOpen(false);
      return undefined;
    }

    const currentRequest = ++requestId.current;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const response = await apiRequest(
          `marketplace-sellers/address-suggestions?input=${encodeURIComponent(query)}`,
        );
        if (currentRequest !== requestId.current) return;
        const next = response?.data?.suggestions || [];
        setSuggestions(next);
        setOpen(next.length > 0);
      } catch (requestError) {
        if (currentRequest !== requestId.current) return;
        setSuggestions([]);
        setOpen(false);
        setError(
          requestError.message || "Address suggestions are unavailable.",
        );
      } finally {
        if (currentRequest === requestId.current) setLoading(false);
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [value, selecting, searchEnabled]);

  useEffect(() => {
    const closeOnOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutside);
    return () => document.removeEventListener("mousedown", closeOnOutside);
  }, []);

  const chooseSuggestion = async (suggestion) => {
    setSelecting(true);
    setLoading(true);
    setError("");
    setOpen(false);
    try {
      const response = await apiRequest(
        `marketplace-sellers/address-details/${encodeURIComponent(suggestion.placeId)}`,
      );
      const place = response?.data?.place;
      if (
        !place ||
        !Number.isFinite(Number(place.latitude)) ||
        !Number.isFinite(Number(place.longitude))
      ) {
        throw new Error("Google did not return coordinates for this address.");
      }
      onSelect(place);
      lastResolvedAddressRef.current = String(
        place.address || value || "",
      ).trim();
      setSuggestions([]);
    } catch (requestError) {
      setError(
        requestError.message || "We couldn't retrieve this address location.",
      );
    } finally {
      setSelecting(false);
      setLoading(false);
    }
  };

  // Resolve the exact current input on blur. Do not rely on a possibly stale
  // debounced suggestion list: fetch suggestions for the latest text, then fetch
  // Place Details and send the coordinates to the parent/map.
  const resolveTypedAddress = async () => {
    const query = String(value || "").trim();
    if (query.length < 5) return null;

    if (lastResolvedAddressRef.current.toLowerCase() === query.toLowerCase()) {
      return null;
    }

    // A blur-triggered lookup and a submit-triggered lookup must not race each
    // other or issue duplicate Place Details requests.
    if (resolvingPromiseRef.current) return resolvingPromiseRef.current;

    const resolver = (async () => {
      setSelecting(true);
      setLoading(true);
      setError("");
      try {
        const suggestionsResponse = await apiRequest(
          `marketplace-sellers/address-suggestions?input=${encodeURIComponent(query)}`,
        );
        const candidates = suggestionsResponse?.data?.suggestions || [];
        const suggestion = candidates.find(
          (item) => item?.placeId || item?.place_id,
        );

        const placeId = suggestion?.placeId || suggestion?.place_id;
        if (!placeId) {
          throw new Error(
            "We couldn't find this address. Choose a Google address suggestion or pin the location manually.",
          );
        }

        const detailsResponse = await apiRequest(
          `marketplace-sellers/address-details/${encodeURIComponent(placeId)}`,
        );
        const place = detailsResponse?.data?.place;
        const latitude = Number(place?.latitude ?? place?.location?.latitude);
        const longitude = Number(
          place?.longitude ?? place?.location?.longitude,
        );

        if (
          !place ||
          !Number.isFinite(latitude) ||
          !Number.isFinite(longitude)
        ) {
          throw new Error(
            "Google did not return map coordinates for this address. Please choose another suggestion.",
          );
        }

        const resolvedPlace = { ...place, latitude, longitude };
        onSelect(resolvedPlace);
        lastResolvedAddressRef.current = String(place.address || query).trim();
        setSuggestions([]);
        setOpen(false);
        return resolvedPlace;
      } catch (requestError) {
        setError(
          requestError.message ||
            "We couldn't locate this address automatically.",
        );
        return null;
      } finally {
        setSelecting(false);
        setLoading(false);
        resolvingPromiseRef.current = null;
      }
    })();

    resolvingPromiseRef.current = resolver;
    return resolver;
  };

  const handleInputBlur = () => {
    if (autoResolveTimerRef.current)
      window.clearTimeout(autoResolveTimerRef.current);
    autoResolveTimerRef.current = window.setTimeout(() => {
      if (!rootRef.current?.contains(document.activeElement)) {
        resolveTypedAddress();
      }
    }, 220);
  };

  const handleInputKeyDown = (event) => {
    if (event.key === "Enter" && suggestions.length > 0) {
      event.preventDefault();
      chooseSuggestion(suggestions[0]);
    }
  };

  useEffect(
    () => () => {
      if (autoResolveTimerRef.current)
        window.clearTimeout(autoResolveTimerRef.current);
      requestId.current += 1;
    },
    [],
  );

  return (
    <div className={styles.autocomplete} ref={rootRef}>
      <div className={styles.inputWrap}>
        <MapPin size={16} aria-hidden="true" />
        <input
          name="address"
          value={value}
          onChange={(event) => {
            lastResolvedAddressRef.current = "";
            onChange(event.target.value);
          }}
          onBlur={handleInputBlur}
          onKeyDown={handleInputKeyDown}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          placeholder="Start typing your shop address..."
          maxLength={240}
          required
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open}
        />
        {loading ? (
          <LoaderCircle size={16} className={styles.spinner} />
        ) : (
          <Search size={15} />
        )}
      </div>
      {open && suggestions.length > 0 && (
        <ul
          className={styles.suggestions}
          role="listbox"
          aria-label="Suggested business addresses"
        >
          {suggestions.map((suggestion) => (
            <li key={suggestion.placeId}>
              <button
                type="button"
                role="option"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => chooseSuggestion(suggestion)}
              >
                <MapPin size={15} />
                <span>{suggestion.description}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {selecting && (
        <p className={styles.status}>
          Getting the exact address and map coordinates…
        </p>
      )}
      {error && (
        <p className={styles.error} role="status">
          {error}
        </p>
      )}
      {!error && !selecting && (
        <p className={styles.hint}>
          Enter your shop address and leave the field to locate it and place the
          map pin automatically. You can also choose a suggestion, use GPS, or
          adjust the pin manually.
        </p>
      )}
    </div>
  );
}
