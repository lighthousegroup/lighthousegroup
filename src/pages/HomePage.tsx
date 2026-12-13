import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Search, CheckCircle2, Building2 } from 'lucide-react';
import {
  fetchCityCounts,
  fetchPublicProperties,
  submitEnquiryOrVisit,
} from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import type { Property } from '../types';
import { PropertyCard } from '../components/PropertyCard';
import { INDIAN_CITIES, PROPERTY_TYPES } from '../utils/format';

const BUDGET_RANGES = [
  { label: 'Any Budget', min: '', max: '' },
  { label: 'Up to ₹1.5 Cr', min: '', max: '15000000' },
  { label: '₹1.5 Cr – ₹3 Cr', min: '15000000', max: '30000000' },
  { label: '₹3 Cr – ₹6 Cr', min: '30000000', max: '60000000' },
  { label: '₹6 Cr+', min: '60000000', max: '' },
];

const FEATURED_LOCATIONS = [
  { city: 'Bengaluru', areas: 'Indiranagar, Sadashivanagar, Koramangala' },
  { city: 'Mumbai', areas: 'Bandra West, Worli, Malabar Hill' },
  { city: 'Delhi NCR', areas: 'Vasant Vihar, Golf Course Road, Panchsheel' },
  { city: 'Hyderabad', areas: 'Jubilee Hills, Banjara Hills, Kokapet' },
  { city: 'Pune', areas: 'Koregaon Park, Kalyani Nagar, Boat Club' },
  { city: 'Goa', areas: 'Assagao, Siolim, Dona Paula' },
];

export function HomePage() {
  const navigate = useNavigate();
  const { user, signInWithGoogle } = useAuth();

  const [locationQuery, setLocationQuery] = useState('');
  const [propertyType, setPropertyType] = useState('All');
  const [budgetIdx, setBudgetIdx] = useState(0);
  const [bhk, setBhk] = useState('All');

  const [featured, setFeatured] = useState<Property[]>([]);
  const [loadingFeatured, setLoadingFeatured] = useState(true);
  const [cityCounts, setCityCounts] = useState<Record<string, number>>({});

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactSuccess, setContactSuccess] = useState(false);
  const [contactError, setContactError] = useState('');

  useEffect(() => {
    if (user) {
      setContactName((p) => p || user.name);
      setContactPhone((p) => p || user.phone);
      setContactEmail((p) => p || user.email);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [featuredProps, counts] = await Promise.all([
          fetchPublicProperties({ featured: true }),
          fetchCityCounts(),
        ]);
        if (active) {
          setFeatured(featuredProps.slice(0, 6));
          setCityCounts(counts);
        }
      } catch {
        // Keep empty gracefully
      } finally {
        if (active) setLoadingFeatured(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  function handleHeroSearch(e: FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    params.set('intent', 'buy');
    if (locationQuery.trim()) params.set('search', locationQuery.trim());
    if (propertyType !== 'All') params.set('propertyType', propertyType);
    const budget = BUDGET_RANGES[budgetIdx];
    if (budget?.min) params.set('minPrice', budget.min);
    if (budget?.max) params.set('maxPrice', budget.max);
    if (bhk !== 'All') params.set('bhk', bhk);
    navigate(`/properties?${params.toString()}`);
  }

  async function handleContactSubmit(e: FormEvent) {
    e.preventDefault();
    setContactError('');
    setContactSubmitting(true);
    try {
      const activeUser = user || (await signInWithGoogle());
      await submitEnquiryOrVisit({
        customerId: activeUser.id,
        fullName: contactName || activeUser.name,
        phone: contactPhone || activeUser.phone || '+91',
        email: contactEmail || activeUser.email,
        requirements: contactMessage,
        source: 'general_contact',
      });
      setContactSuccess(true);
      setContactMessage('');
    } catch (err) {
      setContactError(err instanceof Error ? err.message : 'Unable to submit enquiry.');
    } finally {
      setContactSubmitting(false);
    }
  }

  return (
    <div className="bg-white text-[#18181B]">
      {/* Hero Section */}
      <section className="relative min-h-[600px] lg:min-h-[680px] flex items-end pb-14 pt-24 overflow-hidden bg-[#18181B]">
        <img
          src="/src/assets/images/hero_aangan_residence_1797146230513.jpg"
          alt="Sunlit modern Indian residence with teak wood louvers and indoor verandah"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/25" />

        <div className="relative z-10 max-w-7xl mx-auto px-6 w-full space-y-8">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-2xl space-y-4"
          >
            <p className="text-xs font-medium text-[#E4E4E7] tracking-wider">
              Lighthouse Group · Residential Advisory
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-medium text-white leading-[1.08] tracking-tight">
              Find a place you'll love to call home.
            </h1>
            <p className="text-base sm:text-lg text-[#E4E4E7] leading-relaxed max-w-xl">
              Curated residences across India’s finest neighbourhoods—verified for architectural clarity, legal title integrity, and calm everyday living.
            </p>
          </motion.div>

          {/* Search Bar */}
          <form
            onSubmit={handleHeroSearch}
            className="bg-white border border-[#E5E0D8] rounded-xl p-3 sm:p-4 shadow-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
          >
            <div className="lg:col-span-4 space-y-1">
              <label className="block text-xs font-medium text-[#6B6862] px-1">
                Location or City
              </label>
              <input
                type="text"
                list="indian-cities-list"
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
                placeholder="City, locality, or project"
                className="w-full h-11 px-3 text-sm text-[#18181B] bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
              />
              <datalist id="indian-cities-list">
                {INDIAN_CITIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div className="lg:col-span-2 space-y-1">
              <label className="block text-xs font-medium text-[#6B6862] px-1">
                Property Type
              </label>
              <select
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value)}
                className="w-full h-11 px-3 text-sm text-[#18181B] bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
              >
                <option value="All">All Types</option>
                {PROPERTY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2 space-y-1">
              <label className="block text-xs font-medium text-[#6B6862] px-1">
                Budget
              </label>
              <select
                value={budgetIdx}
                onChange={(e) => setBudgetIdx(Number(e.target.value))}
                className="w-full h-11 px-3 text-sm text-[#18181B] bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
              >
                {BUDGET_RANGES.map((b, i) => (
                  <option key={b.label} value={i}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2 space-y-1">
              <label className="block text-xs font-medium text-[#6B6862] px-1">
                Bedrooms
              </label>
              <select
                value={bhk}
                onChange={(e) => setBhk(e.target.value)}
                className="w-full h-11 px-3 text-sm text-[#18181B] bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
              >
                <option value="All">Any BHK</option>
                <option value="1">1 BHK</option>
                <option value="2">2 BHK</option>
                <option value="3">3 BHK</option>
                <option value="4">4 BHK</option>
                <option value="5+">5+ BHK</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <button
                type="submit"
                className="w-full h-11 px-5 bg-[#1E2923] text-white text-sm font-medium rounded-lg hover:bg-[#2C3A32] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Search className="w-4 h-4" />
                <span>Search</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Featured Properties */}
      <section className="max-w-7xl mx-auto px-6 py-20 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#EFECE6] pb-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#6B6862] tracking-wider">Curated Portfolio</p>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#18181B]">
              Featured Residences
            </h2>
          </div>
          <Link
            to="/properties"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#18181B] hover:text-[#1E2923] whitespace-nowrap shrink-0"
          >
            <span>Explore All Listings</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loadingFeatured ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3].map((n) => (
              <div key={n} className="border border-[#E5E0D8] rounded-xl overflow-hidden bg-white">
                <div className="aspect-[4/3] bg-[#F7F5F2] animate-pulse" />
                <div className="p-6 space-y-3">
                  <div className="h-4 w-1/3 bg-[#EFECE6] rounded animate-pulse" />
                  <div className="h-6 w-3/4 bg-[#EFECE6] rounded animate-pulse" />
                  <div className="h-4 w-1/2 bg-[#EFECE6] rounded animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : featured.length === 0 ? (
          <div className="border border-[#E5E0D8] rounded-xl bg-[#F7F5F2] p-10 sm:p-14 text-center space-y-4">
            <Building2 className="w-8 h-8 mx-auto text-[#6B6862] stroke-[1.5]" />
            <div className="space-y-2 max-w-lg mx-auto">
              <h3 className="font-display text-2xl font-medium text-[#18181B]">
                Portfolio Ready for Verified Listings
              </h3>
              <p className="text-sm text-[#52525B] leading-relaxed">
                No curated residences have been published yet. Administrators can add verified listings from the Admin Desk, or homeowners can submit a property for review.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/admin"
                className="px-5 py-2.5 text-sm font-medium bg-[#18181B] text-white rounded-lg hover:bg-[#B91C1C] transition-colors"
              >
                Add Properties in Admin Portal
              </Link>
              <Link
                to="/sell"
                className="px-5 py-2.5 text-sm font-medium bg-white border border-[#E5E0D8] text-[#18181B] rounded-lg hover:bg-[#EFECE6] transition-colors"
              >
                Submit a Property
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {featured.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        )}
      </section>

      {/* Explore by Location */}
      <section className="bg-[#F7F5F2] border-y border-[#E5E0D8] py-20">
        <div className="max-w-7xl mx-auto px-6 space-y-10">
          <div className="max-w-xl space-y-2">
            <p className="text-xs font-medium text-[#6B6862] tracking-wider">Locations</p>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#18181B]">
              Explore properties by city
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURED_LOCATIONS.map((loc) => {
              const count = cityCounts[loc.city] || 0;
              return (
                <Link
                  key={loc.city}
                  to={`/properties?city=${encodeURIComponent(loc.city)}`}
                  className="group bg-white border border-[#E5E0D8] rounded-xl p-6 flex items-center justify-between gap-4 hover:border-[#1E2923] transition-colors"
                >
                  <div className="space-y-1">
                    <h3 className="font-display text-2xl font-medium text-[#18181B]">
                      {loc.city}
                    </h3>
                    <p className="text-xs text-[#6B6862]">{loc.areas}</p>
                    <p className="text-xs font-medium text-[#1E2923] pt-1 tabular-nums">
                      {count} {count === 1 ? 'Active Listing' : 'Active Listings'}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#6B6862] group-hover:text-[#18181B] group-hover:translate-x-0.5 transition-all shrink-0" />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works & Why Choose Us */}
      <section className="max-w-7xl mx-auto px-6 py-20 space-y-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 space-y-8 flex flex-col justify-center">
            <div className="space-y-3">
              <p className="text-xs font-medium text-[#6B6862] tracking-wider">How It Works</p>
              <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#18181B]">
                A calm, transparent path to homeownership
              </h2>
              <p className="text-sm text-[#52525B] leading-relaxed max-w-lg">
                We replace fragmented broker chains with direct architectural due diligence, coordinated private viewings, and end-to-end transaction support.
              </p>
            </div>

            <div className="divide-y divide-[#E5E0D8] border-y border-[#E5E0D8]">
              <div className="py-5 space-y-1.5">
                <h3 className="text-base font-semibold text-[#18181B]">
                  01. Verified Property Discovery
                </h3>
                <p className="text-sm text-[#52525B]">
                  Every home undergoes title inspection, RERA verification, and measured carpet-area checks before appearing in our catalogue.
                </p>
              </div>
              <div className="py-5 space-y-1.5">
                <h3 className="text-base font-semibold text-[#18181B]">
                  02. Dedicated Viewing Coordination
                </h3>
                <p className="text-sm text-[#52525B]">
                  Schedule private visits online. A dedicated neighbourhood advisor walks you through floor orientation, light, and building governance.
                </p>
              </div>
              <div className="py-5 space-y-1.5">
                <h3 className="text-base font-semibold text-[#18181B]">
                  03. Direct Negotiation & Closure
                </h3>
                <p className="text-sm text-[#52525B]">
                  Track every enquiry, viewing note, and documentation milestone directly from your client account through registration.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-4">
            <div className="rounded-xl overflow-hidden border border-[#E5E0D8] bg-[#F7F5F2] aspect-[3/4]">
              <img
                src="/src/assets/images/editorial_living_pavilion_1797146230075.jpg"
                alt="Double-height luxury Indian penthouse living room"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="rounded-xl overflow-hidden border border-[#E5E0D8] bg-[#F7F5F2] aspect-[3/4] mt-8">
              <img
                src="/src/assets/images/editorial_interior_craft_1797146231001.jpg"
                alt="Sculpted travertine staircase with oak handrail"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Why Choose Us */}
        <div className="border-t border-[#E5E0D8] pt-16 grid grid-cols-1 md:grid-cols-3 gap-10">
          <div className="space-y-2">
            <h3 className="font-display text-2xl font-medium text-[#18181B]">
              True Carpet-Area Clarity
            </h3>
            <p className="text-sm text-[#52525B] leading-relaxed">
              Every listing discloses exact RERA carpet area alongside built-up dimensions, floor plans, and parking allocations without inflated metrics.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="font-display text-2xl font-medium text-[#18181B]">
              Single-Point Advisory Desk
            </h3>
            <p className="text-sm text-[#52525B] leading-relaxed">
              Your enquiries and viewing requests route directly into one unified property desk—no duplicate calls or unverified third-party handoffs.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="font-display text-2xl font-medium text-[#18181B]">
              Direct Owner Mandate Network
            </h3>
            <p className="text-sm text-[#52525B] leading-relaxed">
              Homeowners can submit properties directly for architectural photography, fair market valuation, and curated buyer introductions.
            </p>
          </div>
        </div>
      </section>

      {/* Sell Your Property CTA */}
      <section className="bg-[#EFECE6] border-y border-[#E5E0D8] py-20">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-[#E5E0D8] aspect-[4/3] bg-white">
            <img
              src="/src/assets/images/editorial_courtyard_villa_1797146230972.jpg"
              alt="Contemporary sandstone courtyard villa at dusk"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-medium text-[#6B6862] tracking-wider">For Homeowners</p>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#18181B]">
              Thinking of selling your home?
            </h2>
            <p className="text-sm text-[#52525B] leading-relaxed max-w-lg">
              Submit your property details and photographs directly to our valuation and advisory desk. Approved homes receive curated editorial presentation and qualified buyer viewings.
            </p>
            <div>
              <Link
                to="/sell"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#1E2923] text-white text-sm font-medium rounded-lg hover:bg-[#2C3A32] transition-colors"
              >
                <span>List Your Property</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Client Perspectives */}
      <section className="max-w-7xl mx-auto px-6 py-20 space-y-10">
        <div className="max-w-xl space-y-2">
          <p className="text-xs font-medium text-[#6B6862] tracking-wider">Client Perspectives</p>
          <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#18181B]">
            Trusted by discerning buyers and owners
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
          <blockquote className="border border-[#E5E0D8] rounded-xl p-7 bg-white flex flex-col justify-between gap-6">
            <p className="text-sm text-[#18181B] leading-relaxed">
              “Every document and floor specification was verified before our first visit in Indiranagar. The viewing took twenty minutes and closing was seamless.”
            </p>
            <footer className="text-xs text-[#6B6862] pt-4 border-t border-[#EFECE6]">
              <span className="font-medium text-[#18181B] block">Raghavendra & Meera Rao</span>
              <span>Homebuyers · Bengaluru</span>
            </footer>
          </blockquote>

          <blockquote className="border border-[#E5E0D8] rounded-xl p-7 bg-white flex flex-col justify-between gap-6">
            <p className="text-sm text-[#18181B] leading-relaxed">
              “Instead of dozens of broker calls, Lighthouse Group brought three genuinely qualified families to our Bandra apartment and handled all scheduling cleanly.”
            </p>
            <footer className="text-xs text-[#6B6862] pt-4 border-t border-[#EFECE6]">
              <span className="font-medium text-[#18181B] block">Ananya Deshmukh</span>
              <span>Property Seller · Mumbai</span>
            </footer>
          </blockquote>

          <blockquote className="border border-[#E5E0D8] rounded-xl p-7 bg-white flex flex-col justify-between gap-6">
            <p className="text-sm text-[#18181B] leading-relaxed">
              “Being able to track our enquiry status, saved homes, and visit confirmations in one place felt refreshingly calm and transparent.”
            </p>
            <footer className="text-xs text-[#6B6862] pt-4 border-t border-[#EFECE6]">
              <span className="font-medium text-[#18181B] block">Vikramaditya Kapoor</span>
              <span>Homebuyer · New Delhi</span>
            </footer>
          </blockquote>
        </div>
      </section>

      {/* Contact Section */}
      <section className="border-t border-[#E5E0D8] bg-[#F7F5F2] py-20">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-medium text-[#6B6862] tracking-wider">Advisory Desk</p>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#18181B]">
              Speak with a residential advisor
            </h2>
            <p className="text-sm text-[#52525B] leading-relaxed">
              Share your neighbourhood preferences, timeline, or questions about selling a residence. Your request goes directly to our internal advisory desk.
            </p>
            <div className="pt-4 space-y-1 text-sm text-[#52525B]">
              <p className="font-medium text-[#18181B]">Lighthouse Group Private Client Desk</p>
              <p>advisory@lighthousegroup.in</p>
              <p>Monday – Sunday · 9:30 AM – 7:30 PM IST</p>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E5E0D8] rounded-xl p-6 sm:p-8">
            {contactSuccess ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="w-8 h-8 text-[#1E2923] mx-auto" />
                <h3 className="font-display text-2xl font-medium text-[#18181B]">
                  Enquiry Received
                </h3>
                <p className="text-sm text-[#52525B] max-w-md mx-auto">
                  Thank you. Our advisory team has logged your request and will reach out shortly.
                </p>
                <button
                  type="button"
                  onClick={() => setContactSuccess(false)}
                  className="mt-2 px-4 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg hover:bg-[#F7F5F2]"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-[#52525B]">Full Name</label>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-[#52525B]">Phone Number</label>
                    <input
                      type="tel"
                      required
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="+91 98..."
                      className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Email Address</label>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">How can we help?</label>
                  <textarea
                    rows={3}
                    required
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    placeholder="Preferred cities, configuration, or property advisory needs..."
                    className="w-full p-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                  />
                </div>
                {contactError && <p className="text-xs text-[#B91C1C]">{contactError}</p>}
                <button
                  type="submit"
                  disabled={contactSubmitting}
                  className="px-6 py-3 bg-[#1E2923] text-white text-sm font-medium rounded-lg hover:bg-[#2C3A32] transition-colors disabled:opacity-60"
                >
                  {contactSubmitting ? 'Submitting...' : 'Send Message'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
