import { Link } from 'react-router-dom';
import { RENTAL_ENABLED } from '../utils/format';

export function Footer() {
  return (
    <footer className="bg-[#18181B] text-[#F7F5F2] border-t border-[#27272A]">
      <div className="max-w-7xl mx-auto px-6 py-16 grid grid-cols-1 md:grid-cols-12 gap-12">
        <div className="md:col-span-5 space-y-4">
          <div className="inline-block bg-white rounded-lg px-4 py-2.5">
            <img
              src="/assets/aistudio/Minimalist_Red_Lighthouse_Logo_d23d0353.png"
              alt="Lighthouse Group"
              className="h-9 w-auto object-contain"
            />
          </div>
          <p className="text-sm text-[#A1A1AA] leading-relaxed max-w-sm">
            Lighthouse Group is a residential advisory and curated home marketplace for India’s premier neighbourhoods. Every listing is verified for title clarity, spatial quality, and transparent valuation.
          </p>
        </div>

        <div className="md:col-span-2 space-y-3">
          <h4 className="text-xs font-medium tracking-wider text-[#A1A1AA]">Discover</h4>
          <ul className="space-y-2.5 text-sm text-[#E4E4E7]">
            <li>
              <Link to="/properties?intent=buy" className="hover:text-white transition-colors">
                Homes for Sale
              </Link>
            </li>
            {RENTAL_ENABLED && (
              <li>
                <Link to="/properties?intent=rent" className="hover:text-white transition-colors">
                  Homes for Rent
                </Link>
              </li>
            )}
            <li>
              <Link to="/sell" className="hover:text-white transition-colors">
                Sell Your Property
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-2 space-y-3">
          <h4 className="text-xs font-medium tracking-wider text-[#A1A1AA]">Company</h4>
          <ul className="space-y-2.5 text-sm text-[#E4E4E7]">
            <li>
              <Link to="/about" className="hover:text-white transition-colors">
                About Us
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-white transition-colors">
                Contact Desk
              </Link>
            </li>
            <li>
              <Link to="/account" className="hover:text-white transition-colors">
                Client Account
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h4 className="text-xs font-medium tracking-wider text-[#A1A1AA]">Advisory & Operations</h4>
          <ul className="space-y-2.5 text-sm text-[#E4E4E7]">
            <li>
              <Link to="/admin" className="hover:text-white transition-colors">
                Admin Dashboard (Manage Properties)
              </Link>
            </li>
            <li>
              <Link to="/agent" className="hover:text-white transition-colors">
                Agent Workspace
              </Link>
            </li>
            <li className="text-xs text-[#A1A1AA] pt-2">
              Bengaluru · Mumbai · New Delhi · Hyderabad
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#27272A]">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A1A1AA]">
          <span>© {new Date().getFullYear()} Lighthouse Group. All rights reserved.</span>
          <span>RERA Compliant Residential Advisory · India</span>
        </div>
      </div>
    </footer>
  );
}
