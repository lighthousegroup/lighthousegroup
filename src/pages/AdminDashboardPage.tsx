import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  Calendar,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Plus,
  Star,
  Trash2,
  Users,
  UserCheck,
  X,
  Pencil,
  ArrowRightLeft,
  ExternalLink,
  Search,
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  assignAdminAccount,
  bulkDeleteAdminProperties,
  convertSubmissionToProperty,
  deleteAdminProperty,
  fetchAdminDashboardData,
  isAdminBootstrapInitialized,
  patchAdminProperty,
  removeAdminAccount,
  saveAdminAgent,
  saveAdminProperty,
  setAdminAccountActive,
  updateAdminEnquiry,
  updateAdminVisit,
  updateSellerSubmissionStatus,
} from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import type {
  AdminAccount,
  Agent,
  Enquiry,
  EnquiryStatus,
  ListingIntent,
  ListingStatus,
  PossessionStatus,
  Property,
  PropertyType,
  PublicUser,
  SellerSubmission,
  Visit,
  VisitStatus,
} from '../types';
import {
  CITY_COORDINATES,
  COMMON_AMENITIES,
  INDIAN_CITIES,
  POSSESSION_STATUSES,
  PROPERTY_TYPES,
  formatArea,
  formatDate,
  formatINR,
} from '../utils/format';
import { ImageUploader } from '../components/ImageUploader';

type AdminTab =
  | 'overview'
  | 'properties'
  | 'enquiries'
  | 'visits'
  | 'sellers'
  | 'agents'
  | 'customers'
  | 'admins';

interface AdminStats {
  totalProperties: number;
  activeListings: number;
  totalEnquiries: number;
  pendingEnquiries: number;
  scheduledVisits: number;
  newSellerSubmissions: number;
  totalAgents: number;
  totalCustomers: number;
}

interface AgentWithCounts extends Agent {
  enquiryCount: number;
  visitCount: number;
  completedVisits: number;
}

interface CustomerWithCounts extends PublicUser {
  enquiryCount: number;
  visitCount: number;
}

const ENQUIRY_STATUSES: EnquiryStatus[] = [
  'New',
  'Contacted',
  'Visit Scheduled',
  'Negotiation',
  'Converted',
  'Closed',
];

const VISIT_STATUSES: VisitStatus[] = ['Scheduled', 'Rescheduled', 'Completed', 'Cancelled'];
const LISTING_STATUSES: ListingStatus[] = ['Active', 'Sold', 'Unavailable', 'Draft'];

export function AdminDashboardPage() {
  const {
    user,
    loading: authLoading,
    signInAdminUsername,
    initializePrimaryAdmin,
    changeAdminPassword,
    logout,
  } = useAuth();
  const navigate = useNavigate();

  // Username-based Admin Auth Gate state (no Gmail/Google sign-in)
  const [bootstrapChecking, setBootstrapChecking] = useState(true);
  const [bootstrapInitialized, setBootstrapInitialized] = useState(true);
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [setupDisplayName, setSetupDisplayName] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');
  const [showGatePassword, setShowGatePassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Dashboard state
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [submissions, setSubmissions] = useState<SellerSubmission[]>([]);
  const [agents, setAgents] = useState<AgentWithCounts[]>([]);
  const [customers, setCustomers] = useState<CustomerWithCounts[]>([]);
  const [adminAccounts, setAdminAccounts] = useState<AdminAccount[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [actionError, setActionError] = useState('');

  // Property Editor Modal
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [propertyModalOpen, setPropertyModalOpen] = useState(false);
  const [propForm, setPropForm] = useState({
    title: '',
    projectName: '',
    listingIntent: 'buy' as ListingIntent,
    propertyType: 'Apartment' as PropertyType,
    city: 'Bengaluru',
    locality: '',
    address: '',
    price: '',
    bhk: '3',
    bathrooms: '3',
    carpetArea: '',
    builtUpArea: '',
    floorInfo: '',
    parkingDetails: '',
    possessionStatus: 'Ready to Move' as PossessionStatus,
    listingStatus: 'Active' as ListingStatus,
    featured: false,
    description: '',
    amenities: [] as string[],
    images: [] as string[],
    lat: '12.9716',
    lng: '77.5946',
  });
  const [savingProp, setSavingProp] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [propSearch, setPropSearch] = useState('');
  const [propStatusFilter, setPropStatusFilter] = useState<'All' | ListingStatus>('All');
  const [selectedPropIds, setSelectedPropIds] = useState<string[]>([]);
  const [confirmDeleteProperty, setConfirmDeleteProperty] = useState<Property | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  // Enquiry Drawer / Note state
  const [selectedEnquiry, setSelectedEnquiry] = useState<Enquiry | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [followUpInput, setFollowUpInput] = useState('');

  // Visit Reschedule Modal
  const [editingVisit, setEditingVisit] = useState<Visit | null>(null);
  const [visitDateInput, setVisitDateInput] = useState('');
  const [visitTimeInput, setVisitTimeInput] = useState('');

  // Agent Modal
  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<AgentWithCounts | null>(null);
  const [agentForm, setAgentForm] = useState({
    name: '',
    email: '',
    phone: '',
    specialization: 'Residential Advisory',
    cities: 'Bengaluru',
  });
  const [savingAgent, setSavingAgent] = useState(false);

  // Assign Admin Username & Password Modal state
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({ displayName: '', username: '', password: '' });
  const [showAssignPassword, setShowAssignPassword] = useState(false);
  const [assigningAdmin, setAssigningAdmin] = useState(false);

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmNewPasswordInput, setConfirmNewPasswordInput] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState('');

  const loadAllAdminData = useCallback(async () => {
    setLoadingData(true);
    setActionError('');
    try {
      const bundle = await fetchAdminDashboardData();
      setStats(bundle.stats);
      setProperties(bundle.properties);
      setEnquiries(bundle.enquiries);
      setVisits(bundle.visits);
      setSubmissions(bundle.submissions);
      setAgents(bundle.agents);
      setCustomers(bundle.customers);
      setAdminAccounts(bundle.admins);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAllAdminData();
    } else if (!authLoading) {
      let active = true;
      setBootstrapChecking(true);
      isAdminBootstrapInitialized()
        .then((initialized) => {
          if (active) setBootstrapInitialized(initialized);
        })
        .finally(() => {
          if (active) setBootstrapChecking(false);
        });
      return () => {
        active = false;
      };
    }
  }, [user, authLoading, loadAllAdminData]);

  async function handleAdminUsernameSignIn(e: FormEvent) {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      await signInAdminUsername(adminUsername, adminPassword);
      setAdminPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid admin username or password.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handlePrimaryAdminSetup(e: FormEvent) {
    e.preventDefault();
    setAuthError('');
    if (adminPassword !== setupConfirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthSubmitting(true);
    try {
      await initializePrimaryAdmin({
        displayName: setupDisplayName,
        username: adminUsername,
        password: adminPassword,
      });
      setBootstrapInitialized(true);
      setAdminPassword('');
      setSetupConfirmPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to create primary admin username.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleAssignAdmin(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setActionError('');
    setAssigningAdmin(true);
    try {
      await assignAdminAccount(assignForm, user.id);
      setAssignModalOpen(false);
      setAssignForm({ displayName: '', username: '', password: '' });
      await loadAllAdminData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to assign admin username.');
    } finally {
      setAssigningAdmin(false);
    }
  }

  async function handleToggleAdminActive(admin: AdminAccount) {
    setActionError('');
    try {
      await setAdminAccountActive(admin.id, !admin.active);
      await loadAllAdminData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update admin status.');
    }
  }

  async function handleRemoveAdmin(admin: AdminAccount) {
    setActionError('');
    try {
      await removeAdminAccount(admin.id);
      await loadAllAdminData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to remove admin username.');
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setActionError('');
    setPasswordSuccess('');
    if (newPasswordInput !== confirmNewPasswordInput) {
      setActionError('New passwords do not match.');
      return;
    }
    setUpdatingPassword(true);
    try {
      await changeAdminPassword(newPasswordInput);
      setPasswordSuccess('Admin password updated successfully.');
      setNewPasswordInput('');
      setConfirmNewPasswordInput('');
      setPasswordModalOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setUpdatingPassword(false);
    }
  }

  function openNewPropertyModal() {
    setEditingProperty(null);
    setPropForm({
      title: '',
      projectName: '',
      listingIntent: 'buy',
      propertyType: 'Apartment',
      city: 'Bengaluru',
      locality: '',
      address: '',
      price: '',
      bhk: '3',
      bathrooms: '3',
      carpetArea: '',
      builtUpArea: '',
      floorInfo: '',
      parkingDetails: '',
      possessionStatus: 'Ready to Move',
      listingStatus: 'Active',
      featured: false,
      description: '',
      amenities: [],
      images: [],
      lat: '12.9716',
      lng: '77.5946',
    });
    setPropertyModalOpen(true);
  }

  function openEditPropertyModal(p: Property) {
    setEditingProperty(p);
    setPropForm({
      title: p.title,
      projectName: p.projectName,
      listingIntent: p.listingIntent,
      propertyType: p.propertyType,
      city: p.city,
      locality: p.locality,
      address: p.address,
      price: String(p.price),
      bhk: String(p.bhk),
      bathrooms: String(p.bathrooms),
      carpetArea: String(p.carpetArea),
      builtUpArea: String(p.builtUpArea),
      floorInfo: p.floorInfo,
      parkingDetails: p.parkingDetails,
      possessionStatus: p.possessionStatus,
      listingStatus: p.listingStatus,
      featured: p.featured,
      description: p.description,
      amenities: p.amenities || [],
      images: p.images || [],
      lat: String(p.coordinates?.lat || 12.9716),
      lng: String(p.coordinates?.lng || 77.5946),
    });
    setPropertyModalOpen(true);
  }

  async function handleSaveProperty(e: FormEvent) {
    e.preventDefault();
    setSavingProp(true);
    setActionError('');
    try {
      const payload = {
        title: propForm.title,
        projectName: propForm.projectName,
        listingIntent: propForm.listingIntent,
        propertyType: propForm.propertyType,
        city: propForm.city,
        locality: propForm.locality,
        address: propForm.address,
        price: Number(propForm.price),
        bhk: Number(propForm.bhk),
        bathrooms: Number(propForm.bathrooms),
        carpetArea: Number(propForm.carpetArea),
        builtUpArea: Number(propForm.builtUpArea || propForm.carpetArea),
        floorInfo: propForm.floorInfo,
        parkingDetails: propForm.parkingDetails,
        possessionStatus: propForm.possessionStatus,
        listingStatus: propForm.listingStatus,
        featured: propForm.featured,
        description: propForm.description,
        amenities: propForm.amenities,
        images: propForm.images,
        coordinates: {
          lat: Number(propForm.lat) || 12.9716,
          lng: Number(propForm.lng) || 77.5946,
        },
      };

      await saveAdminProperty(editingProperty ? editingProperty.id : null, payload);
      setPropertyModalOpen(false);
      await loadAllAdminData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save property.');
    } finally {
      setSavingProp(false);
    }
  }

  async function handleQuickPropertyPatch(id: string, patch: Partial<Property>) {
    await patchAdminProperty(id, patch);
    await loadAllAdminData();
  }

  async function handleDeleteProperty(id: string) {
    await deleteAdminProperty(id);
    setSelectedPropIds((prev) => prev.filter((x) => x !== id));
    setConfirmDeleteProperty(null);
    await loadAllAdminData();
  }

  async function handleBulkDeleteProperties() {
    if (selectedPropIds.length === 0) return;
    await bulkDeleteAdminProperties(selectedPropIds);
    setSelectedPropIds([]);
    setConfirmBulkDelete(false);
    await loadAllAdminData();
  }

  async function handleEnquiryUpdate(
    id: string,
    patch: { status?: EnquiryStatus; assignedAgentId?: string; note?: string; followUpDate?: string }
  ) {
    const updated = await updateAdminEnquiry(id, patch, user?.name || 'Admin', agents);
    if (selectedEnquiry?.id === id) {
      setSelectedEnquiry(updated);
    }
    await loadAllAdminData();
  }

  async function handleVisitUpdate(
    id: string,
    patch: {
      status?: VisitStatus;
      assignedAgentId?: string;
      preferredDate?: string;
      preferredTime?: string;
    }
  ) {
    await updateAdminVisit(id, patch, agents);
    await loadAllAdminData();
  }

  async function handleSubmissionStatus(id: string, status: 'Approved' | 'Rejected') {
    await updateSellerSubmissionStatus(id, status);
    await loadAllAdminData();
  }

  async function handleConvertSubmission(id: string) {
    await convertSubmissionToProperty(id, true);
    await loadAllAdminData();
    setTab('properties');
  }

  async function handleSaveAgent(e: FormEvent) {
    e.preventDefault();
    setSavingAgent(true);
    setActionError('');
    try {
      const cities = agentForm.cities
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      await saveAdminAgent(editingAgent ? editingAgent.id : null, {
        name: agentForm.name,
        email: agentForm.email,
        phone: agentForm.phone,
        specialization: agentForm.specialization,
        cities,
      });
      setAgentModalOpen(false);
      await loadAllAdminData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save agent.');
    } finally {
      setSavingAgent(false);
    }
  }

  if (authLoading || ((!user || user.role !== 'admin') && bootstrapChecking)) {
    return (
      <div className="min-h-screen bg-[#F7F5F2] flex items-center justify-center">
        <div className="h-8 w-40 bg-[#E5E0D8] rounded animate-pulse" />
      </div>
    );
  }

  // Gate: Require Assigned Admin Username + Password (No Gmail/Google sign-in)
  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#F7F5F2] flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md bg-white border border-[#E5E0D8] rounded-xl p-8 space-y-6">
          <img
            src="/assets/aistudio/Minimalist_Red_Lighthouse_Logo_d23d0353.png"
            alt="Lighthouse Group"
            className="h-9 w-auto object-contain"
          />
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#6B6862]">Protected Operations</p>
            <h1 className="font-display text-3xl font-medium text-[#18181B]">
              {bootstrapInitialized ? 'Admin Username Sign In' : 'Assign Primary Admin Username'}
            </h1>
            <p className="text-xs text-[#52525B] leading-relaxed">
              {bootstrapInitialized
                ? 'Sign in with an administrator username and password assigned in Lighthouse Group Admin Access.'
                : 'Set up your primary administrator username and password. Once created, you can assign additional admin usernames inside the dashboard.'}
            </p>
            {user && user.role !== 'admin' && (
              <p className="text-xs text-[#B91C1C]">
                Currently signed in as {user.email || user.phone || user.name} ({user.role}). Sign out to log in with an assigned Admin username.
              </p>
            )}
          </div>

          {user && user.role !== 'admin' ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => logout()}
                className="w-full py-2.5 bg-[#1E2923] text-white text-sm font-medium rounded-lg hover:bg-[#2C3A32]"
              >
                Sign Out & Switch to Admin Login
              </button>
              <Link
                to={user.role === 'agent' ? '/agent' : '/account'}
                className="block w-full text-center py-2.5 border border-[#E5E0D8] text-sm font-medium rounded-lg"
              >
                Return to Your Portal
              </Link>
            </div>
          ) : bootstrapInitialized ? (
            <form onSubmit={handleAdminUsernameSignIn} className="space-y-4">
              {authError && (
                <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs rounded-lg">
                  {authError}
                </div>
              )}
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">Admin Username</label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  placeholder="Enter assigned username"
                  className="w-full h-11 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">Password</label>
                <div className="relative">
                  <input
                    type={showGatePassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full h-11 pl-3.5 pr-10 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGatePassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B6862]"
                    aria-label="Toggle password visibility"
                  >
                    {showGatePassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-3 bg-[#1E2923] text-white text-sm font-medium rounded-lg hover:bg-[#2C3A32] disabled:opacity-60"
              >
                {authSubmitting ? 'Signing In...' : 'Sign In to Admin Desk'}
              </button>
              <div className="text-center">
                <Link to="/" className="text-xs text-[#6B6862] hover:text-[#18181B]">
                  Return to Public Website
                </Link>
              </div>
            </form>
          ) : (
            <form onSubmit={handlePrimaryAdminSetup} className="space-y-4">
              {authError && (
                <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs rounded-lg">
                  {authError}
                </div>
              )}
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">Full Name</label>
                <input
                  type="text"
                  required
                  value={setupDisplayName}
                  onChange={(e) => setSetupDisplayName(e.target.value)}
                  placeholder="Primary administrator name"
                  className="w-full h-10 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">
                  Primary Admin Username
                </label>
                <input
                  type="text"
                  required
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  placeholder="e.g. lighthouse_admin"
                  className="w-full h-10 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                />
                <p className="text-[11px] text-[#6B6862]">
                  3–32 characters: lowercase letters, numbers, dots, underscores, or hyphens.
                </p>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">Password (min 8 chars)</label>
                <input
                  type={showGatePassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full h-10 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">Confirm Password</label>
                <input
                  type={showGatePassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={setupConfirmPassword}
                  onChange={(e) => setSetupConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full h-10 px-3.5 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                />
              </div>
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-3 bg-[#1E2923] text-white text-sm font-medium rounded-lg hover:bg-[#2C3A32] disabled:opacity-60"
              >
                {authSubmitting ? 'Creating Primary Admin...' : 'Create Primary Admin & Enter'}
              </button>
              <div className="text-center">
                <Link to="/" className="text-xs text-[#6B6862] hover:text-[#18181B]">
                  Return to Public Website
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'properties', label: 'Properties', icon: Home, count: properties.length },
    { id: 'enquiries', label: 'Enquiries', icon: FileText, count: enquiries.length },
    { id: 'visits', label: 'Visits', icon: Calendar, count: visits.length },
    { id: 'sellers', label: 'Seller Submissions', icon: Building2, count: submissions.length },
    { id: 'agents', label: 'Agents', icon: UserCheck, count: agents.length },
    { id: 'customers', label: 'Customers', icon: Users, count: customers.length },
    { id: 'admins', label: 'Admin Access', icon: ShieldCheck, count: adminAccounts.length },
  ];

  const agentLookup = Object.fromEntries(agents.map((a) => [a.id, a]));

  return (
    <div className="min-h-screen bg-[#F7F5F2] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-[#E5E0D8] shrink-0 flex flex-col justify-between">
        <div>
          <div className="p-6 border-b border-[#EFECE6] space-y-2">
            <Link to="/" className="block">
              <img
                src="/assets/aistudio/Minimalist_Red_Lighthouse_Logo_d23d0353.png"
                alt="Lighthouse Group"
                className="h-8 w-auto object-contain"
              />
            </Link>
            <p className="text-[11px] text-[#6B6862]">Admin Operations Desk</p>
          </div>

          <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#1E2923] text-white'
                      : 'text-[#52525B] hover:bg-[#F7F5F2] hover:text-[#18181B]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`tabular-nums text-[11px] ${
                        active ? 'text-white/80' : 'text-[#6B6862]'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-[#EFECE6] hidden lg:block space-y-3">
          <div className="text-xs">
            <p className="font-medium text-[#18181B] truncate">{user.name}</p>
            <p className="text-[#6B6862] truncate">
              {user.username ? `@${user.username}` : 'Administrator'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="flex-1 text-center py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg hover:bg-[#F7F5F2]"
            >
              Public Site
            </Link>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/');
              }}
              className="p-2 border border-[#E5E0D8] rounded-lg hover:bg-[#F7F5F2]"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-6 lg:p-10 space-y-8">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E0D8] pb-5">
          <div>
            <h1 className="font-display text-3xl font-medium text-[#18181B] capitalize">
              {tab === 'sellers'
                ? 'Seller Submissions'
                : tab === 'admins'
                  ? 'Admin Access'
                  : tab}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            {tab === 'properties' || tab === 'overview' ? (
              <button
                type="button"
                onClick={openNewPropertyModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#1E2923] text-white rounded-lg hover:bg-[#2C3A32]"
              >
                <Plus className="w-4 h-4" />
                <span>Add Property</span>
              </button>
            ) : null}
            {tab === 'agents' && (
              <button
                type="button"
                onClick={() => {
                  setEditingAgent(null);
                  setAgentForm({
                    name: '',
                    email: '',
                    phone: '',
                    specialization: 'Residential Advisory',
                    cities: 'Bengaluru',
                  });
                  setAgentModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#1E2923] text-white rounded-lg hover:bg-[#2C3A32]"
              >
                <Plus className="w-4 h-4" />
                <span>Add Agent</span>
              </button>
            )}
            {tab === 'admins' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPasswordSuccess('');
                    setActionError('');
                    setPasswordModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#E5E0D8] bg-white text-[#18181B] rounded-lg hover:bg-[#F7F5F2]"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Change Password</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionError('');
                    setAssignForm({ displayName: '', username: '', password: '' });
                    setAssignModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#1E2923] text-white rounded-lg hover:bg-[#2C3A32]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Assign Username</span>
                </button>
              </>
            )}
          </div>
        </div>

        {passwordSuccess && (
          <div className="border border-[#BBF7D0] bg-[#F0FDF4] text-[#166534] rounded-lg p-3.5 text-xs">
            {passwordSuccess}
          </div>
        )}

        {actionError && (
          <div className="border border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B] rounded-lg p-3.5 text-xs">
            {actionError}
          </div>
        )}

        {loadingData && !stats ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-24 bg-white border border-[#E5E0D8] rounded-xl animate-pulse" />
            ))}
          </div>
        ) : tab === 'overview' && stats ? (
          <div className="space-y-8">
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { label: 'Total Properties', value: stats.totalProperties },
                { label: 'Active Listings', value: stats.activeListings },
                { label: 'Total Enquiries', value: stats.totalEnquiries },
                { label: 'Pending Enquiries', value: stats.pendingEnquiries },
                { label: 'Scheduled Visits', value: stats.scheduledVisits },
                { label: 'New Seller Submissions', value: stats.newSellerSubmissions },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-1">
                  <span className="text-xs text-[#6B6862]">{kpi.label}</span>
                  <div className="text-3xl font-semibold text-[#18181B] tabular-nums">
                    {kpi.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#18181B]">Recent Enquiries</h2>
                  <button
                    type="button"
                    onClick={() => setTab('enquiries')}
                    className="text-xs font-medium text-[#1E2923] hover:underline"
                  >
                    Manage All
                  </button>
                </div>
                {enquiries.length === 0 ? (
                  <p className="text-xs text-[#6B6862]">No customer enquiries logged yet.</p>
                ) : (
                  <div className="divide-y divide-[#EFECE6]">
                    {enquiries.slice(0, 5).map((e) => (
                      <div key={e.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <div className="font-medium text-[#18181B]">{e.fullName}</div>
                          <div className="text-[#6B6862]">{e.propertyTitle || 'General Contact'}</div>
                        </div>
                        <span className="font-medium text-[#1E2923]">{e.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#18181B]">Upcoming Visits</h2>
                  <button
                    type="button"
                    onClick={() => setTab('visits')}
                    className="text-xs font-medium text-[#1E2923] hover:underline"
                  >
                    Manage All
                  </button>
                </div>
                {visits.length === 0 ? (
                  <p className="text-xs text-[#6B6862]">No visits scheduled yet.</p>
                ) : (
                  <div className="divide-y divide-[#EFECE6]">
                    {visits.slice(0, 5).map((v) => (
                      <div key={v.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <div className="font-medium text-[#18181B]">{v.propertyTitle}</div>
                          <div className="text-[#6B6862]">
                            {v.customerName} · {formatDate(v.preferredDate)} ({v.preferredTime})
                          </div>
                        </div>
                        <span className="font-medium text-[#1E2923]">{v.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : tab === 'properties' ? (
          properties.length === 0 ? (
            <div className="bg-white border border-[#E5E0D8] rounded-xl p-12 text-center space-y-3">
              <h2 className="font-display text-2xl font-medium text-[#18181B]">
                No properties in catalogue
              </h2>
              <p className="text-sm text-[#52525B]">
                Add your first verified residence or convert an approved seller submission.
              </p>
              <button
                type="button"
                onClick={openNewPropertyModal}
                className="px-5 py-2.5 text-xs font-medium bg-[#1E2923] text-white rounded-lg"
              >
                Add First Property
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Property Inventory Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E5E0D8] rounded-xl p-3.5">
                <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
                  <div className="relative flex-1 max-w-xs">
                    <Search className="w-3.5 h-3.5 text-[#6B6862] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={propSearch}
                      onChange={(e) => setPropSearch(e.target.value)}
                      placeholder="Search title, city, locality..."
                      className="w-full h-9 pl-8 pr-3 text-xs bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg focus:outline-none focus:border-[#1E2923]"
                    />
                  </div>
                  <select
                    value={propStatusFilter}
                    onChange={(e) => setPropStatusFilter(e.target.value as 'All' | ListingStatus)}
                    className="h-9 px-3 text-xs bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  >
                    <option value="All">All Statuses</option>
                    {LISTING_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedPropIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmBulkDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#FEF2F2] text-[#B91C1C] border border-[#FCA5A5] rounded-lg hover:bg-[#FEE2E2]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove Selected ({selectedPropIds.length})</span>
                  </button>
                )}
              </div>

              <div className="bg-white border border-[#E5E0D8] rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E0D8] text-[11px] font-medium text-[#6B6862]">
                      <th className="py-3 px-4 w-10">
                        <input
                          type="checkbox"
                          aria-label="Select all properties"
                          checked={
                            properties.length > 0 && selectedPropIds.length === properties.length
                          }
                          onChange={(e) =>
                            setSelectedPropIds(
                              e.target.checked ? properties.map((p) => p.id) : []
                            )
                          }
                          className="rounded border-[#E5E0D8]"
                        />
                      </th>
                      <th className="py-3 px-4">Residence</th>
                      <th className="py-3 px-4">Location</th>
                      <th className="py-3 px-4 text-right">Price</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Featured</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6] text-xs">
                    {properties
                      .filter((p) => {
                        if (propStatusFilter !== 'All' && p.listingStatus !== propStatusFilter) {
                          return false;
                        }
                        if (propSearch.trim()) {
                          const q = propSearch.trim().toLowerCase();
                          return (
                            p.title.toLowerCase().includes(q) ||
                            p.city.toLowerCase().includes(q) ||
                            p.locality.toLowerCase().includes(q) ||
                            p.projectName.toLowerCase().includes(q)
                          );
                        }
                        return true;
                      })
                      .map((p) => (
                        <tr key={p.id} className="hover:bg-[#F7F5F2]/60">
                          <td className="py-3 px-4">
                            <input
                              type="checkbox"
                              aria-label={`Select ${p.title}`}
                              checked={selectedPropIds.includes(p.id)}
                              onChange={(e) =>
                                setSelectedPropIds((prev) =>
                                  e.target.checked
                                    ? [...prev, p.id]
                                    : prev.filter((id) => id !== p.id)
                                )
                              }
                              className="rounded border-[#E5E0D8]"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-[#18181B]">{p.title}</div>
                            <div className="text-[#6B6862] tabular-nums">
                              {p.bhk} BHK {p.propertyType} · {formatArea(p.carpetArea)}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[#52525B]">
                            {p.locality}, {p.city}
                          </td>
                          <td className="py-3 px-4 text-right font-medium tabular-nums">
                            {formatINR(p.price, p.listingIntent)}
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={p.listingStatus}
                              onChange={(e) =>
                                handleQuickPropertyPatch(p.id, {
                                  listingStatus: e.target.value as ListingStatus,
                                })
                              }
                              className="h-8 px-2 text-xs bg-[#F7F5F2] border border-[#E5E0D8] rounded"
                            >
                              {LISTING_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickPropertyPatch(p.id, { featured: !p.featured })
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium ${
                                p.featured
                                  ? 'bg-[#1E2923] text-white border-[#1E2923]'
                                  : 'bg-white text-[#6B6862] border-[#E5E0D8]'
                              }`}
                            >
                              <Star className={`w-3 h-3 ${p.featured ? 'fill-current' : ''}`} />
                              <span>{p.featured ? 'Featured' : 'Standard'}</span>
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {p.listingStatus !== 'Draft' && (
                                <Link
                                  to={`/properties/${p.id}`}
                                  className="p-1.5 border border-[#E5E0D8] rounded hover:bg-[#EFECE6]"
                                  aria-label="View live listing"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </Link>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditPropertyModal(p)}
                                className="p-1.5 border border-[#E5E0D8] rounded hover:bg-[#EFECE6]"
                                aria-label="Edit property"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProperty(p)}
                                className="inline-flex items-center gap-1 px-2 py-1 border border-[#E5E0D8] rounded text-[#B91C1C] hover:bg-[#FEF2F2]"
                                aria-label="Remove property"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Remove</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )
        ) : tab === 'enquiries' ? (
          enquiries.length === 0 ? (
            <div className="bg-white border border-[#E5E0D8] rounded-xl p-12 text-center text-sm text-[#6B6862]">
              No customer enquiries recorded yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white border border-[#E5E0D8] rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E0D8] text-[11px] font-medium text-[#6B6862]">
                      <th className="py-3 px-4">Client</th>
                      <th className="py-3 px-4">Property / Source</th>
                      <th className="py-3 px-4">Advisor</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6] text-xs">
                    {enquiries.map((enq) => (
                      <tr
                        key={enq.id}
                        onClick={() => {
                          setSelectedEnquiry(enq);
                          setFollowUpInput(enq.followUpDate || '');
                        }}
                        className={`cursor-pointer hover:bg-[#F7F5F2] ${
                          selectedEnquiry?.id === enq.id ? 'bg-[#F7F5F2]' : ''
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#18181B]">{enq.fullName}</div>
                          <div className="text-[#6B6862]">{enq.phone}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-[#18181B]">{enq.propertyTitle || 'General Enquiry'}</div>
                          <div className="text-[#6B6862]">{formatDate(enq.createdAt)}</div>
                        </td>
                        <td className="py-3 px-4 text-[#52525B]">
                          {enq.assignedAgentId ? agentLookup[enq.assignedAgentId]?.name || 'Assigned' : 'Unassigned'}
                        </td>
                        <td className="py-3 px-4 font-medium text-[#1E2923]">{enq.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="lg:col-span-5 bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-5">
                {selectedEnquiry ? (
                  <>
                    <div className="border-b border-[#EFECE6] pb-4 space-y-1">
                      <h2 className="font-display text-2xl font-medium text-[#18181B]">
                        {selectedEnquiry.fullName}
                      </h2>
                      <p className="text-xs text-[#52525B]">
                        {selectedEnquiry.email} · {selectedEnquiry.phone}
                      </p>
                      <p className="text-xs text-[#6B6862]">
                        {selectedEnquiry.propertyTitle || 'General Advisory Enquiry'}
                      </p>
                    </div>

                    {selectedEnquiry.requirements && (
                      <div className="text-xs text-[#3F3F46] bg-[#F7F5F2] p-3.5 rounded-lg whitespace-pre-line">
                        {selectedEnquiry.requirements}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-[#6B6862]">Status</label>
                        <select
                          value={selectedEnquiry.status}
                          onChange={(e) =>
                            handleEnquiryUpdate(selectedEnquiry.id, {
                              status: e.target.value as EnquiryStatus,
                            })
                          }
                          className="w-full h-9 px-2.5 text-xs bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                        >
                          {ENQUIRY_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-[#6B6862]">
                          Assign Agent
                        </label>
                        <select
                          value={selectedEnquiry.assignedAgentId || ''}
                          onChange={(e) =>
                            handleEnquiryUpdate(selectedEnquiry.id, {
                              assignedAgentId: e.target.value,
                            })
                          }
                          className="w-full h-9 px-2.5 text-xs bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                        >
                          <option value="">Unassigned</option>
                          {agents.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex items-end gap-2">
                      <div className="flex-1 space-y-1">
                        <label className="block text-[11px] font-medium text-[#6B6862]">
                          Follow-Up Date
                        </label>
                        <input
                          type="date"
                          value={followUpInput}
                          onChange={(e) => setFollowUpInput(e.target.value)}
                          className="w-full h-9 px-2.5 text-xs bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleEnquiryUpdate(selectedEnquiry.id, { followUpDate: followUpInput })
                        }
                        className="h-9 px-3 text-xs font-medium border border-[#E5E0D8] rounded-lg hover:bg-[#F7F5F2]"
                      >
                        Set
                      </button>
                    </div>

                    <div className="space-y-2 border-t border-[#EFECE6] pt-4">
                      <label className="block text-[11px] font-medium text-[#6B6862]">
                        Internal Notes
                      </label>
                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {selectedEnquiry.notes.length === 0 ? (
                          <p className="text-xs text-[#6B6862]">No internal notes yet.</p>
                        ) : (
                          selectedEnquiry.notes.map((n) => (
                            <div key={n.id} className="text-xs bg-[#F7F5F2] p-2.5 rounded-lg">
                              <div className="text-[#18181B]">{n.text}</div>
                              <div className="text-[10px] text-[#6B6862] pt-1">
                                {n.authorName} · {formatDate(n.createdAt)}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          placeholder="Add internal note..."
                          className="flex-1 h-9 px-3 text-xs bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!noteInput.trim()) return;
                            await handleEnquiryUpdate(selectedEnquiry.id, { note: noteInput });
                            setNoteInput('');
                          }}
                          className="h-9 px-3.5 text-xs font-medium bg-[#1E2923] text-white rounded-lg"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#6B6862] py-8 text-center">
                    Select an enquiry to view client details, assign an agent, and add notes.
                  </p>
                )}
              </div>
            </div>
          )
        ) : tab === 'visits' ? (
          visits.length === 0 ? (
            <div className="bg-white border border-[#E5E0D8] rounded-xl p-12 text-center text-sm text-[#6B6862]">
              No property visits scheduled yet.
            </div>
          ) : (
            <div className="bg-white border border-[#E5E0D8] rounded-xl overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E0D8] text-[11px] font-medium text-[#6B6862]">
                    <th className="py-3 px-4">Property</th>
                    <th className="py-3 px-4">Client</th>
                    <th className="py-3 px-4">Schedule</th>
                    <th className="py-3 px-4">Viewing Agent</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Reschedule</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6] text-xs">
                  {visits.map((v) => (
                    <tr key={v.id}>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#18181B]">{v.propertyTitle}</div>
                        <div className="text-[#6B6862]">{v.propertyLocation}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-[#18181B]">{v.customerName}</div>
                        <div className="text-[#6B6862]">{v.customerPhone}</div>
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        <div>{formatDate(v.preferredDate)}</div>
                        <div className="text-[#6B6862]">{v.preferredTime}</div>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={v.assignedAgentId || ''}
                          onChange={(e) =>
                            handleVisitUpdate(v.id, { assignedAgentId: e.target.value })
                          }
                          className="h-8 px-2 text-xs bg-[#F7F5F2] border border-[#E5E0D8] rounded"
                        >
                          <option value="">Unassigned</option>
                          {agents.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={v.status}
                          onChange={(e) =>
                            handleVisitUpdate(v.id, { status: e.target.value as VisitStatus })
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
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVisit(v);
                            setVisitDateInput(v.preferredDate);
                            setVisitTimeInput(v.preferredTime);
                          }}
                          className="px-2.5 py-1 text-xs border border-[#E5E0D8] rounded hover:bg-[#F7F5F2]"
                        >
                          Change Time
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : tab === 'sellers' ? (
          submissions.length === 0 ? (
            <div className="bg-white border border-[#E5E0D8] rounded-xl p-12 text-center text-sm text-[#6B6862]">
              No seller property submissions yet.
            </div>
          ) : (
            <div className="space-y-4">
              {submissions.map((sub) => (
                <div
                  key={sub.id}
                  className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-xs text-[#6B6862]">
                        Status: <strong className="text-[#18181B]">{sub.status}</strong> · Submitted{' '}
                        {formatDate(sub.createdAt)}
                      </div>
                      <h3 className="font-display text-2xl font-medium text-[#18181B]">
                        {sub.bhk} BHK {sub.propertyType} in {sub.locality}, {sub.city}
                      </h3>
                      <p className="text-xs text-[#52525B]">
                        Owner: {sub.ownerName} · {sub.phone} · {sub.email}
                      </p>
                      <p className="text-sm font-medium text-[#18181B] tabular-nums pt-1">
                        Expected Price: {formatINR(sub.expectedPrice)} · {formatArea(sub.propertySize)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {sub.status === 'Pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSubmissionStatus(sub.id, 'Approved')}
                            className="px-3.5 py-2 text-xs font-medium bg-[#1E2923] text-white rounded-lg"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSubmissionStatus(sub.id, 'Rejected')}
                            className="px-3.5 py-2 text-xs font-medium border border-[#E5E0D8] text-[#B91C1C] rounded-lg"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {(sub.status === 'Approved' || sub.status === 'Pending') &&
                        !sub.convertedPropertyId && (
                          <button
                            type="button"
                            onClick={() => handleConvertSubmission(sub.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#1E2923] text-[#1E2923] rounded-lg hover:bg-[#F7F5F2]"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            <span>Convert to Listing</span>
                          </button>
                        )}
                      {sub.convertedPropertyId && (
                        <Link
                          to={`/properties/${sub.convertedPropertyId}`}
                          className="px-3.5 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg"
                        >
                          View Converted Listing
                        </Link>
                      )}
                    </div>
                  </div>

                  {sub.description && (
                    <p className="text-xs text-[#52525B] leading-relaxed">{sub.description}</p>
                  )}

                  {sub.images.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                      {sub.images.map((img, i) => (
                        <img
                          key={`${img}-${i}`}
                          src={img}
                          alt={`Seller property photo ${i + 1}`}
                          referrerPolicy="no-referrer"
                          className="aspect-[4/3] w-full object-cover rounded-lg border border-[#E5E0D8]"
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        ) : tab === 'agents' ? (
          agents.length === 0 ? (
            <div className="bg-white border border-[#E5E0D8] rounded-xl p-12 text-center space-y-3">
              <h2 className="font-display text-2xl font-medium text-[#18181B]">No agents added yet</h2>
              <p className="text-sm text-[#52525B]">
                Create advisor accounts to assign property enquiries and client visits.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-[#E5E0D8] rounded-xl overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E0D8] text-[11px] font-medium text-[#6B6862]">
                    <th className="py-3 px-4">Advisor</th>
                    <th className="py-3 px-4">Specialization & Cities</th>
                    <th className="py-3 px-4 text-right">Enquiries</th>
                    <th className="py-3 px-4 text-right">Visits</th>
                    <th className="py-3 px-4 text-right">Completed</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6] text-xs">
                  {agents.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#18181B]">{a.name}</div>
                        <div className="text-[#6B6862]">
                          {a.email} · {a.phone}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#52525B]">
                        <div>{a.specialization}</div>
                        <div className="text-[#6B6862]">{a.cities.join(', ')}</div>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">{a.enquiryCount}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{a.visitCount}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{a.completedVisits}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAgent(a);
                            setAgentForm({
                              name: a.name,
                              email: a.email,
                              phone: a.phone,
                              specialization: a.specialization,
                              cities: a.cities.join(', '),
                            });
                            setAgentModalOpen(true);
                          }}
                          className="px-2.5 py-1 border border-[#E5E0D8] rounded hover:bg-[#F7F5F2]"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : tab === 'customers' ? (
          <div className="bg-white border border-[#E5E0D8] rounded-xl overflow-x-auto">
            {customers.length === 0 ? (
              <div className="p-12 text-center text-sm text-[#6B6862]">
                No customer accounts registered yet.
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E0D8] text-[11px] font-medium text-[#6B6862]">
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">City</th>
                    <th className="py-3 px-4">Joined</th>
                    <th className="py-3 px-4 text-right">Enquiries</th>
                    <th className="py-3 px-4 text-right">Visits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6] text-xs">
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#18181B]">{c.name}</div>
                        <div className="text-[#6B6862]">
                          {c.email && c.phone
                            ? `${c.email} · ${c.phone}`
                            : c.email || c.phone || '—'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#52525B]">{c.city || '—'}</td>
                      <td className="py-3 px-4 text-[#6B6862]">{formatDate(c.createdAt)}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{c.enquiryCount}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{c.visitCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-white border border-[#E5E0D8] rounded-xl overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E0D8] text-[11px] font-medium text-[#6B6862]">
                    <th className="py-3 px-4">Administrator</th>
                    <th className="py-3 px-4">Assigned Username</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Created</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6] text-xs">
                  {adminAccounts.map((adm) => (
                    <tr key={adm.id}>
                      <td className="py-3 px-4 font-medium text-[#18181B]">
                        {adm.displayName}
                        {adm.id === user.id && (
                          <span className="ml-2 text-[10px] font-normal text-[#6B6862]">(You)</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-[#18181B]">@{adm.username}</td>
                      <td className="py-3 px-4 text-[#52525B]">
                        {adm.isPrimary ? 'Primary Admin' : 'Assigned Admin'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium ${
                            adm.active
                              ? 'bg-[#F0FDF4] text-[#166534]'
                              : 'bg-[#FEF2F2] text-[#991B1B]'
                          }`}
                        >
                          {adm.active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#6B6862]">{formatDate(adm.createdAt)}</td>
                      <td className="py-3 px-4 text-right space-x-2">
                        {!adm.isPrimary && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleAdminActive(adm)}
                              className="px-2.5 py-1 border border-[#E5E0D8] rounded hover:bg-[#F7F5F2]"
                            >
                              {adm.active ? 'Disable' : 'Enable'}
                            </button>
                            {adm.id !== user.id && (
                              <button
                                type="button"
                                onClick={() => handleRemoveAdmin(adm)}
                                className="px-2.5 py-1 border border-[#FECACA] text-[#B91C1C] rounded hover:bg-[#FEF2F2]"
                              >
                                Remove
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-[#6B6862]">
              Google / Gmail sign-in is disabled for administration. Only usernames assigned here can sign in at <span className="font-mono">/admin</span>.
            </p>
          </div>
        )}
      </main>

      {/* Add / Edit Property Modal */}
      {propertyModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E0D8] rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-[#EFECE6] pb-4">
              <h2 className="font-display text-2xl font-medium text-[#18181B]">
                {editingProperty ? 'Edit Property Listing' : 'Add New Property Listing'}
              </h2>
              <button
                type="button"
                onClick={() => setPropertyModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#F7F5F2]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProperty} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Property Title</label>
                  <input
                    type="text"
                    required
                    value={propForm.title}
                    onChange={(e) => setPropForm({ ...propForm, title: e.target.value })}
                    placeholder="e.g. Sunlit 3 BHK Garden Residence"
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Project / Building Name</label>
                  <input
                    type="text"
                    value={propForm.projectName}
                    onChange={(e) => setPropForm({ ...propForm, projectName: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Intent</label>
                  <select
                    value={propForm.listingIntent}
                    onChange={(e) =>
                      setPropForm({ ...propForm, listingIntent: e.target.value as ListingIntent })
                    }
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  >
                    <option value="buy">For Sale</option>
                    <option value="rent">For Rent</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Property Type</label>
                  <select
                    value={propForm.propertyType}
                    onChange={(e) =>
                      setPropForm({ ...propForm, propertyType: e.target.value as PropertyType })
                    }
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  >
                    {PROPERTY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Listing Status</label>
                  <select
                    value={propForm.listingStatus}
                    onChange={(e) =>
                      setPropForm({ ...propForm, listingStatus: e.target.value as ListingStatus })
                    }
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  >
                    {LISTING_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">City</label>
                  <select
                    value={propForm.city}
                    onChange={(e) => {
                      const nextCity = e.target.value;
                      const coords = CITY_COORDINATES[nextCity];
                      setPropForm({
                        ...propForm,
                        city: nextCity,
                        lat: coords ? String(coords.lat) : propForm.lat,
                        lng: coords ? String(coords.lng) : propForm.lng,
                      });
                    }}
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  >
                    {INDIAN_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Locality</label>
                  <input
                    type="text"
                    required
                    value={propForm.locality}
                    onChange={(e) => setPropForm({ ...propForm, locality: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Price (INR)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={propForm.price}
                    onChange={(e) => setPropForm({ ...propForm, price: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">Street Address</label>
                <input
                  type="text"
                  value={propForm.address}
                  onChange={(e) => setPropForm({ ...propForm, address: e.target.value })}
                  className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">BHK</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={propForm.bhk}
                    onChange={(e) => setPropForm({ ...propForm, bhk: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Bathrooms</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={propForm.bathrooms}
                    onChange={(e) => setPropForm({ ...propForm, bathrooms: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Carpet Area (sq.ft.)</label>
                  <input
                    type="number"
                    min="100"
                    required
                    value={propForm.carpetArea}
                    onChange={(e) => setPropForm({ ...propForm, carpetArea: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Built-up Area (sq.ft.)</label>
                  <input
                    type="number"
                    min="100"
                    value={propForm.builtUpArea}
                    onChange={(e) => setPropForm({ ...propForm, builtUpArea: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Floor Info</label>
                  <input
                    type="text"
                    value={propForm.floorInfo}
                    onChange={(e) => setPropForm({ ...propForm, floorInfo: e.target.value })}
                    placeholder="e.g. 6th of 14 Floors"
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Parking Details</label>
                  <input
                    type="text"
                    value={propForm.parkingDetails}
                    onChange={(e) => setPropForm({ ...propForm, parkingDetails: e.target.value })}
                    placeholder="e.g. 2 Covered Basement Bays"
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Possession Status</label>
                  <select
                    value={propForm.possessionStatus}
                    onChange={(e) =>
                      setPropForm({
                        ...propForm,
                        possessionStatus: e.target.value as PossessionStatus,
                      })
                    }
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  >
                    {POSSESSION_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Latitude</label>
                  <input
                    type="text"
                    value={propForm.lat}
                    onChange={(e) => setPropForm({ ...propForm, lat: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Longitude</label>
                  <input
                    type="text"
                    value={propForm.lng}
                    onChange={(e) => setPropForm({ ...propForm, lng: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">Description</label>
                <textarea
                  rows={3}
                  value={propForm.description}
                  onChange={(e) => setPropForm({ ...propForm, description: e.target.value })}
                  className="w-full p-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#52525B]">Amenities</label>
                <div className="flex flex-wrap gap-2">
                  {COMMON_AMENITIES.map((am) => {
                    const selected = propForm.amenities.includes(am);
                    return (
                      <button
                        key={am}
                        type="button"
                        onClick={() =>
                          setPropForm({
                            ...propForm,
                            amenities: selected
                              ? propForm.amenities.filter((x) => x !== am)
                              : [...propForm.amenities, am],
                          })
                        }
                        className={`px-3 py-1.5 text-xs rounded-lg border ${
                          selected
                            ? 'bg-[#1E2923] text-white border-[#1E2923]'
                            : 'bg-[#F7F5F2] text-[#52525B] border-[#E5E0D8]'
                        }`}
                      >
                        {am}
                      </button>
                    );
                  })}
                </div>
              </div>

              <ImageUploader
                images={propForm.images}
                onChange={(images) => setPropForm({ ...propForm, images })}
                maxImages={12}
              />

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#52525B]">
                  Or Add Photo URL (HTTPS)
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 h-9 px-3 text-xs bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = imageUrlInput.trim();
                      if (trimmed.startsWith('https://') && propForm.images.length < 12) {
                        setPropForm({ ...propForm, images: [...propForm.images, trimmed] });
                        setImageUrlInput('');
                      }
                    }}
                    className="px-3.5 h-9 text-xs font-medium border border-[#E5E0D8] rounded-lg hover:bg-[#F7F5F2]"
                  >
                    Add URL
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[#18181B]">
                <input
                  type="checkbox"
                  checked={propForm.featured}
                  onChange={(e) => setPropForm({ ...propForm, featured: e.target.checked })}
                  className="rounded border-[#E5E0D8]"
                />
                <span>Feature this residence on the Homepage</span>
              </label>

              <div className="pt-2 flex justify-end gap-3 border-t border-[#EFECE6]">
                <button
                  type="button"
                  onClick={() => setPropertyModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProp}
                  className="px-5 py-2 text-xs font-medium bg-[#1E2923] text-white rounded-lg"
                >
                  {savingProp ? 'Saving...' : editingProperty ? 'Save Changes' : 'Create Property'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Visit Reschedule Modal */}
      {editingVisit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E0D8] rounded-xl w-full max-w-sm p-6 space-y-4">
            <h3 className="font-display text-2xl font-medium text-[#18181B]">Reschedule Visit</h3>
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">New Date</label>
                <input
                  type="date"
                  value={visitDateInput}
                  onChange={(e) => setVisitDateInput(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">New Time</label>
                <input
                  type="text"
                  value={visitTimeInput}
                  onChange={(e) => setVisitTimeInput(e.target.value)}
                  placeholder="11:30 AM"
                  className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingVisit(null)}
                className="px-4 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await handleVisitUpdate(editingVisit.id, {
                    preferredDate: visitDateInput,
                    preferredTime: visitTimeInput,
                    status: 'Rescheduled',
                  });
                  setEditingVisit(null);
                }}
                className="px-4 py-2 text-xs font-medium bg-[#1E2923] text-white rounded-lg"
              >
                Save Schedule
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Agent Add / Edit Modal */}
      {agentModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E0D8] rounded-xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#EFECE6] pb-3">
              <h3 className="font-display text-2xl font-medium text-[#18181B]">
                {editingAgent ? 'Edit Advisor' : 'Add Real-Estate Agent'}
              </h3>
              <button
                type="button"
                onClick={() => setAgentModalOpen(false)}
                className="p-1 rounded hover:bg-[#F7F5F2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAgent} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">Full Name</label>
                <input
                  type="text"
                  required
                  value={agentForm.name}
                  onChange={(e) => setAgentForm({ ...agentForm, name: e.target.value })}
                  className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                />
              </div>
              {!editingAgent && (
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#52525B]">Work Email</label>
                  <input
                    type="email"
                    required
                    value={agentForm.email}
                    onChange={(e) => setAgentForm({ ...agentForm, email: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  />
                </div>
              )}
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={agentForm.phone}
                  onChange={(e) => setAgentForm({ ...agentForm, phone: e.target.value })}
                  className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">Specialization</label>
                <input
                  type="text"
                  value={agentForm.specialization}
                  onChange={(e) => setAgentForm({ ...agentForm, specialization: e.target.value })}
                  className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">
                  Cities (comma-separated)
                </label>
                <input
                  type="text"
                  value={agentForm.cities}
                  onChange={(e) => setAgentForm({ ...agentForm, cities: e.target.value })}
                  className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                />
              </div>
              {!editingAgent && (
                <p className="text-[11px] text-[#6B6862] leading-relaxed">
                  The advisor can sign in to the Agent Workspace using Google Sign-In with this work email address.
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAgentModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAgent}
                  className="px-4 py-2 text-xs font-medium bg-[#1E2923] text-white rounded-lg"
                >
                  {savingAgent ? 'Saving...' : editingAgent ? 'Update Advisor' : 'Create Advisor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Single Property Removal Confirmation */}
      {confirmDeleteProperty && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E0D8] rounded-xl w-full max-w-sm p-6 space-y-4">
            <h3 className="font-display text-2xl font-medium text-[#18181B]">
              Remove Property?
            </h3>
            <p className="text-xs text-[#52525B] leading-relaxed">
              Are you sure you want to permanently remove{' '}
              <strong className="text-[#18181B]">{confirmDeleteProperty.title}</strong> from the Lighthouse Group catalogue? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteProperty(null)}
                className="px-4 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteProperty(confirmDeleteProperty.id)}
                className="px-4 py-2 text-xs font-medium bg-[#B91C1C] text-white rounded-lg hover:bg-[#991B1B]"
              >
                Remove Property
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Property Removal Confirmation */}
      {confirmBulkDelete && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E0D8] rounded-xl w-full max-w-sm p-6 space-y-4">
            <h3 className="font-display text-2xl font-medium text-[#18181B]">
              Remove Selected Properties?
            </h3>
            <p className="text-xs text-[#52525B] leading-relaxed">
              Permanently remove {selectedPropIds.length} selected{' '}
              {selectedPropIds.length === 1 ? 'property' : 'properties'} from the catalogue?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmBulkDelete(false)}
                className="px-4 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBulkDeleteProperties}
                className="px-4 py-2 text-xs font-medium bg-[#B91C1C] text-white rounded-lg hover:bg-[#991B1B]"
              >
                Confirm Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assign New Admin Username Modal */}
      {assignModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E0D8] rounded-xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#EFECE6] pb-3">
              <h3 className="font-display text-2xl font-medium text-[#18181B]">
                Assign Admin Username
              </h3>
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="p-1 rounded hover:bg-[#F7F5F2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAssignAdmin} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">Full Name</label>
                <input
                  type="text"
                  required
                  value={assignForm.displayName}
                  onChange={(e) => setAssignForm({ ...assignForm, displayName: e.target.value })}
                  placeholder="e.g. Rohan Mehta"
                  className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">Username</label>
                <input
                  type="text"
                  required
                  value={assignForm.username}
                  onChange={(e) => setAssignForm({ ...assignForm, username: e.target.value })}
                  placeholder="e.g. rohan_admin"
                  className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                />
                <p className="text-[11px] text-[#6B6862]">
                  3–32 characters: letters, numbers, dots, underscores, or hyphens.
                </p>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">
                  Initial Password (min 8 chars)
                </label>
                <div className="relative">
                  <input
                    type={showAssignPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={assignForm.password}
                    onChange={(e) => setAssignForm({ ...assignForm, password: e.target.value })}
                    placeholder="Assign initial password"
                    className="w-full h-10 pl-3 pr-10 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAssignPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B6862]"
                  >
                    {showAssignPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assigningAdmin}
                  className="px-4 py-2 text-xs font-medium bg-[#1E2923] text-white rounded-lg disabled:opacity-60"
                >
                  {assigningAdmin ? 'Assigning...' : 'Assign Username'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Admin Password Modal */}
      {passwordModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E0D8] rounded-xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFECE6] pb-3">
              <h3 className="font-display text-2xl font-medium text-[#18181B]">
                Change Password
              </h3>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                className="p-1 rounded hover:bg-[#F7F5F2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#52525B]">Confirm Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmNewPasswordInput}
                  onChange={(e) => setConfirmNewPasswordInput(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#F7F5F2] border border-[#E5E0D8] rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPasswordModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-[#E5E0D8] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingPassword}
                  className="px-4 py-2 text-xs font-medium bg-[#1E2923] text-white rounded-lg disabled:opacity-60"
                >
                  {updatingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
