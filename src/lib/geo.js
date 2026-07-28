import {
  ensureHospitalRecord,
  fetchNearbyHospitals,
} from "./nearbyHospitals";

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function estimateTravelMinutes(distanceKm) {
  const avgSpeedKmh = 25;
  return Math.max(1, Math.round((distanceKm / avgSpeedKmh) * 60));
}

export function findNearestHospitals(hospitals, lat, lng, limit = 3) {
  if (!hospitals?.length || lat == null || lng == null) return [];

  return hospitals
    .filter((h) => h.lat != null && h.lng != null)
    .map((h) => ({
      ...h,
      distanceKm: haversineKm(lat, lng, h.lat, h.lng),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit)
    .map((h) => ({
      ...h,
      etaMinutes: estimateTravelMinutes(h.distanceKm),
    }));
}

export function findNearestHospital(hospitals, lat, lng) {
  return findNearestHospitals(hospitals, lat, lng, 1)[0] || null;
}

async function resolveZoneForLocation(supabase, lat, lng) {
  const [{ data: zones }, { data: riders }] = await Promise.all([
    supabase.from("zones").select("*"),
    supabase
      .from("riders")
      .select("id, zone_id, status, current_lat, current_lng, is_verified"),
  ]);

  if (!zones?.length) return null;

  const dispatchable = (riders || []).filter(
    (r) =>
      r.is_verified !== false &&
      r.zone_id &&
      ["available", "on_trip"].includes(r.status),
  );

  const available = dispatchable.filter((r) => r.status === "available");
  const pool = available.length ? available : dispatchable;

  if (pool.length && lat != null && lng != null) {
    let bestZone = null;
    let bestDistance = Infinity;

    for (const rider of pool) {
      if (rider.current_lat == null || rider.current_lng == null) continue;
      const distance = haversineKm(
        lat,
        lng,
        rider.current_lat,
        rider.current_lng,
      );
      if (distance < bestDistance) {
        bestDistance = distance;
        bestZone = zones.find((z) => z.id === rider.zone_id) || null;
      }
    }

    if (bestZone) return bestZone;
  }

  if (pool.length) {
    const riderZone = zones.find((z) => z.id === pool[0].zone_id);
    if (riderZone) return riderZone;
  }

  return zones[0];
}

export async function resolveZoneAndHospital(supabase, lat, lng) {
  const nearby = await fetchNearbyHospitals(lat, lng, 1);
  const nearestPlace = nearby[0] || null;

  const [zone, hospital] = await Promise.all([
    resolveZoneForLocation(supabase, lat, lng),
    nearestPlace
      ? ensureHospitalRecord(supabase, nearestPlace)
      : Promise.resolve(null),
  ]);

  return { zone, hospital };
}

export { fetchNearbyHospitals };
