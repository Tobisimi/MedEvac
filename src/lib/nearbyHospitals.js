import { estimateTravelMinutes, haversineKm } from "./geo";

const PLACES_FIELD_MASK =
  "places.id,places.displayName,places.formattedAddress,places.location";

function withDistance(places, lat, lng) {
  return places
    .filter((p) => p.lat != null && p.lng != null)
    .map((p) => {
      const distanceKm = haversineKm(lat, lng, p.lat, p.lng);
      return {
        ...p,
        distanceKm,
        etaMinutes: estimateTravelMinutes(distanceKm),
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

async function fetchFromGooglePlaces(lat, lng, limit) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!apiKey) return [];

  const response = await fetch(
    "https://places.googleapis.com/v1/places:searchNearby",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": PLACES_FIELD_MASK,
      },
      body: JSON.stringify({
        includedTypes: ["hospital"],
        maxResultCount: Math.min(limit, 20),
        rankPreference: "DISTANCE",
        locationRestriction: {
          circle: {
            center: { latitude: lat, longitude: lng },
            radius: 25000,
          },
        },
      }),
    },
  );

  if (!response.ok) return [];

  const data = await response.json();
  return (data.places || []).map((place) => ({
    placeId: place.id?.replace(/^places\//, "") || place.id,
    name: place.displayName?.text || "Hospital",
    address: place.formattedAddress || "",
    lat: place.location?.latitude,
    lng: place.location?.longitude,
    source: "google",
  }));
}

async function fetchFromOpenStreetMap(lat, lng, limit) {
  const radiusM = 25000;
  const query = `
    [out:json][timeout:15];
    (
      node(around:${radiusM},${lat},${lng})["amenity"="hospital"];
      way(around:${radiusM},${lat},${lng})["amenity"="hospital"];
    );
    out center ${Math.min(limit, 20)};
  `;

  const response = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `data=${encodeURIComponent(query)}`,
  });

  if (!response.ok) return [];

  const data = await response.json();
  return (data.elements || [])
    .map((el) => {
      const elLat = el.lat ?? el.center?.lat;
      const elLng = el.lon ?? el.center?.lon;
      if (elLat == null || elLng == null) return null;
      return {
        placeId: `osm-${el.type}-${el.id}`,
        name: el.tags?.name || "Hospital",
        address: [el.tags?.["addr:street"], el.tags?.["addr:city"]]
          .filter(Boolean)
          .join(", "),
        lat: elLat,
        lng: elLng,
        source: "osm",
      };
    })
    .filter(Boolean);
}

/**
 * Returns real hospitals near the given coordinates, sorted by distance.
 * Uses Google Places when available; falls back to OpenStreetMap.
 */
export async function fetchNearbyHospitals(lat, lng, limit = 3) {
  if (lat == null || lng == null) return [];

  let places = await fetchFromGooglePlaces(lat, lng, limit);
  if (!places.length) {
    places = await fetchFromOpenStreetMap(lat, lng, limit);
  }

  return withDistance(places, lat, lng).slice(0, limit);
}

/**
 * Ensures a discovered hospital exists in Supabase and returns the DB row.
 */
export async function ensureHospitalRecord(supabase, place) {
  if (place.id) return place;

  if (place.placeId) {
    const { data: byPlaceId } = await supabase
      .from("hospitals")
      .select("*")
      .eq("google_place_id", place.placeId)
      .maybeSingle();
    if (byPlaceId) return byPlaceId;
  }

  const { data: existing } = await supabase
    .from("hospitals")
    .select("*")
    .not("lat", "is", null)
    .not("lng", "is", null);

  const match = (existing || []).find((h) => {
    if (h.lat == null || h.lng == null) return false;
    const dist = haversineKm(place.lat, place.lng, h.lat, h.lng);
    return dist < 0.2;
  });
  if (match) return match;

  const insertPayload = {
    name: place.name,
    address: place.address || null,
    lat: place.lat,
    lng: place.lng,
  };
  if (place.placeId && !place.placeId.startsWith("osm-")) {
    insertPayload.google_place_id = place.placeId;
  }

  const { data: inserted, error } = await supabase
    .from("hospitals")
    .insert(insertPayload)
    .select("*")
    .single();

  if (error) {
    delete insertPayload.google_place_id;
    const { data: retry } = await supabase
      .from("hospitals")
      .insert(insertPayload)
      .select("*")
      .single();
    return retry;
  }

  return inserted;
}
