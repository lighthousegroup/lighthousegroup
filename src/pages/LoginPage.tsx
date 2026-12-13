import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { user, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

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

  async function handleGoogleSignIn() {
    setError('');
    setSubmitting(true);
    try {
      const signedIn = await signInWithGoogle();
      if (redirect) {
        navigate(redirect, { replace: true });
      } else if (signedIn.role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (signedIn.role === 'agent') {
        navigate('/agent', { replace: true });
      } else {
        navigate('/account', { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[80vh] bg-[#F7F5F2] flex items-center justify-center px-6 py-16">
      <div className="w-full max-w-md bg-white border border-[#E5E0D8] rounded-xl p-7 sm:p-9 space-y-6">
        <div className="pb-2">
          <img
            src="/assets/aistudio/Minimalist_Red_Lighthouse_Logo_d23d0353.png"
            alt="Lighthouse Group"
            className="h-9 w-auto object-contain"
          />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-medium text-[#18181B]">
            Sign in to Lighthouse Group
          </h1>
          <p className="text-xs text-[#6B6862] leading-relaxed">
            Use your Google account to save favourite residences, track enquiries, and manage scheduled property viewings.
          </p>
        </div>

        {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={submitting}
          className="w-full py-3 px-4 bg-[#1E2923] text-white text-sm font-medium rounded-lg hover:bg-[#2C3A32] transition-colors disabled:opacity-60 flex items-center justify-center gap-3"
        >
          <span>{submitting ? 'Connecting to Google...' : 'Continue with Google'}</span>
        </button>

        <div className="pt-4 border-t border-[#EFECE6] flex items-center justify-between gap-3 text-xs text-[#6B6862]">
          <span>Team or property admin?</span>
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
              Admin Portal
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
