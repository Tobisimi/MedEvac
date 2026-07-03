import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function AdminHospitals() {
  const [hospitals, setHospitals] = useState([]);
  const [zones, setZones] = useState([]);
  const [form, setForm] = useState({
    name: "",
    address: "",
    lat: "",
    lng: "",
    phone_number: "",
    whatsapp_number: "",
    zone_id: "",
  });
  const [message, setMessage] = useState("");

  const loadData = async () => {
    const [{ data: hospitalData }, { data: zoneData }] = await Promise.all([
      supabase.from("hospitals").select("*").order("name"),
      supabase.from("zones").select("id, name").order("name"),
    ]);
    setHospitals(hospitalData || []);
    setZones(zoneData || []);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    const { error } = await supabase.from("hospitals").insert({
      name: form.name.trim(),
      address: form.address.trim(),
      lat: parseFloat(form.lat),
      lng: parseFloat(form.lng),
      phone_number: form.phone_number.trim(),
      whatsapp_number: form.whatsapp_number.trim(),
      zone_id: form.zone_id || null,
    });

    if (error) {
      setMessage("Could not register hospital.");
      return;
    }

    setForm({
      name: "",
      address: "",
      lat: "",
      lng: "",
      phone_number: "",
      whatsapp_number: "",
      zone_id: "",
    });
    setMessage("Hospital registered.");
    loadData();
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div>
        <h2 className="text-xl font-bold mb-4">Register Hospital</h2>
        <form onSubmit={handleSubmit} className="bg-white p-4 rounded shadow space-y-2">
          <input
            className="w-full border p-2 rounded"
            placeholder="Name *"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            className="w-full border p-2 rounded"
            placeholder="Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              className="border p-2 rounded"
              placeholder="Latitude *"
              required
              value={form.lat}
              onChange={(e) => setForm({ ...form, lat: e.target.value })}
            />
            <input
              className="border p-2 rounded"
              placeholder="Longitude *"
              required
              value={form.lng}
              onChange={(e) => setForm({ ...form, lng: e.target.value })}
            />
          </div>
          <input
            className="w-full border p-2 rounded"
            placeholder="Phone (SMS fallback)"
            value={form.phone_number}
            onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
          />
          <input
            className="w-full border p-2 rounded"
            placeholder="WhatsApp number"
            value={form.whatsapp_number}
            onChange={(e) =>
              setForm({ ...form, whatsapp_number: e.target.value })
            }
          />
          <select
            className="w-full border p-2 rounded"
            value={form.zone_id}
            onChange={(e) => setForm({ ...form, zone_id: e.target.value })}
          >
            <option value="">Assign zone (optional)</option>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="w-full bg-[#C0392B] text-white py-2 rounded font-bold"
          >
            Register Hospital
          </button>
          {message && <p className="text-sm">{message}</p>}
        </form>
      </div>

      <div>
        <h2 className="text-xl font-bold mb-4">Hospitals</h2>
        <div className="space-y-3">
          {hospitals.map((h) => (
            <div key={h.id} className="bg-white p-4 rounded shadow border">
              <p className="font-bold">{h.name}</p>
              <p className="text-sm text-gray-600">{h.address}</p>
              <p className="text-sm mt-1">
                WhatsApp: {h.whatsapp_number || "—"}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
