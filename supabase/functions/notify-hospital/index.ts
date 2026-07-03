import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function buildHospitalMessage(
  patient: {
    full_name?: string;
    age?: number;
    gender?: string;
    blood_group?: string;
    medical_conditions?: string[];
  },
  rider: { full_name?: string; vehicle_plate_number?: string },
  etaMinutes: number,
) {
  const lines = ["MEDEVAC ALERT — Patient Incoming"];

  const patientParts: string[] = [];
  if (patient.full_name) patientParts.push(patient.full_name);
  if (patient.age != null) patientParts.push(String(patient.age));
  if (patient.gender) patientParts.push(patient.gender);
  if (patientParts.length) lines.push(`Patient: ${patientParts.join(", ")}`);

  if (patient.blood_group) lines.push(`Blood Group: ${patient.blood_group}`);

  if (patient.medical_conditions?.length) {
    lines.push(
      `Known Conditions: ${patient.medical_conditions.join(", ")}`,
    );
  }

  lines.push(`ETA: ${etaMinutes} minutes`);

  const riderFirstName = rider.full_name?.split(" ")[0] || "Rider";
  const plate = rider.vehicle_plate_number || "N/A";
  lines.push(`Rider: ${riderFirstName} | Plate: ${plate}`);
  lines.push("— MedEvac Emergency Platform");

  return lines.join("\n");
}

async function sendTwilioMessage(
  to: string,
  from: string,
  body: string,
  channel: "whatsapp" | "sms",
) {
  const accountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const authToken = Deno.env.get("TWILIO_AUTH_TOKEN");
  if (!accountSid || !authToken) {
    throw new Error("Twilio credentials not configured");
  }

  const normalizedFrom =
    channel === "whatsapp" && !from.startsWith("whatsapp:")
      ? `whatsapp:${from}`
      : from;
  const normalizedTo =
    channel === "whatsapp" && !to.startsWith("whatsapp:")
      ? `whatsapp:${to}`
      : to;

  const auth = btoa(`${accountSid}:${authToken}`);
  const form = new URLSearchParams();
  form.append("From", normalizedFrom);
  form.append("To", normalizedTo);
  form.append("Body", body);

  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
    },
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Twilio ${channel} failed: ${errorText}`);
  }

  return response.json();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { rideId } = await req.json();
    if (!rideId) {
      return new Response(JSON.stringify({ error: "rideId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { data: ride, error: rideError } = await supabase
      .from("rides")
      .select("*")
      .eq("id", rideId)
      .maybeSingle();

    if (rideError || !ride) {
      return new Response(JSON.stringify({ error: "Ride not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const [{ data: patient }, { data: rider }, { data: hospital }] =
      await Promise.all([
        ride.patient_id
          ? supabase.from("patients").select("*").eq("id", ride.patient_id).maybeSingle()
          : Promise.resolve({ data: null }),
        ride.rider_id
          ? supabase.from("riders").select("*").eq("id", ride.rider_id).maybeSingle()
          : Promise.resolve({ data: null }),
        ride.hospital_id
          ? supabase.from("hospitals").select("*").eq("id", ride.hospital_id).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

    if (!hospital) {
      return new Response(JSON.stringify({ error: "Hospital not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const messageBody = buildHospitalMessage(
      patient || {},
      rider || {},
      10,
    );

    const whatsappFrom = Deno.env.get("TWILIO_WHATSAPP_FROM") ?? "";
    let sent = false;

    if (hospital.whatsapp_number) {
      try {
        await sendTwilioMessage(
          hospital.whatsapp_number,
          whatsappFrom,
          messageBody,
          "whatsapp",
        );
        sent = true;
      } catch {
        // Fall through to SMS
      }
    }

    if (!sent && hospital.phone_number) {
      await sendTwilioMessage(
        hospital.phone_number,
        Deno.env.get("TWILIO_SMS_FROM") ?? whatsappFrom.replace("whatsapp:", ""),
        messageBody,
        "sms",
      );
      sent = true;
    }

    if (!sent) {
      return new Response(
        JSON.stringify({ error: "No hospital contact available" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    await supabase
      .from("rides")
      .update({ hospital_notified: true })
      .eq("id", rideId);

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
