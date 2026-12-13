import { useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CustomerAuthPanel } from '../components/CustomerAuthPanel';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect');
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'signin';

  useEffect(() => {
    if (user) {
      if (redirect) {
        navigate(redirect, { replace: true });
      } else if (user.role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (user.role === 'agent') {
        navigate('/agent', { replace: true });
      } else {
        navigate('/account', { replace: true });
      }
    }
  }, [user, navigate, redirect]);

  return (
    <div className="min-h-[82vh] bg-[#F7F5F2] flex items-center justify-center px-6 py-16">
      <div className="w-full max-w-md bg-white border border-[#E5E0D8] rounded-xl p-7 sm:p-9 space-y-6">
        <div className="pb-1">
          <img
            src="/assets/aistudio/Minimalist_Red_Lighthouse_Logo_d23d0353.png"
            alt="Lighthouse Group"
            className="h-9 w-auto object-contain"
          />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-medium text-[#18181B]">
            Lighthouse Group Account
          </h1>
          <p className="text-xs text-[#6B6862] leading-relaxed">
            Sign in or register using Gmail / Google or Mobile OTP verification to save residences, track enquiries, and manage viewings.
          </p>
        </div>

        <CustomerAuthPanel
          initialMode={initialMode}
          onSuccess={(signedIn) => {
            if (redirect) {
              navigate(redirect, { replace: true });
            } else if (signedIn.role === 'admin') {
              navigate('/admin', { replace: true });
            } else if (signedIn.role === 'agent') {
              navigate('/agent', { replace: true });
            } else {
              navigate('/account', { replace: true });
            }
          }}
        />

        <div className="pt-4 border-t border-[#EFECE6] flex items-center justify-between gap-3 text-xs text-[#6B6862]">
          <span>Team or operations?</span>
          <div className="flex items-center gap-2">
            <Link
              to="/agent"
              className="px-3 py-1.5 font-medium text-[#18181B] border border-[#E5E0D8] rounded-lg hover:bg-[#F7F5F2] transition-colors"
            >
              Agent Desk
            </Link>
            <Link
              to="/admin"
              className="px-3 py-1.5 font-medium text-[#18181B] border border-[#E5E0D8] rounded-lg hover:bg-[#F7F5F2] transition-colors"
            >
              Admin Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
