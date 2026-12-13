import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Heart,
  Building2,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { fetchPropertyById, submitEnquiryOrVisit } from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import type { Property, PublicUser } from '../types';
import { formatArea, formatINR } from '../utils/format';
import { LocationMap } from '../components/LocationMap';
import { PropertyCard } from '../components/PropertyCard';
import { EmiCalculator } from '../components/EmiCalculator';
import { CustomerAuthModal } from '../components/CustomerAuthPanel';

const VISIT_TIME_SLOTS = [
  '10:00 AM',
  '11:30 AM',
  '02:00 PM',
  '04:00 PM',
  '05:30 PM',
];

export function PropertyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, favouriteIds, toggleFavourite } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [property, setProperty] = useState<Property | null>(null);
  const [similar, setSimilar] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeImg, setActiveImg] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Enquiry / Visit form
  const [mode, setMode] = useState<'visit' | 'enquiry'>('visit');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('11:30 AM');
  const [requirements, setRequirements] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedState, setSubmittedState] = useState<{
    deduplicated: boolean;
    hasVisit: boolean;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setFullName((prev) => prev || user.name);
      setPhone((prev) => prev || user.phone);
      setEmail((prev) => prev || user.email);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) return;
      setLoading(true);
      setError('');
      setActiveImg(0);
      setSubmittedState(null);
      try {
        const res = await fetchPropertyById(id);
        if (active) {
          setProperty(res.property);
          setSimilar(res.similar);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load property.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  function openActionForm(selectedMode: 'visit' | 'enquiry') {
    setMode(selectedMode);
    const el = document.getElementById('property-action-panel');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function handleFavourite() {
    if (!property) return;
    if (!user) {
      navigate(`/login?redirect=/properties/${property.id}`);
      return;
    }
    await toggleFavourite(property.id);
  }

  async function submitEnquiryWithUser(activeUser: PublicUser) {
    if (!property) return;
    setSubmitError('');
    setSubmitting(true);
    try {
      await submitEnquiryOrVisit({
        customerId: activeUser.id,
        fullName: fullName || activeUser.name,
        phone: phone || activeUser.phone || '+91',
        email: email || activeUser.email,
        propertyId: property.id,
        propertyTitle: property.title,
        propertyLocation: `${property.locality}, ${property.city}`,
        preferredDate: mode === 'visit' || preferredDate ? preferredDate : undefined,
        preferredTime: mode === 'visit' || preferredDate ? preferredTime : undefined,
        requirements,
        source: mode === 'visit' ? 'visit_request' : 'property_enquiry',
      });
      setSubmittedState({
        deduplicated: false,
        hasVisit: Boolean(mode === 'visit' || preferredDate),
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEnquirySubmit(e: FormEvent) {
    e.preventDefault();
    if (!property) return;
    setSubmitError('');
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    await submitEnquiryWithUser(user);
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-14 space-y-8">
        <div className="h-6 w-32 bg-[#EFECE6] rounded animate-pulse" />
        <div className="aspect-[16/9] max-h-[520px] w-full bg-[#EFECE6] rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8 space-y-4">
            <div className="h-10 w-2/3 bg-[#EFECE6] rounded animate-pulse" />
            <div className="h-24 w-full bg-[#EFECE6] rounded animate-pulse" />
          </div>
          <div className="lg:col-span-4 h-80 bg-[#EFECE6] rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl font-medium text-[#18181B]">
          Residence Not Found
        </h1>
        <p className="text-sm text-[#52525B]">{error || 'This listing may have been removed.'}</p>
        <Link
          to="/properties"
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#1E2923] text-white rounded-lg"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Properties</span>
        </Link>
      </div>
    );
  }

  const images = property.images || [];
  const isSaved = favouriteIds.includes(property.id);

  return (
    <div className="bg-white min-h-screen">
      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Top Breadcrumb & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/properties"
            className="inline-flex items-center gap-2 text-xs font-medium text-[#52525B] hover:text-[#18181B]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All Listings</span>
          </Link>

          <button
            type="button"
            onClick={handleFavourite}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
              isSaved
                ? 'bg-[#1E2923] text-white border-[#1E2923]'
                : 'bg-white text-[#18181B] border-[#E5E0D8] hover:bg-[#F7F5F2]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
            <span>{isSaved ? 'Saved' : 'Save to Favourites'}</span>
          </button>
        </div>

        {/* Gallery */}
        <div className="space-y-3">
          {images.length > 0 ? (
            <>
              <div
                onClick={() => setLightboxOpen(true)}
                className="relative aspect-[16/9] max-h-[540px] w-full rounded-xl overflow-hidden border border-[#E5E0D8] bg-[#EFECE6] cursor-zoom-in"
              >
                <img
                  src={images[activeImg]}
                  alt={`${property.title} photograph ${activeImg + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {images.length > 1 && (
                  <div className="absolute bottom-4 right-4 px-3 py-1.5 rounded-lg bg-black/70 text-white text-xs tabular-nums">
                    {activeImg + 1} / {images.length}
                  </div>
                )}
              </div>

              {images.length > 1 && (
                <div className="flex items-center gap-3 overflow-x-auto pb-1">
                  {images.map((src, idx) => (
                    <button
                      key={`${src}-${idx}`}
                      type="button"
                      onClick={() => setActiveImg(idx)}
                      className={`relative w-24 h-16 rounded-lg overflow-hidden shrink-0 border transition-all ${
                        idx === activeImg
                          ? 'border-[#1E2923] ring-1 ring-[#1E2923]'
                          : 'border-[#E5E0D8] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={src}
                        alt={`Thumbnail ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="aspect-[16/9] max-h-[420px] w-full rounded-xl border border-[#E5E0D8] bg-[#F7F5F2] flex flex-col items-center justify-center text-[#6B6862]">
              <Building2 className="w-10 h-10 mb-2 stroke-[1.5]" />
              <span className="text-sm">No photographs uploaded for this listing</span>
            </div>
          )}
        </div>

        {/* Lightbox */}
        {lightboxOpen && images.length > 0 && (
          <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-lg bg-white/10 text-white hover:bg-white/20"
            >
              <X className="w-5 h-5" />
            </button>
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveImg((i) => (i - 1 + images.length) % images.length)}
                  className="absolute left-5 p-2 rounded-lg bg-white/10 text-white hover:bg-white/20"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveImg((i) => (i + 1) % images.length)}
                  className="absolute right-5 p-2 rounded-lg bg-white/10 text-white hover:bg-white/20"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}
            <img
              src={images[activeImg]}
              alt={property.title}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[85vh] object-contain rounded-lg"
            />
          </div>
        )}

        {/* Main Content Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start pt-2">
          {/* Left Column: Specifications & Details */}
          <div className="lg:col-span-7 space-y-10">
            <div className="space-y-3 border-b border-[#E5E0D8] pb-8">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B6862]">
                <span>{property.propertyType}</span>
                <span aria-hidden="true">·</span>
                <span>{property.possessionStatus}</span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#18181B]">{property.listingStatus}</span>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-medium text-[#18181B] leading-tight">
                {property.title}
              </h1>

              <p className="text-sm text-[#52525B]">
                {property.projectName ? `${property.projectName} · ` : ''}
                {property.address}, {property.locality}, {property.city}
              </p>

              <div className="pt-3 flex flex-wrap items-center gap-4">
                <div className="text-2xl sm:text-3xl font-semibold text-[#18181B] tabular-nums">
                  {formatINR(property.price, property.listingIntent)}
                </div>
                <div className="flex items-center gap-2 sm:hidden">
                  <button
                    type="button"
                    onClick={() => openActionForm('visit')}
                    className="px-4 py-2 text-xs font-medium bg-[#1E2923] text-white rounded-lg"
                  >
                    Schedule a Visit
                  </button>
                  <button
                    type="button"
                    onClick={() => openActionForm('enquiry')}
                    className="px-4 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg"
                  >
                    Enquire Now
                  </button>
                </div>
              </div>
            </div>

            {/* Key Specifications Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-6 gap-x-8 border-b border-[#E5E0D8] pb-8">
              <div>
                <div className="text-xs text-[#6B6862]">Configuration</div>
                <div className="text-sm font-medium text-[#18181B] pt-1 tabular-nums">
                  {property.bhk} BHK · {property.bathrooms} Bathrooms
                </div>
              </div>
              <div>
                <div className="text-xs text-[#6B6862]">Carpet Area</div>
                <div className="text-sm font-medium text-[#18181B] pt-1 tabular-nums">
                  {formatArea(property.carpetArea)}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#6B6862]">Built-up Area</div>
                <div className="text-sm font-medium text-[#18181B] pt-1 tabular-nums">
                  {formatArea(property.builtUpArea)}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#6B6862]">Floor</div>
                <div className="text-sm font-medium text-[#18181B] pt-1">
                  {property.floorInfo}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#6B6862]">Parking</div>
                <div className="text-sm font-medium text-[#18181B] pt-1">
                  {property.parkingDetails}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#6B6862]">Possession</div>
                <div className="text-sm font-medium text-[#18181B] pt-1">
                  {property.possessionStatus}
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-3">
              <h2 className="font-display text-2xl font-medium text-[#18181B]">
                Architectural Overview
              </h2>
              <p className="text-sm text-[#3F3F46] leading-relaxed whitespace-pre-line">
                {property.description || 'Detailed architectural specification available upon enquiry.'}
              </p>
            </div>

            {/* Amenities */}
            {property.amenities && property.amenities.length > 0 && (
              <div className="space-y-4 border-t border-[#E5E0D8] pt-8">
                <h2 className="font-display text-2xl font-medium text-[#18181B]">
                  Amenities & Provisions
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {property.amenities.map((item) => (
                    <div
                      key={item}
                      className="flex items-center gap-2.5 text-sm text-[#18181B] py-1.5 border-b border-[#EFECE6]"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1E2923]" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Financing Estimator for Purchase Listings */}
            {property.listingIntent === 'buy' && property.price > 0 && (
              <div className="border-t border-[#E5E0D8] pt-8">
                <EmiCalculator propertyPrice={property.price} />
              </div>
            )}

            {/* Location Map */}
            <div className="space-y-4 border-t border-[#E5E0D8] pt-8">
              <h2 className="font-display text-2xl font-medium text-[#18181B]">
                Location & Neighbourhood
              </h2>
              <LocationMap
                title={property.title}
                address={property.address}
                city={property.city}
                locality={property.locality}
                lat={property.coordinates?.lat}
                lng={property.coordinates?.lng}
              />
            </div>
          </div>

          {/* Right Column: Sticky Schedule Visit & Enquiry Module */}
          <aside id="property-action-panel" className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="border border-[#E5E0D8] rounded-xl bg-[#F7F5F2] p-6 sm:p-7 space-y-5">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#6B6862]">Direct Advisory Desk</p>
                <h2 className="font-display text-2xl font-medium text-[#18181B]">
                  Interested in this residence?
                </h2>
              </div>

              {/* Two Prominent Action Tabs */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#EFECE6] rounded-lg">
                <button
                  type="button"
                  onClick={() => setMode('visit')}
                  className={`py-2.5 px-3 text-xs font-medium rounded-md transition-colors ${
                    mode === 'visit'
                      ? 'bg-[#1E2923] text-white'
                      : 'text-[#18181B] hover:bg-white/70'
                  }`}
                >
                  Schedule a Visit
                </button>
                <button
                  type="button"
                  onClick={() => setMode('enquiry')}
                  className={`py-2.5 px-3 text-xs font-medium rounded-md transition-colors ${
                    mode === 'enquiry'
                      ? 'bg-[#1E2923] text-white'
                      : 'text-[#18181B] hover:bg-white/70'
                  }`}
                >
                  Enquire Now
                </button>
              </div>

              {submittedState ? (
                <div className="bg-white border border-[#E5E0D8] rounded-xl p-6 text-center space-y-3">
                  <CheckCircle2 className="w-8 h-8 text-[#1E2923] mx-auto" />
                  <h3 className="font-display text-2xl font-medium text-[#18181B]">
                    {submittedState.hasVisit ? 'Visit Request Confirmed' : 'Enquiry Submitted'}
                  </h3>
                  <p className="text-xs text-[#52525B] leading-relaxed">
                    {submittedState.deduplicated
                      ? 'We updated your existing active enquiry for this residence so our advisor has your latest preference without duplicate records.'
                      : 'Your request has been logged with our advisory desk. You can track status updates in your client account.'}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    {user && (
                      <Link
                        to="/account"
                        className="px-4 py-2 text-xs font-medium bg-[#1E2923] text-white rounded-lg"
                      >
                        View in My Account
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => setSubmittedState(null)}
                      className="px-4 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg"
                    >
                      Update Details
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleEnquirySubmit} className="space-y-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-[#52525B]">Full Name</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                      className="w-full h-10 px-3 text-sm bg-white border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[#52525B]">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98..."
                        className="w-full h-10 px-3 text-sm bg-white border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[#52525B]">
                        Email Address <span className="text-[#6B6862] font-normal">(optional)</span>
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="w-full h-10 px-3 text-sm bg-white border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[#52525B]">
                        Preferred Visit Date {mode === 'enquiry' && '(Optional)'}
                      </label>
                      <input
                        type="date"
                        required={mode === 'visit'}
                        min={new Date().toISOString().split('T')[0]}
                        value={preferredDate}
                        onChange={(e) => setPreferredDate(e.target.value)}
                        className="w-full h-10 px-3 text-sm bg-white border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[#52525B]">
                        Preferred Time
                      </label>
                      <select
                        value={preferredTime}
                        onChange={(e) => setPreferredTime(e.target.value)}
                        className="w-full h-10 px-3 text-sm bg-white border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                      >
                        {VISIT_TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-[#52525B]">
                      Additional Requirements
                    </label>
                    <textarea
                      rows={3}
                      value={requirements}
                      onChange={(e) => setRequirements(e.target.value)}
                      placeholder="Financing timeline, floor preference, or questions about the property..."
                      className="w-full p-3 text-sm bg-white border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                    />
                  </div>

                  {submitError && <p className="text-xs text-[#B91C1C]">{submitError}</p>}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 px-4 bg-[#1E2923] text-white text-sm font-medium rounded-lg hover:bg-[#2C3A32] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>
                      {submitting
                        ? 'Submitting...'
                        : mode === 'visit'
                        ? 'Confirm Private Visit Request'
                        : 'Submit Property Enquiry'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </aside>
        </div>

        {/* Similar Properties */}
        {similar.length > 0 && (
          <section className="border-t border-[#E5E0D8] pt-14 pb-10 space-y-8">
            <h2 className="font-display text-3xl font-medium text-[#18181B]">
              Similar Residences
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {similar.map((item) => (
                <PropertyCard key={item.id} property={item} />
              ))}
            </div>
          </section>
        )}
      </div>

      <CustomerAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultName={fullName}
        defaultPhone={phone}
        defaultEmail={email}
        onAuthenticated={submitEnquiryWithUser}
      />
    </div>
  );
}
