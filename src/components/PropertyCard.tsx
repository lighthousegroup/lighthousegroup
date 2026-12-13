import { useState, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Building2, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Property } from '../types';
import { formatArea, formatINR } from '../utils/format';

interface PropertyCardProps {
  property: Property;
  layout?: 'grid' | 'list';
}

export function PropertyCard({ property, layout = 'grid' }: PropertyCardProps) {
  const { user, favouriteIds, toggleFavourite } = useAuth();
  const navigate = useNavigate();
  const [imgError, setImgError] = useState(false);
  const [savingFav, setSavingFav] = useState(false);

  const isSaved = favouriteIds.includes(property.id);
  const coverImage = !imgError && property.images?.[0] ? property.images[0] : null;

  async function handleFavouriteClick(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate('/login?redirect=/properties');
      return;
    }
    setSavingFav(true);
    try {
      await toggleFavourite(property.id);
    } finally {
      setSavingFav(false);
    }
  }

  const isList = layout === 'list';

  return (
    <article
      className={`group bg-white border border-[#E5E0D8] rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm ${
        isList ? 'grid grid-cols-1 md:grid-cols-12' : 'flex flex-col'
      }`}
    >
      <Link
        to={`/properties/${property.id}`}
        className={`relative block bg-[#EFECE6] overflow-hidden ${
          isList ? 'md:col-span-5 aspect-[4/3] md:aspect-auto md:h-full min-h-[220px]' : 'aspect-[4/3]'
        }`}
      >
        {coverImage ? (
          <img
            src={coverImage}
            alt={property.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F7F5F2] to-[#E5E0D8] text-[#6B6862] p-6 text-center">
            <Building2 className="w-8 h-8 mb-2 stroke-[1.5]" />
            <span className="text-xs font-medium">{property.projectName || property.title}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleFavouriteClick}
          disabled={savingFav}
          aria-label={isSaved ? 'Remove from favourites' : 'Save to favourites'}
          className={`absolute top-3 right-3 w-9 h-9 rounded-lg flex items-center justify-center backdrop-blur-sm transition-colors ${
            isSaved
              ? 'bg-[#1E2923] text-white'
              : 'bg-white/90 text-[#18181B] hover:bg-white'
          }`}
        >
          <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
        </button>
      </Link>

      <div className={`p-6 flex flex-col justify-between gap-4 ${isList ? 'md:col-span-7' : 'flex-1'}`}>
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-[#6B6862]">
            <span>{property.propertyType}</span>
            <span aria-hidden="true">·</span>
            <span>{property.possessionStatus}</span>
            {property.listingStatus !== 'Active' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#18181B]">{property.listingStatus}</span>
              </>
            )}
          </div>

          <Link to={`/properties/${property.id}`} className="block">
            <h3 className="font-display text-2xl font-medium text-[#18181B] leading-snug group-hover:text-[#1E2923] transition-colors">
              {property.title}
            </h3>
          </Link>

          <p className="text-sm text-[#6B6862]">
            {property.locality}, {property.city}
          </p>

          {isList && property.description && (
            <p className="text-sm text-[#52525B] line-clamp-2 pt-1">{property.description}</p>
          )}
        </div>

        <div className="pt-4 border-t border-[#EFECE6] flex items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="text-lg font-semibold text-[#18181B] tabular-nums">
              {formatINR(property.price, property.listingIntent)}
            </div>
            <div className="flex items-center gap-2 text-xs text-[#6B6862] tabular-nums">
              <span>{property.bhk} BHK</span>
              <span aria-hidden="true">·</span>
              <span>{formatArea(property.carpetArea)}</span>
            </div>
          </div>

          <Link
            to={`/properties/${property.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#18181B] hover:text-[#1E2923] whitespace-nowrap shrink-0 py-1.5"
          >
            <span>View Property</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
