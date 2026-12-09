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

const isReadableLatin = (value) =>
  typeof value === "string" &&
  value.trim().length > 0 &&
  /^[\u0020-\u024F]+$/.test(value.trim());

const normalizePlace = (item) => {
  const address = item.address || {};
  const street = [address.house_number, address.road].filter(Boolean).join(" ").trim();
  const firstDisplayPart = String(item.display_name || "").split(",")[0].trim();
  const nameCandidates = [
    item.namedetails?.["name:en"],
    item.namedetails?.int_name,
    street,
    address.suburb,
    address.neighbourhood,
    address.quarter,
    address.city_district,
    address.town,
    address.city,
    address.county,
    firstDisplayPart,
    item.name,
  ];
  const name =
    nameCandidates.find((candidate) => isReadableLatin(candidate))?.trim() ||
    nameCandidates.find((candidate) => String(candidate || "").trim())?.trim() ||
    "Selected location";

  return {
    id: item.place_id || `${item.lat}-${item.lon}`,
    name,
    displayName: item.display_name || name,
    street,
    city: address.city || address.town || address.village || address.county || "",
    state: address.state || address.region || address.state_district || "",
    country: address.country || "",
    countryCode: String(address.country_code || "").trim().toLowerCase(),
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

/** Strip leading building, plot, flat, or door numbers for street-level geocoding fallback. */
export const stripLeadingStreetNumber = (street) => {
  const raw = String(street || "").trim();
  if (!raw) return "";
  const stripped = raw
    .replace(
      /^(?!(?:\d+(?:st|nd|rd|th)\b))(?:(?:no|door\s*(?:no)?|d\.?\s*no|plot\s*(?:no)?|flat\s*(?:no)?|#)\s*[.:#-]?\s*[0-9a-zA-Z/-]+(?:\s*,\s*|\s+)|[0-9]+(?:[/-][0-9a-zA-Z]+)+(?:\s*,\s*|\s+)|[0-9]+[a-zA-Z]?\b(?:\s*,\s*|\s+(?!(?:cross|main|feet|ft|avenue|street|lane|phase|sector|block)\b)))/i,
      ""
    )
    .replace(/^[\s,/-]+/, "")
    .trim();
  return stripped.length >= 3 ? stripped : raw;
};

/** Search Nominatim for up to 5 matching places, optionally scoped by country ISO code and language. */
export const searchPlaces = async (
  query,
  { signal, countryCode, countrycodes, acceptLanguage = "en", limit = 5 } = {}
) => {
  const term = String(query || "").trim();
  if (term.length < 3) return [];
  const normalizedIso = String(countryCode || countrycodes || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z,]/g, "");
  const params = new URLSearchParams({
    format: "json",
    addressdetails: "1",
    namedetails: "1",
    limit: String(limit),
    q: term,
  });
  if (acceptLanguage) {
    params.set("accept-language", acceptLanguage);
  }
  if (normalizedIso) {
    params.set("countrycodes", normalizedIso);
  }
  const url = `${NOMINATIM_SEARCH}?${params.toString()}`;
  const results = await requestJson(url, { signal });
  if (!Array.isArray(results)) return [];
  const places = results.map(normalizePlace);
  if (normalizedIso && !normalizedIso.includes(",")) {
    return places.filter((place) => !place.countryCode || place.countryCode === normalizedIso);
  }
  return places;
};

/** Reverse-geocode coordinates into a normalized place (best effort). */
export const reverseGeocode = async (latitude, longitude, { signal, acceptLanguage = "en" } = {}) => {
  const lat = Number(latitude);
  const lon = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const params = new URLSearchParams({
    format: "json",
    addressdetails: "1",
    namedetails: "1",
    zoom: "18",
    lat: String(lat),
    lon: String(lon),
  });
  if (acceptLanguage) {
    params.set("accept-language", acceptLanguage);
  }
  const url = `${NOMINATIM_REVERSE}?${params.toString()}`;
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

const locationLookup = {
  searchPlaces,
  reverseGeocode,
  formatPlaceAddress,
  fetchPublicIp,
  stripLeadingStreetNumber,
};
export default locationLookup;
