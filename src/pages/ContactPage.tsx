import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { submitEnquiryOrVisit } from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import { CustomerAuthModal } from '../components/CustomerAuthPanel';
import type { PublicUser } from '../types';

export function ContactPage() {
  const { user } = useAuth();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [requirements, setRequirements] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName((p) => p || user.name);
      setPhone((p) => p || user.phone);
      setEmail((p) => p || user.email);
    }
  }, [user]);

  async function submitWithUser(activeUser: PublicUser) {
    setError('');
    setSubmitting(true);
    try {
      await submitEnquiryOrVisit({
        customerId: activeUser.id,
        fullName: fullName || activeUser.name,
        phone: phone || activeUser.phone || '+91',
        email: email || activeUser.email,
        requirements,
        source: 'general_contact',
      });
      setSubmitted(true);
      setRequirements('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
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
    await submitWithUser(user);
  }

  return (
    <div className="bg-[#F7F5F2] min-h-screen py-16">
      <div className="max-w-5xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5 space-y-6">
          <p className="text-xs font-medium text-[#6B6862] tracking-wider">Contact Desk</p>
          <h1 className="font-display text-4xl font-medium text-[#18181B]">
            Connect with Lighthouse Group
          </h1>
          <p className="text-sm text-[#52525B] leading-relaxed">
            Reach our residential advisors for bespoke home searches, private viewing coordination, or seller representation across Indian cities.
          </p>
          <div className="space-y-4 pt-4 border-t border-[#E5E0D8] text-sm text-[#52525B]">
            <div>
              <p className="font-medium text-[#18181B]">Bengaluru Studio</p>
              <p>100 Feet Road, Indiranagar, Bengaluru 560038</p>
            </div>
            <div>
              <p className="font-medium text-[#18181B]">Mumbai Desk</p>
              <p>Pali Hill, Bandra West, Mumbai 400050</p>
            </div>
            <div>
              <p className="font-medium text-[#18181B]">Direct Email</p>
              <p>advisory@lighthousegroup.in</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E5E0D8] rounded-xl p-6 sm:p-8">
          {submitted ? (
            <div className="py-10 text-center space-y-3">
              <CheckCircle2 className="w-8 h-8 text-[#1E2923] mx-auto" />
              <h2 className="font-display text-2xl font-medium text-[#18181B]">
                Message Logged
              </h2>
              <p className="text-sm text-[#52525B] max-w-md mx-auto">
                Your enquiry is now in our advisory queue. A specialist will follow up with you shortly.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-2 px-4 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg"
              >
                Send Another Enquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#52525B]">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#52525B]">Phone Number</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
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
                    className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#52525B]">Message</label>
                <textarea
                  rows={4}
                  required
                  value={requirements}
                  onChange={(e) => setRequirements(e.target.value)}
                  placeholder="Tell us about your home search, city preference, or property you wish to sell..."
                  className="w-full p-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                />
              </div>
              {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 bg-[#1E2923] text-white text-sm font-medium rounded-lg hover:bg-[#2C3A32] transition-colors disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Enquiry'}
              </button>
            </form>
          )}
        </div>
      </div>

      <CustomerAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultName={fullName}
        defaultPhone={phone}
        defaultEmail={email}
        onAuthenticated={submitWithUser}
      />
    </div>
  );
}
