import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { RENTAL_ENABLED } from '../utils/format';

export function Navbar() {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { label: 'Buy', to: '/properties?intent=buy' },
    ...(RENTAL_ENABLED ? [{ label: 'Rent', to: '/properties?intent=rent' }] : []),
    { label: 'Sell', to: '/sell' },
    { label: 'About Us', to: '/about' },
    { label: 'Contact', to: '/contact' },
  ];

  const accountTarget =
    user?.role === 'admin' ? '/admin' : user?.role === 'agent' ? '/agent' : user ? '/account' : '/login';
  const accountLabel =
    user?.role === 'admin'
      ? 'Admin Desk'
      : user?.role === 'agent'
      ? 'Agent Desk'
      : user
      ? 'Account'
      : 'Sign In';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E5E0D8]">
      <div className="max-w-7xl mx-auto px-6 h-16 sm:h-[72px] flex items-center justify-between gap-8">
        <Link to="/" className="shrink-0 flex items-center">
          <img
            src="/assets/aistudio/Minimalist_Red_Lighthouse_Logo_d23d0353.png"
            alt="Lighthouse Group"
            className="h-9 sm:h-11 w-auto object-contain"
          />
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#52525B]">
          {navLinks.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className="hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#B91C1C]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center shrink-0">
          <Link
            to={accountTarget}
            className="px-4 py-2 text-xs font-medium bg-[#18181B] text-white rounded-lg hover:bg-[#B91C1C] transition-colors whitespace-nowrap shrink-0"
          >
            {accountLabel}
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label="Toggle navigation menu"
          className="md:hidden p-2 text-[#18181B] rounded-lg hover:bg-[#F7F5F2] transition-colors"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#E5E0D8] bg-white px-6 py-4 space-y-3">
          {navLinks.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-[#18181B]"
            >
              {item.label}
            </Link>
          ))}
          <Link
            to={accountTarget}
            onClick={() => setMobileOpen(false)}
            className="block w-full text-center px-4 py-2.5 text-sm font-medium bg-[#18181B] text-white rounded-lg"
          >
            {accountLabel}
          </Link>
        </div>
      )}
    </header>
  );
}
