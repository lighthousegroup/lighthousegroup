import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LayoutGrid, List, SlidersHorizontal, X, Building2 } from 'lucide-react';
import { fetchPublicProperties } from '../lib/firestoreService';
import type { Property } from '../types';
import { PropertyCard } from '../components/PropertyCard';
import {
  INDIAN_CITIES,
  POSSESSION_STATUSES,
  PROPERTY_TYPES,
  RENTAL_ENABLED,
} from '../utils/format';

export function PropertiesPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  const [intent, setIntent] = useState<'all' | 'buy' | 'rent'>(
    (searchParams.get('intent') as 'buy' | 'rent') || 'all'
  );
  const [search, setSearch] = useState(searchParams.get('search') || searchParams.get('city') || '');
  const [cityFilter, setCityFilter] = useState(searchParams.get('city') || '');
  const [propertyType, setPropertyType] = useState(searchParams.get('propertyType') || 'All');
  const [bhk, setBhk] = useState(searchParams.get('bhk') || 'All');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [minCarpetArea, setMinCarpetArea] = useState(searchParams.get('minCarpetArea') || '');
  const [possessionStatus, setPossessionStatus] = useState(searchParams.get('possessionStatus') || 'All');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');

  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Sync URL intent/city changes from Navbar links
  useEffect(() => {
    const urlIntent = searchParams.get('intent');
    if (urlIntent === 'buy' || urlIntent === 'rent') {
      setIntent(urlIntent);
    }
    const urlCity = searchParams.get('city');
    if (urlCity !== null) {
      setCityFilter(urlCity);
      setSearch(urlCity);
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    async function fetchListings() {
      setLoading(true);
      setError('');
      try {
        const results = await fetchPublicProperties({
          intent: intent !== 'all' ? intent : undefined,
          search: search.trim() || undefined,
          city: cityFilter && !search.trim() ? cityFilter : undefined,
          propertyType: propertyType !== 'All' ? propertyType : undefined,
          bhk: bhk !== 'All' ? bhk : undefined,
          minPrice: minPrice || undefined,
          maxPrice: maxPrice || undefined,
          minCarpetArea: minCarpetArea || undefined,
          possessionStatus: possessionStatus !== 'All' ? possessionStatus : undefined,
          sort,
        });
        if (active) setProperties(results);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load properties.');
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchListings();
    return () => {
      active = false;
    };
  }, [intent, search, cityFilter, propertyType, bhk, minPrice, maxPrice, minCarpetArea, possessionStatus, sort]);

  function resetFilters() {
    setIntent('all');
    setSearch('');
    setCityFilter('');
    setPropertyType('All');
    setBhk('All');
    setMinPrice('');
    setMaxPrice('');
    setMinCarpetArea('');
    setPossessionStatus('All');
    setSort('newest');
    setSearchParams({});
  }

  const filterPanel = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[#18181B]">Filters</h2>
        <button
          type="button"
          onClick={resetFilters}
          className="text-xs font-medium text-[#6B6862] hover:text-[#18181B]"
        >
          Reset all
        </button>
      </div>

      {RENTAL_ENABLED && (
        <div className="space-y-2">
          <label className="block text-xs font-medium text-[#6B6862]">Listing Mode</label>
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg">
            {(['all', 'buy', 'rent'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setIntent(m)}
                className={`py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                  intent === m
                    ? 'bg-white text-[#18181B] shadow-xs'
                    : 'text-[#6B6862] hover:text-[#18181B]'
                }`}
              >
                {m === 'all' ? 'All' : m}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-[#6B6862]">
          City, Locality, or Project
        </label>
        <input
          type="text"
          list="discovery-cities"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setCityFilter('');
          }}
          placeholder="Search Bengaluru, Bandra..."
          className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
        />
        <datalist id="discovery-cities">
          {INDIAN_CITIES.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-[#6B6862]">Price Range (INR)</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Min ₹"
            className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
          />
          <input
            type="number"
            min="0"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max ₹"
            className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-[#6B6862]">Bedrooms (BHK)</label>
        <div className="flex flex-wrap gap-1.5">
          {['All', '1', '2', '3', '4', '5+'].map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setBhk(val)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                bhk === val
                  ? 'bg-[#1E2923] text-white border-[#1E2923]'
                  : 'bg-white text-[#52525B] border-[#E5E0D8] hover:border-[#18181B]'
              }`}
            >
              {val === 'All' ? 'Any' : `${val} BHK`}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-[#6B6862]">Property Type</label>
        <select
          value={propertyType}
          onChange={(e) => setPropertyType(e.target.value)}
          className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
        >
          <option value="All">All Property Types</option>
          {PROPERTY_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-[#6B6862]">
          Min Carpet Area (sq.ft.)
        </label>
        <input
          type="number"
          min="0"
          value={minCarpetArea}
          onChange={(e) => setMinCarpetArea(e.target.value)}
          placeholder="e.g. 1200"
          className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-[#6B6862]">Possession Status</label>
        <select
          value={possessionStatus}
          onChange={(e) => setPossessionStatus(e.target.value)}
          className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
        >
          <option value="All">All Statuses</option>
          {POSSESSION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F5F2]">
      <div className="bg-white border-b border-[#E5E0D8]">
        <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#6B6862] tracking-wider">Property Discovery</p>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#18181B]">
              Curated Homes Across India
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowFiltersMobile(true)}
              className="lg:hidden inline-flex items-center gap-2 h-10 px-4 text-xs font-medium bg-white border border-[#E5E0D8] rounded-lg"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Filters</span>
            </button>

            <select
              aria-label="Sort properties"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="h-10 px-3 text-xs font-medium bg-white border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
            >
              <option value="newest">Sort: Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>

            <div className="flex items-center p-1 bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'grid' ? 'bg-white text-[#18181B] shadow-xs' : 'text-[#6B6862]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'list' ? 'bg-white text-[#18181B] shadow-xs' : 'text-[#6B6862]'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3 bg-white border border-[#E5E0D8] rounded-xl p-6 sticky top-24">
          {filterPanel}
        </aside>

        {/* Mobile Filters Drawer */}
        {showFiltersMobile && (
          <div className="fixed inset-0 z-50 bg-black/40 lg:hidden flex justify-end">
            <div className="w-full max-w-sm bg-white h-full overflow-y-auto p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-4">
                <span className="font-medium text-[#18181B]">Refine Search</span>
                <button
                  type="button"
                  onClick={() => setShowFiltersMobile(false)}
                  className="p-1.5 rounded-lg hover:bg-[#F7F5F2]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {filterPanel}
              <button
                type="button"
                onClick={() => setShowFiltersMobile(false)}
                className="w-full py-3 bg-[#1E2923] text-white text-sm font-medium rounded-lg"
              >
                Apply Filters
              </button>
            </div>
          </div>
        )}

        {/* Listings Viewport */}
        <main className="lg:col-span-9 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B6862]">
            <span className="tabular-nums">
              {loading
                ? 'Loading residences...'
                : `${properties.length} ${properties.length === 1 ? 'residence' : 'residences'} found`}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              {search.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCityFilter('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#E5E0D8] rounded-md text-[#18181B] hover:border-[#18181B]"
                >
                  <span>Location: {search}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {propertyType !== 'All' && (
                <button
                  type="button"
                  onClick={() => setPropertyType('All')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#E5E0D8] rounded-md text-[#18181B] hover:border-[#18181B]"
                >
                  <span>Type: {propertyType}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {bhk !== 'All' && (
                <button
                  type="button"
                  onClick={() => setBhk('All')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#E5E0D8] rounded-md text-[#18181B] hover:border-[#18181B]"
                >
                  <span>{bhk} BHK</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {possessionStatus !== 'All' && (
                <button
                  type="button"
                  onClick={() => setPossessionStatus('All')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#E5E0D8] rounded-md text-[#18181B] hover:border-[#18181B]"
                >
                  <span>{possessionStatus}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {error && (
            <div className="border border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B] rounded-xl p-4 text-sm">
              {error}
            </div>
          )}

          {loading ? (
            <div
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 md:grid-cols-2 gap-6'
                  : 'space-y-5'
              }
            >
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="bg-white border border-[#E5E0D8] rounded-xl overflow-hidden">
                  <div className="aspect-[4/3] bg-[#EFECE6] animate-pulse" />
                  <div className="p-6 space-y-3">
                    <div className="h-4 w-1/3 bg-[#EFECE6] rounded animate-pulse" />
                    <div className="h-6 w-2/3 bg-[#EFECE6] rounded animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : properties.length === 0 ? (
            <div className="bg-white border border-[#E5E0D8] rounded-xl p-12 text-center space-y-4">
              <Building2 className="w-8 h-8 mx-auto text-[#6B6862] stroke-[1.5]" />
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="font-display text-2xl font-medium text-[#18181B]">
                  No matching residences
                </h3>
                <p className="text-sm text-[#52525B]">
                  Try broadening your filters, or submit a custom requirement to our advisory desk.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 text-xs font-medium bg-[#1E2923] text-white rounded-lg"
                >
                  Reset All Filters
                </button>
                <Link
                  to="/contact"
                  className="px-4 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg hover:bg-[#F7F5F2]"
                >
                  Request Advisory Search
                </Link>
              </div>
            </div>
          ) : (
            <div
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 md:grid-cols-2 gap-6'
                  : 'space-y-5'
              }
            >
              {properties.map((property) => (
                <PropertyCard key={property.id} property={property} layout={viewMode} />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
