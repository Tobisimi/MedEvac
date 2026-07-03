import { useEffect, useState } from "react";
import { Building2 } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useToast } from "../../context/ToastContext";
import Card, { CardTitle } from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";

const selectClassName =
  "w-full min-h-touch px-3 py-2 rounded-lg border border-border bg-surface-card text-navy focus:border-info focus:ring-1 focus:ring-info";

export default function AdminHospitals() {
  const [hospitals, setHospitals] = useState([]);
  const [zones, setZones] = useState([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    address: "",
    lat: "",
    lng: "",
    phone_number: "",
    whatsapp_number: "",
    zone_id: "",
  });
  const { toast } = useToast();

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
    setSaving(true);

    const { error } = await supabase.from("hospitals").insert({
      name: form.name.trim(),
      address: form.address.trim(),
      lat: parseFloat(form.lat),
      lng: parseFloat(form.lng),
      phone_number: form.phone_number.trim(),
      whatsapp_number: form.whatsapp_number.trim(),
      zone_id: form.zone_id || null,
    });

    setSaving(false);

    if (error) {
      toast("Could not register hospital.", "error");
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
    toast("Hospital registered.", "success");
    loadData();
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div>
        <h2 className="text-xl font-bold text-navy mb-4">Register hospital</h2>
        <Card>
          <form onSubmit={handleSubmit} className="space-y-3">
            <Input
              label="Hospital name"
              name="name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <Input
              label="Address"
              name="address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Latitude"
                name="lat"
                type="number"
                step="any"
                required
                value={form.lat}
                onChange={(e) => setForm({ ...form, lat: e.target.value })}
              />
              <Input
                label="Longitude"
                name="lng"
                type="number"
                step="any"
                required
                value={form.lng}
                onChange={(e) => setForm({ ...form, lng: e.target.value })}
              />
            </div>
            <Input
              label="Phone (SMS fallback)"
              name="phone_number"
              type="tel"
              value={form.phone_number}
              onChange={(e) =>
                setForm({ ...form, phone_number: e.target.value })
              }
            />
            <Input
              label="WhatsApp number"
              name="whatsapp_number"
              type="tel"
              value={form.whatsapp_number}
              onChange={(e) =>
                setForm({ ...form, whatsapp_number: e.target.value })
              }
            />
            <div className="space-y-1">
              <label
                htmlFor="hospital-zone"
                className="block text-sm font-medium text-navy"
              >
                Zone assignment
              </label>
              <select
                id="hospital-zone"
                className={selectClassName}
                value={form.zone_id}
                onChange={(e) => setForm({ ...form, zone_id: e.target.value })}
              >
                <option value="">Optional — no zone</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>
            <Button
              type="submit"
              variant="emergency"
              size="block"
              loading={saving}
            >
              Register hospital
            </Button>
          </form>
        </Card>
      </div>

      <div>
        <h2 className="text-xl font-bold text-navy mb-4">Hospitals</h2>
        <div className="space-y-3">
          {hospitals.map((h) => (
            <Card key={h.id}>
              <p className="font-semibold text-navy">{h.name}</p>
              <p className="text-sm text-muted mt-1">{h.address || "—"}</p>
              <p className="text-sm text-muted mt-2">
                WhatsApp: {h.whatsapp_number || "—"}
              </p>
            </Card>
          ))}
          {hospitals.length === 0 && (
            <Card className="text-center py-10">
              <Building2
                className="w-10 h-10 text-muted mx-auto mb-3"
                aria-hidden
              />
              <p className="text-muted">No hospitals registered yet.</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
