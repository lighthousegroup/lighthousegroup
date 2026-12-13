import { MapPin, ExternalLink } from 'lucide-react';

interface LocationMapProps {
  title: string;
  address: string;
  city: string;
  locality: string;
  lat: number;
  lng: number;
}

export function LocationMap({ title, address, city, locality, lat, lng }: LocationMapProps) {
  const safeLat = Number.isFinite(lat) ? lat : 12.9716;
  const safeLng = Number.isFinite(lng) ? lng : 77.5946;
  const bbox = `${safeLng - 0.012},${safeLat - 0.008},${safeLng + 0.012},${safeLat + 0.008}`;
  const osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(
    bbox
  )}&layer=mapnik&marker=${safeLat},${safeLng}`;
  const externalMapUrl = `https://www.google.com/maps/search/?api=1&query=${safeLat},${safeLng}`;

  return (
    <div className="border border-[#E5E0D8] rounded-xl overflow-hidden bg-[#F7F5F2]">
      <div className="relative h-72 w-full bg-[#EFECE6]">
        <iframe
          title={`Map location for ${title}`}
          src={osmUrl}
          className="w-full h-full border-0"
          loading="lazy"
        />
      </div>
      <div className="p-5 bg-white border-t border-[#E5E0D8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-medium text-[#18181B]">
            <MapPin className="w-4 h-4 text-[#1E2923] shrink-0" />
            <span>{locality}, {city}</span>
          </div>
          <p className="text-xs text-[#6B6862]">{address}</p>
        </div>
        <a
          href={externalMapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg text-[#18181B] hover:bg-[#F7F5F2] transition-colors whitespace-nowrap shrink-0"
        >
          <span>Open Map Directions</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
