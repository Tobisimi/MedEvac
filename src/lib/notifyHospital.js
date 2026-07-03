import { supabase } from "./supabase";

export async function notifyHospital(rideId) {
  const { data, error } = await supabase.functions.invoke("notify-hospital", {
    body: { rideId },
  });

  if (error) {
    return { success: false, error };
  }

  return { success: true, data };
}
