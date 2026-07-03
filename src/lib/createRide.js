const PROTECTED_COLUMNS = new Set([
  "patient_id",
  "status",
  "patient_lat",
  "patient_lng",
]);

export async function createRide(supabase, payload) {
  let current = { ...payload };

  for (let attempt = 0; attempt < 8; attempt++) {
    const { data, error } = await supabase
      .from("rides")
      .insert(current)
      .select("id")
      .single();

    if (!error && data) {
      return { data, error: null };
    }

    if (!error?.message) {
      return { data: null, error };
    }

    const missingColumn = error.message.match(
      /column rides\.(\w+) does not exist/,
    );
    const column = missingColumn?.[1];
    if (!column || !(column in current) || PROTECTED_COLUMNS.has(column)) {
      return { data: null, error };
    }

    delete current[column];
  }

  return {
    data: null,
    error: { message: "Could not create ride with current database schema." },
  };
}
