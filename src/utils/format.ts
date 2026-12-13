export function formatINR(amount: number, intent: 'buy' | 'rent' = 'buy'): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'Price on Request';
  if (intent === 'rent') {
    if (amount >= 100000) {
      return `₹${(amount / 100000).toFixed(2).replace(/\.00$/, '')} L / mo`;
    }
    return `₹${amount.toLocaleString('en-IN')} / mo`;
  }
  if (amount >= 10000000) {
    const cr = amount / 10000000;
    return `₹${cr.toFixed(2).replace(/\.00$/, '')} Cr`;
  }
  if (amount >= 100000) {
    const lakhs = amount / 100000;
    return `₹${lakhs.toFixed(1).replace(/\.0$/, '')} L`;
  }
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatArea(sqft: number): string {
  if (!Number.isFinite(sqft) || sqft <= 0) return '—';
  return `${sqft.toLocaleString('en-IN')} sq.ft.`;
}

export function formatDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const INDIAN_CITIES = [
  'Bengaluru',
  'Mumbai',
  'Delhi NCR',
  'Hyderabad',
  'Pune',
  'Goa',
  'Chennai',
  'Kolkata',
  'Ahmedabad',
];

export const CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  'Delhi NCR': { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Pune: { lat: 18.5204, lng: 73.8567 },
  Goa: { lat: 15.2993, lng: 74.124 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Kolkata: { lat: 22.5726, lng: 88.3639 },
  Ahmedabad: { lat: 23.0225, lng: 72.5714 },
};

export const PROPERTY_TYPES = [
  'Apartment',
  'Villa',
  'Penthouse',
  'Row House',
  'Plot',
  'Studio',
] as const;

export const POSSESSION_STATUSES = [
  'Ready to Move',
  'Under Construction',
  'New Launch',
] as const;

export const COMMON_AMENITIES = [
  'Private Terrace',
  'Landscaped Courtyard',
  '24/7 Concierge & Security',
  'Swimming Pool',
  'Clubhouse & Wellness Studio',
  'EV Charging Bay',
  'Rainwater Harvesting',
  'Solar Power Backup',
  'Children Play Garden',
  'High-Speed Lift Access',
  'Home Automation',
  'Vastu Compliant Layout',
];

export const RENTAL_ENABLED = import.meta.env.VITE_ENABLE_RENTAL_LISTINGS !== 'false';
