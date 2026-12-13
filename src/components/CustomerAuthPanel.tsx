import { useId, useState, type FormEvent } from 'react';
import type { ConfirmationResult } from 'firebase/auth';
import { Phone, Mail, CheckCircle2, X } from 'lucide-react';
import { useAuth, type RegistrationHint } from '../context/AuthContext';
import type { PublicUser } from '../types';
import { INDIAN_CITIES } from '../utils/format';

interface CustomerAuthPanelProps {
  initialMode?: 'signin' | 'register';
  defaultName?: string;
  defaultPhone?: string;
  defaultEmail?: string;
  onSuccess?: (user: PublicUser) => void | Promise<void>;
}

export function CustomerAuthPanel({
  initialMode = 'signin',
  defaultName = '',
  defaultPhone = '',
  defaultEmail = '',
  onSuccess,
}: CustomerAuthPanelProps) {
  const { signInWithGoogle, sendPhoneOtp, verifyPhoneOtp } = useAuth();
  const rawId = useId();
  const recaptchaContainerId = `recaptcha-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const [mode, setMode] = useState<'signin' | 'register'>(initialMode);
  const [fullName, setFullName] = useState(defaultName);
  const [city, setCity] = useState('');
  const [optionalEmail, setOptionalEmail] = useState(defaultEmail);
  const [phoneInput, setPhoneInput] = useState(defaultPhone);
  const [otpInput, setOtpInput] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [sentPhoneLabel, setSentPhoneLabel] = useState('');

  const [submittingGoogle, setSubmittingGoogle] = useState(false);
  const [submittingOtp, setSubmittingOtp] = useState(false);
  const [error, setError] = useState('');

  async function handleGoogleAuth() {
    setError('');
    setSubmittingGoogle(true);
    try {
      const hint: RegistrationHint | undefined =
        mode === 'register'
          ? { name: fullName.trim() || undefined, city: city.trim() || undefined }
          : undefined;
      const signedIn = await signInWithGoogle(hint);
      await onSuccess?.(signedIn);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmittingGoogle(false);
    }
  }

  async function handleSendOtp(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (mode === 'register' && !fullName.trim()) {
      setError('Please enter your full name to register.');
      return;
    }
    setSubmittingOtp(true);
    try {
      const result = await sendPhoneOtp(phoneInput, recaptchaContainerId);
      setConfirmation(result);
      setSentPhoneLabel(phoneInput.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setSubmittingOtp(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    if (!confirmation) return;
    setError('');
    setSubmittingOtp(true);
    try {
      const hint: RegistrationHint | undefined =
        mode === 'register' || fullName.trim() || optionalEmail.trim() || city.trim()
          ? {
              name: fullName.trim() || undefined,
              city: city.trim() || undefined,
              email: optionalEmail.trim() || undefined,
            }
          : undefined;
      const verified = await verifyPhoneOtp(confirmation, otpInput, hint);
      await onSuccess?.(verified);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setSubmittingOtp(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Mode Switcher: Sign In vs Register */}
      <div className="grid grid-cols-2 p-1 bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg text-xs font-medium">
        <button
          type="button"
          onClick={() => {
            setMode('signin');
            setError('');
          }}
          className={`py-2 rounded-md transition-colors ${
            mode === 'signin'
              ? 'bg-white text-[#18181B] shadow-xs border border-[#E5E0D8]'
              : 'text-[#6B6862] hover:text-[#18181B]'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setError('');
          }}
          className={`py-2 rounded-md transition-colors ${
            mode === 'register'
              ? 'bg-white text-[#18181B] shadow-xs border border-[#E5E0D8]'
              : 'text-[#6B6862] hover:text-[#18181B]'
          }`}
        >
          Register
        </button>
      </div>

      {error && (
        <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs rounded-lg leading-relaxed">
          {error}
        </div>
      )}

      {/* Google / Gmail Sign-In or Register */}
      <button
        type="button"
        onClick={handleGoogleAuth}
        disabled={submittingGoogle || submittingOtp}
        className="w-full py-3 px-4 bg-[#1E2923] text-white text-sm font-medium rounded-lg hover:bg-[#2C3A32] transition-colors disabled:opacity-60 flex items-center justify-center gap-2.5"
      >
        <Mail className="w-4 h-4" />
        <span>
          {submittingGoogle
            ? 'Connecting to Google...'
            : mode === 'register'
              ? 'Register with Gmail / Google'
              : 'Sign in with Gmail / Google'}
        </span>
      </button>

      <div className="relative flex items-center">
        <div className="flex-1 border-t border-[#E5E0D8]" />
        <span className="px-3 text-[11px] uppercase tracking-wider text-[#6B6862]">
          or verify with phone
        </span>
        <div className="flex-1 border-t border-[#E5E0D8]" />
      </div>

      {/* Phone Number OTP Flow */}
      {!confirmation ? (
        <form onSubmit={handleSendOtp} className="space-y-3.5">
          {mode === 'register' && (
            <>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full h-10 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">
                    City <span className="text-[#6B6862] font-normal">(optional)</span>
                  </label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                  >
                    <option value="">Select city</option>
                    {INDIAN_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">
                    Gmail / Email <span className="text-[#6B6862] font-normal">(optional)</span>
                  </label>
                  <input
                    type="email"
                    value={optionalEmail}
                    onChange={(e) => setOptionalEmail(e.target.value)}
                    placeholder="name@gmail.com"
                    className="w-full h-10 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                  />
                </div>
              </div>
            </>
          )}

          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#52525B]">Mobile Number (SMS OTP)</label>
            <div className="relative">
              <Phone className="w-4 h-4 text-[#6B6862] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                required
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full h-10 pl-10 pr-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
              />
            </div>
            <p className="text-[11px] text-[#6B6862]">
              10-digit Indian numbers automatically use +91, or enter another country code.
            </p>
          </div>

          <button
            type="submit"
            disabled={submittingOtp || submittingGoogle}
            className="w-full py-2.5 px-4 border border-[#1E2923] text-[#1E2923] text-sm font-medium rounded-lg hover:bg-[#F7F5F2] transition-colors disabled:opacity-60"
          >
            {submittingOtp
              ? 'Sending OTP...'
              : mode === 'register'
                ? 'Send OTP to Register'
                : 'Send Verification OTP'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-3.5">
          <div className="p-3 bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg flex items-center justify-between gap-2 text-xs text-[#52525B]">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#1E2923] shrink-0" />
              <span>OTP sent to {sentPhoneLabel}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setConfirmation(null);
                setOtpInput('');
                setError('');
              }}
              className="text-[#1E2923] font-medium hover:underline shrink-0"
            >
              Change
            </button>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#52525B]">6-Digit Verification Code</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              className="w-full h-11 px-3.5 text-center tracking-[0.35em] text-base font-medium bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
            />
          </div>

          <button
            type="submit"
            disabled={submittingOtp}
            className="w-full py-2.5 px-4 bg-[#1E2923] text-white text-sm font-medium rounded-lg hover:bg-[#2C3A32] transition-colors disabled:opacity-60"
          >
            {submittingOtp
              ? 'Verifying...'
              : mode === 'register'
                ? 'Verify & Create Account'
                : 'Verify & Sign In'}
          </button>
        </form>
      )}

      <div id={recaptchaContainerId} />
    </div>
  );
}

interface CustomerAuthModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  defaultName?: string;
  defaultPhone?: string;
  defaultEmail?: string;
  onAuthenticated: (user: PublicUser) => void | Promise<void>;
}

export function CustomerAuthModal({
  open,
  onClose,
  title = 'Verify Your Account to Continue',
  subtitle = 'Sign in or register using Gmail / Google or Mobile OTP verification so your enquiry is securely linked to your account.',
  defaultName,
  defaultPhone,
  defaultEmail,
  onAuthenticated,
}: CustomerAuthModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white border border-[#E5E0D8] rounded-xl w-full max-w-md p-6 sm:p-7 space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-medium text-[#18181B]">{title}</h2>
            <p className="text-xs text-[#6B6862] leading-relaxed">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#F7F5F2] text-[#52525B]"
            aria-label="Close verification modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <CustomerAuthPanel
          defaultName={defaultName}
          defaultPhone={defaultPhone}
          defaultEmail={defaultEmail}
          onSuccess={async (signedInUser) => {
            onClose();
            await onAuthenticated(signedInUser);
          }}
        />
      </div>
    </div>
  );
}
