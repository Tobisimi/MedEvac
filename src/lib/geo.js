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

export async function resolveZoneAndHospital(supabase, lat, lng) {
  const [{ data: hospitals }, { data: zones }] = await Promise.all([
    supabase.from("hospitals").select("*"),
    supabase.from("zones").select("*"),
  ]);

  const nearest = findNearestHospital(hospitals || [], lat, lng);
  let zone = null;

  if (nearest?.zone_id) {
    zone = (zones || []).find((z) => z.id === nearest.zone_id) || null;
  }
  if (!zone && zones?.length) {
    zone = zones[0];
  }

  return { zone, hospital: nearest };
}
