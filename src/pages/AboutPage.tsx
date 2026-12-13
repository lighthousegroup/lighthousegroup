import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export function AboutPage() {
  return (
    <div className="bg-white">
      <section className="max-w-7xl mx-auto px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 space-y-6">
          <p className="text-xs font-medium text-[#6B6862] tracking-wider">About Lighthouse Group</p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#18181B] leading-tight">
            Built for architectural clarity in Indian residential real estate
          </h1>
          <p className="text-base text-[#52525B] leading-relaxed">
            Lighthouse Group was founded to bring calm, verifiable standards to buying and selling homes across India. We partner directly with homeowners, architects, and families to eliminate noisy listings and unverified brokerage chains.
          </p>
          <p className="text-sm text-[#52525B] leading-relaxed">
            Every home in our catalogue is evaluated on daylight orientation, structural upkeep, RERA carpet area accuracy, and clean title documentation—supported by a dedicated advisory desk from first viewing to final registration.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              to="/properties"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1E2923] text-white text-sm font-medium rounded-lg"
            >
              <span>Explore Residences</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/contact"
              className="px-5 py-2.5 border border-[#E5E0D8] text-sm font-medium rounded-lg hover:bg-[#F7F5F2]"
            >
              Contact Advisory Desk
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl overflow-hidden border border-[#E5E0D8] aspect-[4/3] bg-[#F7F5F2]">
          <img
            src="/src/assets/images/editorial_coastal_terrace_1797146231927.jpg"
            alt="Sunlit coastal limestone terrace"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      <section className="bg-[#F7F5F2] border-t border-[#E5E0D8] py-20">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-3 gap-10">
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-medium text-[#18181B]">
              01. Curated Inventory
            </h2>
            <p className="text-sm text-[#52525B] leading-relaxed">
              We publish only verified residential homes with accurate carpet dimensions, current photographs, and confirmed ownership mandates.
            </p>
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-medium text-[#18181B]">
              02. Coordinated Viewings
            </h2>
            <p className="text-sm text-[#52525B] leading-relaxed">
              Every private viewing is scheduled and led by an assigned advisor briefed on building governance, maintenance, and comparable sales.
            </p>
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-medium text-[#18181B]">
              03. Transparent Records
            </h2>
            <p className="text-sm text-[#52525B] leading-relaxed">
              Buyers and sellers track enquiries, visit schedules, and status milestones in one structured portal without duplicate handoffs.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
