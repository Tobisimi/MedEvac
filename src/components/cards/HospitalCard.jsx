import { MapPin, Clock } from "lucide-react";
import Card from "../ui/Card";

export default function HospitalCard({ name, address, distance, eta }) {
  return (
    <Card className="flex flex-col gap-2" padding>
      <h3 className="font-semibold text-navy leading-snug">{name}</h3>
      {address ? (
        <p className="text-sm text-muted leading-snug">{address}</p>
      ) : null}
      <div className="flex flex-wrap gap-4 text-sm text-muted">
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-info shrink-0" aria-hidden />
          {distance}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-warning shrink-0" aria-hidden />
          {eta}
        </span>
      </div>
    </Card>
  );
}
