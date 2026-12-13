import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, CheckCircle2 } from 'lucide-react';
import {
  fetchAccountDashboard,
  markNotificationAsRead,
  updateUserProfile,
} from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import type { AppNotification, Enquiry, Property, Visit } from '../types';
import { PropertyCard } from '../components/PropertyCard';
import { formatDate, INDIAN_CITIES } from '../utils/format';

interface AccountDashboardData {
  enquiries: Enquiry[];
  visits: Visit[];
  favourites: Property[];
  notifications: AppNotification[];
  agentsById: Record<string, { id: string; name: string; phone: string; email: string }>;
}

export function AccountPage() {
  const { user, firebaseUser, loading: authLoading, logout, updateUserLocal } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'favourites' | 'enquiries' | 'visits' | 'profile'>('favourites');
  const [data, setData] = useState<AccountDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const isPhoneLocked = Boolean(firebaseUser?.phoneNumber);
  const isEmailLocked = Boolean(firebaseUser?.emailVerified && firebaseUser?.email);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login?redirect=/account', { replace: true });
    }
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone || '');
      setEmail(user.email || '');
      setCity(user.city || '');
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const uid = user.id;
    let active = true;
    async function loadDashboard() {
      setLoading(true);
      try {
        const res = await fetchAccountDashboard(uid);
        if (active) setData(res);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, [user]);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    setProfileSaved(false);
    try {
      const updated = await updateUserProfile(user.id, {
        name,
        phone: isPhoneLocked ? user.phone : phone,
        email: isEmailLocked ? undefined : email,
        city,
      });
      updateUserLocal({
        ...user,
        name: updated.name,
        phone: updated.phone,
        email: updated.email,
        city: updated.city,
      });
      setProfileSaved(true);
    } finally {
      setSavingProfile(false);
    }
  }

  async function markNotificationRead(id: string) {
    await markNotificationAsRead(id);
    setData((prev) =>
      prev
        ? {
            ...prev,
            notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
          }
        : prev
    );
  }

  if (authLoading || !user) {
    return (
      <div className="max-w-6xl mx-auto px-6 py-16">
        <div className="h-10 w-48 bg-[#EFECE6] rounded animate-pulse" />
      </div>
    );
  }

  const unreadCount = data?.notifications.filter((n) => !n.read).length || 0;

  return (
    <div className="min-h-screen bg-[#F7F5F2]">
      <div className="bg-white border-b border-[#E5E0D8]">
        <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#6B6862]">Client Account</p>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#18181B]">
              Welcome, {user.name}
            </h1>
            <p className="text-xs text-[#6B6862]">
              {user.email && user.phone
                ? `${user.email} · ${user.phone}`
                : user.email || user.phone || (user.username ? `@${user.username}` : '')}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {user.role === 'admin' && (
              <Link
                to="/admin"
                className="px-4 py-2 text-xs font-medium bg-[#1E2923] text-white rounded-lg"
              >
                Admin Dashboard
              </Link>
            )}
            {user.role === 'agent' && (
              <Link
                to="/agent"
                className="px-4 py-2 text-xs font-medium bg-[#1E2923] text-white rounded-lg"
              >
                Agent Workspace
              </Link>
            )}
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

        <div className="max-w-6xl mx-auto px-6 flex items-center gap-6 overflow-x-auto text-sm">
          {(
            [
              { id: 'favourites', label: `Saved Homes (${data?.favourites.length ?? 0})` },
              { id: 'enquiries', label: `My Enquiries (${data?.enquiries.length ?? 0})` },
              { id: 'visits', label: `Scheduled Visits (${data?.visits.length ?? 0})` },
              { id: 'profile', label: `Profile & Updates${unreadCount ? ` (${unreadCount})` : ''}` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-3.5 border-b-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                tab === item.id
                  ? 'border-[#1E2923] text-[#18181B]'
                  : 'border-transparent text-[#6B6862] hover:text-[#18181B]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-10">
        {loading ? (
          <div className="h-48 bg-white border border-[#E5E0D8] rounded-xl animate-pulse" />
        ) : tab === 'favourites' ? (
          data && data.favourites.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {data.favourites.map((prop) => (
                <PropertyCard key={prop.id} property={prop} />
              ))}
            </div>
          ) : (
            <div className="bg-white border border-[#E5E0D8] rounded-xl p-12 text-center space-y-3">
              <h2 className="font-display text-2xl font-medium text-[#18181B]">
                No saved residences yet
              </h2>
              <p className="text-sm text-[#52525B]">
                Bookmark residences while browsing to compare layouts, locations, and pricing.
              </p>
              <Link
                to="/properties"
                className="inline-block mt-2 px-5 py-2.5 text-xs font-medium bg-[#1E2923] text-white rounded-lg"
              >
                Explore Properties
              </Link>
            </div>
          )
        ) : tab === 'enquiries' ? (
          data && data.enquiries.length > 0 ? (
            <div className="space-y-4">
              {data.enquiries.map((enq) => {
                const agent = enq.assignedAgentId ? data.agentsById[enq.assignedAgentId] : null;
                return (
                  <div
                    key={enq.id}
                    className="bg-white border border-[#E5E0D8] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs text-[#6B6862]">
                        <span>Status: <strong className="text-[#18181B]">{enq.status}</strong></span>
                        <span aria-hidden="true">·</span>
                        <span>Submitted {formatDate(enq.createdAt)}</span>
                      </div>
                      <h3 className="font-display text-2xl font-medium text-[#18181B]">
                        {enq.propertyTitle || 'General Advisory Request'}
                      </h3>
                      {enq.requirements && (
                        <p className="text-sm text-[#52525B] max-w-2xl">{enq.requirements}</p>
                      )}
                      {agent && (
                        <p className="text-xs text-[#1E2923] pt-1">
                          Assigned Advisor: {agent.name} · {agent.phone}
                        </p>
                      )}
                    </div>
                    {enq.propertyId && (
                      <Link
                        to={`/properties/${enq.propertyId}`}
                        className="px-4 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg hover:bg-[#F7F5F2] whitespace-nowrap shrink-0 self-start md:self-center"
                      >
                        View Residence
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white border border-[#E5E0D8] rounded-xl p-12 text-center space-y-3">
              <h2 className="font-display text-2xl font-medium text-[#18181B]">
                No enquiries submitted yet
              </h2>
              <p className="text-sm text-[#52525B]">
                When you enquire about a residence, your status updates will appear here.
              </p>
            </div>
          )
        ) : tab === 'visits' ? (
          data && data.visits.length > 0 ? (
            <div className="space-y-4">
              {data.visits.map((visit) => {
                const agent = visit.assignedAgentId ? data.agentsById[visit.assignedAgentId] : null;
                return (
                  <div
                    key={visit.id}
                    className="bg-white border border-[#E5E0D8] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs text-[#6B6862]">
                        <span>Visit Status: <strong className="text-[#18181B]">{visit.status}</strong></span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatDate(visit.preferredDate)} at {visit.preferredTime}</span>
                      </div>
                      <h3 className="font-display text-2xl font-medium text-[#18181B]">
                        {visit.propertyTitle}
                      </h3>
                      <p className="text-xs text-[#6B6862]">{visit.propertyLocation}</p>
                      {agent && (
                        <p className="text-xs text-[#1E2923] pt-1">
                          Viewing Advisor: {agent.name} · {agent.phone}
                        </p>
                      )}
                    </div>
                    <Link
                      to={`/properties/${visit.propertyId}`}
                      className="px-4 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg hover:bg-[#F7F5F2] whitespace-nowrap shrink-0 self-start md:self-center"
                    >
                      Property Details
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white border border-[#E5E0D8] rounded-xl p-12 text-center space-y-3">
              <h2 className="font-display text-2xl font-medium text-[#18181B]">
                No property visits scheduled
              </h2>
              <p className="text-sm text-[#52525B]">
                Select any property listing to schedule a private viewing with our advisors.
              </p>
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={handleSaveProfile}
              className="lg:col-span-6 bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4"
            >
              <h2 className="font-display text-2xl font-medium text-[#18181B]">
                Contact Information
              </h2>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">
                  Phone Number {isPhoneLocked && <span className="text-[#1E2923]">(Verified)</span>}
                </label>
                <input
                  type="tel"
                  value={phone}
                  disabled={isPhoneLocked}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg disabled:opacity-70"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">
                  Email Address {isEmailLocked && <span className="text-[#1E2923]">(Verified)</span>}
                </label>
                <input
                  type="email"
                  value={email}
                  disabled={isEmailLocked}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Optional contact email"
                  className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg disabled:opacity-70"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">Preferred City</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                >
                  <option value="">Select City</option>
                  {INDIAN_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2.5 bg-[#1E2923] text-white text-xs font-medium rounded-lg"
                >
                  {savingProfile ? 'Saving...' : 'Save Contact Details'}
                </button>
                {profileSaved && (
                  <span className="inline-flex items-center gap-1 text-xs text-[#1E2923]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Updated</span>
                  </span>
                )}
              </div>
            </form>

            <div className="lg:col-span-6 bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
              <h2 className="font-display text-2xl font-medium text-[#18181B]">
                Recent Updates
              </h2>
              {data && data.notifications.length > 0 ? (
                <div className="divide-y divide-[#EFECE6]">
                  {data.notifications.map((n) => (
                    <div key={n.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-sm font-medium text-[#18181B]">{n.title}</div>
                        <p className="text-xs text-[#52525B]">{n.message}</p>
                        <span className="text-[11px] text-[#6B6862]">{formatDate(n.createdAt)}</span>
                      </div>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => markNotificationRead(n.id)}
                          className="text-xs font-medium text-[#1E2923] hover:underline shrink-0"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#6B6862]">No updates yet.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
