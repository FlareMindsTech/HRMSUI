/**
 * Shared location lookup helpers (Light Mode, no UI dependencies).
 *
 * Uses OpenStreetMap Nominatim for place search / reverse geocoding and
 * ipify for public-IP detection. All network failures are converted into
 * friendly messages so callers can show an inline notice instead of crashing.
 */

const NOMINATIM_SEARCH = "https://nominatim.openstreetmap.org/search";
const NOMINATIM_REVERSE = "https://nominatim.openstreetmap.org/reverse";
const IPIFY_ENDPOINT = "https://api.ipify.org?format=json";

const round6 = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? Number(number.toFixed(6)) : "";
};

const normalizePlace = (item) => {
  const address = item.address || {};
  const street = [address.house_number, address.road].filter(Boolean).join(" ").trim();
  const firstDisplayPart = String(item.display_name || "").split(",")[0].trim();
  const name = street || item.name || firstDisplayPart || "Selected location";

  return {
    id: item.place_id || `${item.lat}-${item.lon}`,
    name,
    displayName: item.display_name || name,
    street,
    city: address.city || address.town || address.village || address.county || "",
    state: address.state || address.region || address.state_district || "",
    country: address.country || "",
    postcode: address.postcode || "",
    latitude: round6(item.lat),
    longitude: round6(item.lon),
  };
};

const requestJson = async (url, { signal } = {}) => {
  let response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new Error("Location service is unreachable. Please try again or enter details manually.");
  }
  if (!response.ok) {
    throw new Error("Location service is temporarily unavailable. Please try again or enter details manually.");
  }
  try {
    return await response.json();
  } catch (error) {
    throw new Error("Location service returned an invalid response. Please enter details manually.");
  }
};

/** Search Nominatim for up to 5 matching places. */
export const searchPlaces = async (query, { signal } = {}) => {
  const term = String(query || "").trim();
  if (term.length < 3) return [];
  const url = `${NOMINATIM_SEARCH}?format=json&addressdetails=1&limit=5&q=${encodeURIComponent(term)}`;
  const results = await requestJson(url, { signal });
  return Array.isArray(results) ? results.map(normalizePlace) : [];
};

/** Reverse-geocode coordinates into a normalized place (best effort). */
export const reverseGeocode = async (latitude, longitude, { signal } = {}) => {
  const lat = Number(latitude);
  const lon = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const url = `${NOMINATIM_REVERSE}?format=json&addressdetails=1&zoom=18&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
  try {
    const result = await requestJson(url, { signal });
    if (!result || result.error) return null;
    return normalizePlace(result);
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    return null;
  }
};

/** Human-readable address line for a normalized place. */
export const formatPlaceAddress = (place) =>
  [place?.street, place?.city, place?.state, place?.postcode, place?.country]
    .filter(Boolean)
    .join(", ")
    .trim();

const isPlausibleIp = (ip) =>
  typeof ip === "string" &&
  (/^(\d{1,3}\.){3}\d{1,3}$/.test(ip) || (/^[0-9a-fA-F:]+$/.test(ip) && ip.includes(":")));

/** Detect the browser's public IPv4/IPv6 address. */
export const fetchPublicIp = async () => {
  const timeoutSignal =
    typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(8000)
      : undefined;
  const data = await requestJson(IPIFY_ENDPOINT, { signal: timeoutSignal });
  const ip = String(data?.ip || "").trim();
  if (!isPlausibleIp(ip)) {
    throw new Error("Could not read a valid public IP. Please enter it manually.");
  }
  return ip;
};

const locationLookup = { searchPlaces, reverseGeocode, formatPlaceAddress, fetchPublicIp };
export default locationLookup;
