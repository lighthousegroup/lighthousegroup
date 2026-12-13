import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import {
  fetchAgentWorkspace,
  updateEnquiryByAgent,
  updateVisitByAgent,
} from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import type { Agent, Enquiry, EnquiryStatus, Visit, VisitStatus } from '../types';
import { formatDate } from '../utils/format';

const ENQUIRY_STATUSES: EnquiryStatus[] = [
  'New',
  'Contacted',
  'Visit Scheduled',
  'Negotiation',
  'Converted',
  'Closed',
];

const VISIT_STATUSES: VisitStatus[] = ['Scheduled', 'Rescheduled', 'Completed', 'Cancelled'];

export function AgentWorkspacePage() {
  const { user, loading: authLoading, signInWithGoogle, logout } = useAuth();
  const navigate = useNavigate();

  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [agent, setAgent] = useState<Agent | null>(null);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const loadWorkspace = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await fetchAgentWorkspace(user.id, user.email);
      setAgent(res.agent);
      setEnquiries(res.enquiries);
      setVisits(res.visits);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user && (user.role === 'agent' || user.role === 'admin')) {
      loadWorkspace();
    }
  }, [user, loadWorkspace]);

  async function handleGoogleLogin() {
    setAuthError('');
    setSigningIn(true);
    try {
      const u = await signInWithGoogle();
      if (u.role !== 'agent' && u.role !== 'admin') {
        setAuthError('This Google account is not registered as an active Lighthouse Group advisor.');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSigningIn(false);
    }
  }

  async function updateEnquiry(id: string, patch: { status?: EnquiryStatus; note?: string }) {
    await updateEnquiryByAgent(id, patch, agent?.name || user?.name || 'Advisor');
    await loadWorkspace();
  }

  async function updateVisit(id: string, patch: { status?: VisitStatus }) {
    await updateVisitByAgent(id, patch);
    await loadWorkspace();
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F7F5F2] flex items-center justify-center">
        <div className="h-8 w-40 bg-[#E5E0D8] rounded animate-pulse" />
      </div>
    );
  }

  if (!user || (user.role !== 'agent' && user.role !== 'admin')) {
    return (
      <div className="min-h-screen bg-[#F7F5F2] flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md bg-white border border-[#E5E0D8] rounded-xl p-8 space-y-6">
          <img
            src="/assets/aistudio/Minimalist_Red_Lighthouse_Logo_d23d0353.png"
            alt="Lighthouse Group"
            className="h-9 w-auto object-contain"
          />
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#6B6862]">Advisor Portal</p>
            <h1 className="font-display text-3xl font-medium text-[#18181B]">
              Agent Workspace Sign In
            </h1>
            <p className="text-xs text-[#52525B] leading-relaxed">
              Sign in with the Google account registered in the Lighthouse Group advisor directory to manage assigned enquiries and viewings.
            </p>
          </div>
          {authError && <p className="text-xs text-[#B91C1C]">{authError}</p>}
          {user && user.role !== 'agent' && user.role !== 'admin' ? (
            <div className="space-y-2.5">
              <p className="text-xs text-[#52525B]">
                Signed in as <strong>{user.email}</strong> ({user.role}).
              </p>
              <button
                type="button"
                onClick={() => logout()}
                className="w-full py-2.5 bg-[#1E2923] text-white text-sm font-medium rounded-lg"
              >
                Sign Out & Switch Google Account
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={signingIn}
              className="w-full py-3 bg-[#1E2923] text-white text-sm font-medium rounded-lg hover:bg-[#2C3A32] disabled:opacity-60"
            >
              {signingIn ? 'Connecting to Google...' : 'Continue with Google'}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F5F2]">
      <header className="bg-white border-b border-[#E5E0D8]">
        <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/" className="shrink-0">
              <img
                src="/assets/aistudio/Minimalist_Red_Lighthouse_Logo_d23d0353.png"
                alt="Lighthouse Group"
                className="h-8 w-auto object-contain"
              />
            </Link>
            <div className="border-l border-[#E5E0D8] pl-4">
              <p className="text-[11px] font-medium text-[#6B6862]">Advisor Workspace</p>
              <h1 className="text-base font-semibold text-[#18181B]">
                {agent?.name || user.name}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="px-4 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg hover:bg-[#F7F5F2]"
            >
              Public Site
            </Link>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg hover:bg-[#F7F5F2]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10 space-y-10">
        {loading ? (
          <div className="h-48 bg-white border border-[#E5E0D8] rounded-xl animate-pulse" />
        ) : (
          <>
            <section className="space-y-4">
              <h2 className="font-display text-2xl font-medium text-[#18181B]">
                Assigned Enquiries ({enquiries.length})
              </h2>
              {enquiries.length === 0 ? (
                <div className="bg-white border border-[#E5E0D8] rounded-xl p-8 text-center text-sm text-[#6B6862]">
                  No enquiries are currently assigned to you.
                </div>
              ) : (
                <div className="space-y-4">
                  {enquiries.map((enq) => (
                    <div
                      key={enq.id}
                      className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-medium text-[#18181B]">
                            {enq.fullName} · {enq.phone} · {enq.email}
                          </div>
                          <div className="text-xs text-[#6B6862]">
                            {enq.propertyTitle || 'General Enquiry'} · {formatDate(enq.createdAt)}
                          </div>
                        </div>
                        <select
                          value={enq.status}
                          onChange={(e) =>
                            updateEnquiry(enq.id, { status: e.target.value as EnquiryStatus })
                          }
                          className="h-9 px-3 text-xs bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                        >
                          {ENQUIRY_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      {enq.requirements && (
                        <p className="text-xs text-[#52525B] bg-[#F7F5F2] p-3 rounded-lg">
                          {enq.requirements}
                        </p>
                      )}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={noteDrafts[enq.id] || ''}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [enq.id]: e.target.value }))
                          }
                          placeholder="Log follow-up note..."
                          className="flex-1 h-9 px-3 text-xs bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const txt = noteDrafts[enq.id]?.trim();
                            if (!txt) return;
                            await updateEnquiry(enq.id, { note: txt });
                            setNoteDrafts((prev) => ({ ...prev, [enq.id]: '' }));
                          }}
                          className="px-4 h-9 text-xs font-medium bg-[#1E2923] text-white rounded-lg"
                        >
                          Save Note
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-4">
              <h2 className="font-display text-2xl font-medium text-[#18181B]">
                Assigned Property Visits ({visits.length})
              </h2>
              {visits.length === 0 ? (
                <div className="bg-white border border-[#E5E0D8] rounded-xl p-8 text-center text-sm text-[#6B6862]">
                  No property visits are currently assigned to you.
                </div>
              ) : (
                <div className="bg-white border border-[#E5E0D8] rounded-xl overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E0D8] text-[11px] font-medium text-[#6B6862]">
                        <th className="py-3 px-4">Property</th>
                        <th className="py-3 px-4">Client</th>
                        <th className="py-3 px-4">Schedule</th>
                        <th className="py-3 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE6] text-xs">
                      {visits.map((v) => (
                        <tr key={v.id}>
                          <td className="py-3 px-4 font-medium text-[#18181B]">{v.propertyTitle}</td>
                          <td className="py-3 px-4">
                            <div>{v.customerName}</div>
                            <div className="text-[#6B6862]">{v.customerPhone}</div>
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            {formatDate(v.preferredDate)} · {v.preferredTime}
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={v.status}
                              onChange={(e) =>
                                updateVisit(v.id, { status: e.target.value as VisitStatus })
                              }
                              className="h-8 px-2 text-xs bg-[#F7F5F2] border border-[#E5E0D8] rounded"
                            >
                              {VISIT_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
