import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { submitSellerProperty } from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import { ImageUploader } from '../components/ImageUploader';
import { CustomerAuthModal } from '../components/CustomerAuthPanel';
import type { PublicUser } from '../types';
import { INDIAN_CITIES, PROPERTY_TYPES, formatINR } from '../utils/format';

export function SellPropertyPage() {
  const { user } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [locality, setLocality] = useState('');
  const [address, setAddress] = useState('');
  const [propertyType, setPropertyType] = useState('Apartment');
  const [bhk, setBhk] = useState('3');
  const [propertySize, setPropertySize] = useState('');
  const [expectedPrice, setExpectedPrice] = useState('');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<string[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<{
    submissionId: string;
    enquiryId: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setOwnerName((prev) => prev || user.name);
      setPhone((prev) => prev || user.phone);
      setEmail((prev) => prev || user.email);
      if (user.city) setCity(user.city);
    }
  }, [user]);

  async function submitSellerWithUser(activeUser: PublicUser) {
    setError('');
    setSubmitting(true);
    try {
      const res = await submitSellerProperty({
        userId: activeUser.id,
        ownerName: ownerName || activeUser.name,
        phone: phone || activeUser.phone || '+91',
        email: email || activeUser.email,
        city,
        locality,
        address,
        propertyType: propertyType as import('../types').PropertyType,
        bhk: Number(bhk),
        propertySize: Number(propertySize),
        expectedPrice: Number(expectedPrice),
        description,
        images,
      });
      setConfirmation({
        submissionId: res.submissionId,
        enquiryId: res.enquiryId,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit property.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    await submitSellerWithUser(user);
  }

  return (
    <div className="bg-[#F7F5F2] min-h-screen">
      <section className="bg-white border-b border-[#E5E0D8]">
        <div className="max-w-7xl mx-auto px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-medium text-[#6B6862] tracking-wider">For Homeowners</p>
            <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#18181B] leading-tight">
              Present your residence to verified buyers
            </h1>
            <p className="text-sm sm:text-base text-[#52525B] leading-relaxed max-w-xl">
              Share your property specifications and photographs directly with our advisory desk. Once reviewed, your home can be published directly into our curated catalogue with coordinated private viewings.
            </p>
          </div>
          <div className="lg:col-span-5 rounded-xl overflow-hidden border border-[#E5E0D8] aspect-[4/3] bg-[#EFECE6]">
            <img
              src="/src/assets/images/editorial_courtyard_villa_1797146230972.jpg"
              alt="Courtyard residential architecture"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-6 py-14">
        {confirmation ? (
          <div className="bg-white border border-[#E5E0D8] rounded-xl p-8 sm:p-12 text-center space-y-5">
            <CheckCircle2 className="w-10 h-10 text-[#1E2923] mx-auto" />
            <div className="space-y-2">
              <h2 className="font-display text-3xl font-medium text-[#18181B]">
                Property Submission Received
              </h2>
              <p className="text-sm text-[#52525B] max-w-lg mx-auto">
                Your residence details and photographs have been recorded and an advisory enquiry has been opened for review.
              </p>
            </div>
            <div className="inline-block border border-[#E5E0D8] bg-[#F7F5F2] rounded-lg px-5 py-3 text-xs text-[#52525B] tabular-nums">
              Submission Reference: <span className="font-mono text-[#18181B]">{confirmation.submissionId.slice(0, 8).toUpperCase()}</span>
            </div>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                to="/properties"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#1E2923] text-white rounded-lg"
              >
                <span>Browse Marketplace</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setConfirmation(null);
                  setLocality('');
                  setAddress('');
                  setPropertySize('');
                  setExpectedPrice('');
                  setDescription('');
                  setImages([]);
                }}
                className="px-5 py-2.5 text-sm font-medium border border-[#E5E0D8] rounded-lg hover:bg-[#F7F5F2]"
              >
                Submit Another Property
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-[#E5E0D8] rounded-xl p-6 sm:p-10 space-y-8"
          >
            <div className="space-y-2 border-b border-[#EFECE6] pb-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-medium text-[#18181B]">
                    Owner & Contact Information
                  </h2>
                  <p className="text-xs text-[#6B6862]">
                    Our valuation desk uses these details solely to coordinate verification and buyer viewings.
                  </p>
                </div>
                {!user && (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="px-4 py-2 text-xs font-medium bg-[#1E2923] text-white rounded-lg hover:bg-[#2C3A32]"
                  >
                    Verify via Gmail or Phone to Prefill
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#52525B]">Owner Full Name</label>
                <input
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Full name"
                  className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#52525B]">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98..."
                  className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#52525B]">
                  Email Address <span className="text-[#6B6862] font-normal">(optional)</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@domain.com"
                  className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                />
              </div>
            </div>

            <div className="space-y-1 border-b border-[#EFECE6] pb-5 pt-2">
              <h2 className="font-display text-2xl font-medium text-[#18181B]">
                Property Specifications
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#52525B]">City</label>
                <input
                  type="text"
                  list="seller-cities"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                />
                <datalist id="seller-cities">
                  {INDIAN_CITIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#52525B]">Locality / Neighbourhood</label>
                <input
                  type="text"
                  required
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="e.g. Indiranagar, Bandra West"
                  className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#52525B]">Street Address / Building Name</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Building, street, or project name"
                className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#52525B]">Property Type</label>
                <select
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                >
                  {PROPERTY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#52525B]">BHK</label>
                <select
                  value={bhk}
                  onChange={(e) => setBhk(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n} BHK
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#52525B]">Size (sq.ft.)</label>
                <input
                  type="number"
                  min="100"
                  required
                  value={propertySize}
                  onChange={(e) => setPropertySize(e.target.value)}
                  placeholder="e.g. 2100"
                  className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#52525B]">
                  Expected Price (INR)
                </label>
                <input
                  type="number"
                  min="100000"
                  required
                  value={expectedPrice}
                  onChange={(e) => setExpectedPrice(e.target.value)}
                  placeholder="e.g. 28000000"
                  className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                />
                {Number(expectedPrice) > 0 && (
                  <p className="text-[11px] text-[#1E2923] tabular-nums">
                    {formatINR(Number(expectedPrice))}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#52525B]">
                Property Description
              </label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Floor level, facing, natural light, renovations, parking bays, and society highlights..."
                className="w-full p-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
              />
            </div>

            <ImageUploader images={images} onChange={setImages} maxImages={10} />

            {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

            <div className="pt-2 flex items-center justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-7 py-3 bg-[#1E2923] text-white text-sm font-medium rounded-lg hover:bg-[#2C3A32] transition-colors disabled:opacity-60"
              >
                {submitting ? 'Submitting Property...' : 'Submit Property for Review'}
              </button>
            </div>
          </form>
        )}
      </section>

      <CustomerAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultName={ownerName}
        defaultPhone={phone}
        defaultEmail={email}
        onAuthenticated={async (activeUser) => {
          setOwnerName((p) => p || activeUser.name);
          setPhone((p) => p || activeUser.phone);
          setEmail((p) => p || activeUser.email);
          if (activeUser.city) setCity(activeUser.city);
          if (locality.trim() && description.trim() && propertySize && expectedPrice) {
            await submitSellerWithUser(activeUser);
          }
        }}
      />
    </div>
  );
}
