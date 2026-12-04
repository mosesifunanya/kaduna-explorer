"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Crosshair,
  LoaderCircle,
  MapPin,
  Navigation,
  RefreshCw,
} from "lucide-react";
import { loadGoogleMaps } from "@/lib/googleMapsLoader";

const KADUNA_CENTER = { lat: 10.5105, lng: 7.4165 };

const unique = (values) => [...new Set(values.filter(Boolean))];

export default function MarketplaceSellerLocationPicker({
  value,
  onChange,
  onAddressResolved,
}) {
  const mapElementRef = useRef(null);
  const mapRef = useRef(null);
  const mapsRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const onAddressResolvedRef = useRef(onAddressResolved);
  const reverseLookupRequestRef = useRef(0);
  const [loading, setLoading] = useState(true);
  const [mapError, setMapError] = useState("");
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    onChangeRef.current = onChange;
    onAddressResolvedRef.current = onAddressResolved;
  }, [onChange, onAddressResolved]);

  const showLocationOnMap = useCallback((latitude, longitude) => {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    const position = { lat: latitude, lng: longitude };

    onChangeRef.current?.({ latitude, longitude });

    if (mapRef.current) {
      mapRef.current.panTo(position);
      mapRef.current.setZoom(16);
    }
  }, []);

  const resolveAddressFromCoordinates = useCallback(
    async (latitude, longitude) => {
      const requestId = ++reverseLookupRequestRef.current;
      setMapError("");
      setLocating(true);

      try {
        const maps = mapsRef.current;
        const Geocoder =
          maps?.__kadunaGeocoderClass ||
          maps?.__kadunaGeocodingLibrary?.Geocoder ||
          maps?.Geocoder;

        if (typeof Geocoder !== "function") {
          throw new Error(
            "Google's Geocoding service is not available. Please reload the page and try again.",
          );
        }

        const geocoder = new Geocoder();

        const response = await geocoder.geocode({
          location: { lat: latitude, lng: longitude },
        });

        if (requestId !== reverseLookupRequestRef.current) return;

        const results = response?.results || [];

        if (!results.length) {
          throw new Error(
            "Google could not find an address for these coordinates.",
          );
        }

        // Prefer a street-level result for the address field.
        const result =
          results.find((item) =>
            item.types?.some((type) =>
              ["street_address", "premise", "subpremise"].includes(type),
            ),
          ) ||
          results.find((item) => item.types?.includes("route")) ||
          results[0];

        const components = result.address_components || [];
        const component = (types, source = components) =>
          source.find((item) =>
            types.some((type) => item.types?.includes(type)),
          )?.long_name || "";

        const houseNumber = component(["street_number"]);
        const road = component(["route"]);
        const street = [houseNumber, road].filter(Boolean).join(" ");
        const neighbourhood = component([
          "neighborhood",
          "sublocality_level_1",
          "sublocality",
          "sublocality_level_2",
        ]);
        const locality = component([
          "locality",
          "postal_town",
          "administrative_area_level_3",
        ]);
        const state = component(["administrative_area_level_1"]);
        const country = component(["country"]);

        // Google can place Nigerian LGAs at different administrative levels.
        // Collect candidates from every returned reverse-geocode result so the
        // form can match against its own authoritative Kaduna LGA option list.
        const lgaCandidates = unique(
          results.flatMap((item) =>
            (item.address_components || [])
              .filter((entry) =>
                entry.types?.some((type) =>
                  [
                    "administrative_area_level_2",
                    "administrative_area_level_3",
                    "administrative_area_level_4",
                    "administrative_area_level_5",
                    "administrative_area_level_6",
                    "sublocality_level_1",
                    "sublocality_level_2",
                  ].includes(type),
                ),
              )
              .map((entry) => entry.long_name),
          ),
        );

        const addressParts = unique([
          street,
          neighbourhood,
          locality,
          ...lgaCandidates,
          state,
          country,
        ]);
        const address =
          addressParts.join(", ") || result.formatted_address || "";

        const resolvedPlace = {
          address,
          street,
          houseNumber,
          road,
          neighbourhood,
          area: neighbourhood,
          city: locality || neighbourhood,
          lga: lgaCandidates[0] || "",
          lgaCandidates,
          latitude,
          longitude,
          placeId: result.place_id || "",
          formattedAddress: result.formatted_address || "",
        };

        onAddressResolvedRef.current?.(resolvedPlace);

        if (!road && !result.formatted_address) {
          setMapError(
            "Your coordinates were found, but Google could not identify a readable street address at this location.",
          );
        }
      } catch (error) {
        if (requestId === reverseLookupRequestRef.current) {
          setMapError(
            error?.message ||
              "Google could not convert your coordinates into a street address.",
          );
        }
      } finally {
        if (requestId === reverseLookupRequestRef.current) {
          setLocating(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;

    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !mapElementRef.current) return;

        mapsRef.current = maps;
        const MapClass = maps.__kadunaMapClass || maps.Map;
        const map = new MapClass(mapElementRef.current, {
          mapId: "bfa94d8a4ba6e44851c9f9c8",
          center:
            value?.latitude != null && value?.longitude != null
              ? {
                  lat: Number(value.latitude),
                  lng: Number(value.longitude),
                }
              : KADUNA_CENTER,
          zoom: value?.latitude != null && value?.longitude != null ? 16 : 11,
          minZoom: 7,
          maxZoom: 20,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          clickableIcons: false,
          gestureHandling: "cooperative",
          zoomControl: true,
        });

        mapRef.current = map;

        setLoading(false);
      })
      .catch((error) => {
        if (!cancelled) {
          setMapError(error?.message || "Google Maps could not be loaded.");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      reverseLookupRequestRef.current += 1;
      mapRef.current = null;
      mapsRef.current = null;
    };
    // The map is initialized once; GPS updates only change its center.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;

    if (value?.latitude == null || value?.longitude == null) {
      mapRef.current.setCenter(KADUNA_CENTER);
      mapRef.current.setZoom(11);
      return;
    }

    const latitude = Number(value.latitude);
    const longitude = Number(value.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    mapRef.current.panTo({ lat: latitude, lng: longitude });
    mapRef.current.setZoom(16);
  }, [value?.latitude, value?.longitude, loading]);

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setMapError("Your browser does not support location access.");
      return;
    }

    setLocating(true);
    setMapError("");

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const latitude = coords.latitude;
        const longitude = coords.longitude;

        // Save the exact GPS coordinates, centre the map, then resolve the
        // human-readable address and LGA from those same coordinates.
        showLocationOnMap(latitude, longitude);
        resolveAddressFromCoordinates(latitude, longitude);
      },
      (error) => {
        setMapError(
          error.code === error.PERMISSION_DENIED
            ? "Location permission was denied. Please allow location access in your browser and try again."
            : error.code === error.TIMEOUT
              ? "Your location request timed out. Please try again."
              : "We couldn't obtain your current location. Please try again.",
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  };

  const hasLocation = value?.latitude != null && value?.longitude != null;

  return (
    <section className="seller-location-picker">
      <div className="seller-location-heading">
        <div>
          <strong>Your shop location *</strong>
          <p>
            Use GPS to find your shop address and Local Government Area
            automatically. The map will show the captured location.
          </p>
        </div>
        <button
          type="button"
          onClick={useCurrentLocation}
          disabled={locating}
          className="seller-location-gps"
        >
          {locating ? (
            <LoaderCircle size={15} className="seller-location-spin" />
          ) : (
            <Crosshair size={15} />
          )}
          {locating ? "Finding your address…" : "Use my location"}
        </button>
      </div>

      <div className="seller-location-map-wrap">
        <div
          ref={mapElementRef}
          className="seller-location-map"
          aria-label="Map showing the seller's GPS location"
        />
        {loading && (
          <div className="seller-location-loading">
            <LoaderCircle size={23} className="seller-location-spin" />
            Loading Google Map…
          </div>
        )}
        {!loading && mapError && (
          <div className="seller-location-error" role="status">
            {mapError}
          </div>
        )}
      </div>

      <div className="seller-location-meta">
        <span
          className={
            hasLocation
              ? "seller-location-selected"
              : "seller-location-unselected"
          }
        >
          <MapPin size={15} />
          {hasLocation
            ? "GPS location captured"
            : "Your shop location has not been captured yet"}
        </span>
        {hasLocation && (
          <code>
            {Number(value.latitude).toFixed(6)},{" "}
            {Number(value.longitude).toFixed(6)}
          </code>
        )}
      </div>

      <p className="seller-location-help">
        <Navigation size={13} /> This location helps customers find your shop
        and get directions.
      </p>

      {mapError && !loading && (
        <button
          type="button"
          className="seller-location-retry"
          onClick={() => window.location.reload()}
        >
          <RefreshCw size={13} /> Reload map
        </button>
      )}
    </section>
  );
}
