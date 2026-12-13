import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  adminUsernameToAuthEmail,
  createSecondaryProvisionerAuth,
  db,
  formatFirebaseAuthError,
  handleFirestoreError,
  normalizeAdminUsername,
  OperationType,
  storage,
} from '../firebase';
import type {
  AdminAccount,
  Agent,
  AppNotification,
  Enquiry,
  EnquiryNote,
  EnquirySource,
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
import { CITY_COORDINATES } from '../utils/format';

function generateId(): string {
  return crypto.randomUUID();
}

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function cleanNum(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

function mapProperty(id: string, data: Record<string, unknown>): Property {
  const coords = (data.coordinates as { lat?: number; lng?: number } | undefined) || {};
  return {
    id,
    title: String(data.title || ''),
    projectName: String(data.projectName || ''),
    listingIntent: (data.listingIntent as ListingIntent) || 'buy',
    propertyType: (data.propertyType as PropertyType) || 'Apartment',
    city: String(data.city || ''),
    locality: String(data.locality || ''),
    address: String(data.address || ''),
    price: Number(data.price || 0),
    bhk: Number(data.bhk || 0),
    bathrooms: Number(data.bathrooms || 0),
    carpetArea: Number(data.carpetArea || 0),
    builtUpArea: Number(data.builtUpArea || 0),
    floorInfo: String(data.floorInfo || ''),
    parkingDetails: String(data.parkingDetails || ''),
    possessionStatus: (data.possessionStatus as PossessionStatus) || 'Ready to Move',
    listingStatus: (data.listingStatus as ListingStatus) || 'Active',
    featured: Boolean(data.featured),
    description: String(data.description || ''),
    amenities: Array.isArray(data.amenities) ? data.amenities.map(String) : [],
    images: Array.isArray(data.images) ? data.images.map(String) : [],
    coordinates: {
      lat: Number(coords.lat ?? 12.9716),
      lng: Number(coords.lng ?? 77.5946),
    },
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapEnquiry(id: string, data: Record<string, unknown>): Enquiry {
  return {
    id,
    customerId: data.customerId ? String(data.customerId) : undefined,
    fullName: String(data.fullName || ''),
    phone: String(data.phone || ''),
    email: String(data.email || ''),
    propertyId: data.propertyId ? String(data.propertyId) : undefined,
    propertyTitle: data.propertyTitle ? String(data.propertyTitle) : undefined,
    source: (data.source as EnquirySource) || 'general_contact',
    preferredDate: data.preferredDate ? String(data.preferredDate) : undefined,
    preferredTime: data.preferredTime ? String(data.preferredTime) : undefined,
    requirements: data.requirements ? String(data.requirements) : undefined,
    status: (data.status as EnquiryStatus) || 'New',
    assignedAgentId: data.assignedAgentId ? String(data.assignedAgentId) : undefined,
    assignedAgentEmail: data.assignedAgentEmail ? String(data.assignedAgentEmail) : undefined,
    notes: Array.isArray(data.notes) ? (data.notes as EnquiryNote[]) : [],
    followUpDate: data.followUpDate ? String(data.followUpDate) : undefined,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapVisit(id: string, data: Record<string, unknown>): Visit {
  return {
    id,
    enquiryId: String(data.enquiryId || ''),
    customerId: data.customerId ? String(data.customerId) : undefined,
    customerName: String(data.customerName || ''),
    customerPhone: String(data.customerPhone || ''),
    customerEmail: String(data.customerEmail || ''),
    propertyId: String(data.propertyId || ''),
    propertyTitle: String(data.propertyTitle || ''),
    propertyLocation: String(data.propertyLocation || ''),
    preferredDate: String(data.preferredDate || ''),
    preferredTime: String(data.preferredTime || ''),
    assignedAgentId: data.assignedAgentId ? String(data.assignedAgentId) : undefined,
    assignedAgentEmail: data.assignedAgentEmail ? String(data.assignedAgentEmail) : undefined,
    status: (data.status as VisitStatus) || 'Scheduled',
    notes: data.notes ? String(data.notes) : undefined,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapSellerSubmission(id: string, data: Record<string, unknown>): SellerSubmission {
  return {
    id,
    userId: data.userId ? String(data.userId) : undefined,
    ownerName: String(data.ownerName || ''),
    phone: String(data.phone || ''),
    email: String(data.email || ''),
    city: String(data.city || ''),
    locality: String(data.locality || ''),
    address: String(data.address || ''),
    propertyType: (data.propertyType as PropertyType) || 'Apartment',
    bhk: Number(data.bhk || 0),
    propertySize: Number(data.propertySize || 0),
    expectedPrice: Number(data.expectedPrice || 0),
    description: String(data.description || ''),
    images: Array.isArray(data.images) ? data.images.map(String) : [],
    status: (data.status as SellerSubmission['status']) || 'Pending',
    convertedPropertyId: data.convertedPropertyId ? String(data.convertedPropertyId) : undefined,
    linkedEnquiryId: String(data.linkedEnquiryId || ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapAgent(id: string, data: Record<string, unknown>): Agent {
  return {
    id,
    userId: data.userId ? String(data.userId) : undefined,
    name: String(data.name || ''),
    email: String(data.email || ''),
    phone: String(data.phone || ''),
    specialization: String(data.specialization || 'Residential Advisory'),
    cities: Array.isArray(data.cities) ? data.cities.map(String) : [],
    active: Boolean(data.active),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapUser(id: string, data: Record<string, unknown>): PublicUser {
  return {
    id,
    name: String(data.name || ''),
    username: data.username ? String(data.username) : undefined,
    email: String(data.email || ''),
    phone: String(data.phone || ''),
    city: String(data.city || ''),
    role: (data.role as PublicUser['role']) || 'customer',
    agentId: data.agentId ? String(data.agentId) : undefined,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapAdminAccount(id: string, data: Record<string, unknown>): AdminAccount {
  return {
    id,
    username: String(data.username || ''),
    displayName: String(data.displayName || ''),
    active: Boolean(data.active),
    isPrimary: Boolean(data.isPrimary),
    assignedBy: data.assignedBy ? String(data.assignedBy) : undefined,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapNotification(id: string, data: Record<string, unknown>): AppNotification {
  return {
    id,
    userId: String(data.userId || ''),
    title: String(data.title || ''),
    message: String(data.message || ''),
    read: Boolean(data.read),
    link: data.link ? String(data.link) : undefined,
    createdAt: toIsoString(data.createdAt),
  };
}

export async function uploadPropertyImages(
  files: File[],
  folder = 'properties/uploads'
): Promise<string[]> {
  const urls: string[] = [];
  for (const file of files) {
    if (file.size > 5 * 1024 * 1024) {
      throw new Error(`${file.name} exceeds the 5 MB limit.`);
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error(`${file.name} must be a JPEG, PNG, or WebP image.`);
    }
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
    const storagePath = `${folder}/${Date.now()}_${generateId().slice(0, 8)}_${safeName}`;
    try {
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, file, { contentType: file.type });
      const downloadUrl = await getDownloadURL(storageRef);
      urls.push(downloadUrl);
    } catch {
      throw new Error(
        'Firebase Storage upload failed. Verify Firebase Storage is enabled in your Firebase Console, or add an HTTPS photo URL directly.'
      );
    }
  }
  return urls;
}

export async function fetchPublicProperties(filters?: {
  intent?: string;
  search?: string;
  city?: string;
  propertyType?: string;
  bhk?: string;
  minPrice?: string;
  maxPrice?: string;
  minCarpetArea?: string;
  possessionStatus?: string;
  sort?: string;
  featured?: boolean;
}): Promise<Property[]> {
  const path = 'properties';
  try {
    const q = query(
      collection(db, path),
      where('listingStatus', 'in', ['Active', 'Sold', 'Unavailable']),
      limit(120)
    );
    const snap = await getDocs(q);
    let results = snap.docs.map((d) => mapProperty(d.id, d.data()));

    if (filters?.featured) {
      results = results.filter((p) => p.featured && p.listingStatus === 'Active');
    }
    if (filters?.intent === 'buy' || filters?.intent === 'rent') {
      results = results.filter((p) => p.listingIntent === filters.intent);
    }
    if (filters?.city) {
      const c = filters.city.trim().toLowerCase();
      results = results.filter((p) => p.city.toLowerCase().includes(c));
    }
    if (filters?.search) {
      const s = filters.search.trim().toLowerCase();
      results = results.filter(
        (p) =>
          p.title.toLowerCase().includes(s) ||
          p.city.toLowerCase().includes(s) ||
          p.locality.toLowerCase().includes(s) ||
          p.projectName.toLowerCase().includes(s) ||
          p.address.toLowerCase().includes(s)
      );
    }
    if (filters?.propertyType && filters.propertyType !== 'All') {
      results = results.filter((p) => p.propertyType === filters.propertyType);
    }
    if (filters?.bhk && filters.bhk !== 'All') {
      if (filters.bhk === '5+') {
        results = results.filter((p) => p.bhk >= 5);
      } else {
        const bhkNum = Number(filters.bhk);
        if (Number.isFinite(bhkNum)) results = results.filter((p) => p.bhk === bhkNum);
      }
    }
    if (filters?.minPrice) {
      const min = Number(filters.minPrice);
      if (Number.isFinite(min)) results = results.filter((p) => p.price >= min);
    }
    if (filters?.maxPrice) {
      const max = Number(filters.maxPrice);
      if (Number.isFinite(max)) results = results.filter((p) => p.price <= max);
    }
    if (filters?.minCarpetArea) {
      const area = Number(filters.minCarpetArea);
      if (Number.isFinite(area)) results = results.filter((p) => p.carpetArea >= area);
    }
    if (filters?.possessionStatus && filters.possessionStatus !== 'All') {
      results = results.filter((p) => p.possessionStatus === filters.possessionStatus);
    }

    if (filters?.sort === 'price_asc') {
      results.sort((a, b) => a.price - b.price);
    } else if (filters?.sort === 'price_desc') {
      results.sort((a, b) => b.price - a.price);
    } else {
      results.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCityCounts(): Promise<Record<string, number>> {
  const props = await fetchPublicProperties();
  const counts: Record<string, number> = {};
  for (const p of props) {
    if (p.listingStatus === 'Active') {
      counts[p.city] = (counts[p.city] || 0) + 1;
    }
  }
  return counts;
}

export async function fetchPropertyById(
  id: string
): Promise<{ property: Property; similar: Property[] }> {
  const path = `properties/${id}`;
  try {
    const snap = await getDoc(doc(db, 'properties', id));
    if (!snap.exists()) {
      throw new Error('Property not found.');
    }
    const property = mapProperty(snap.id, snap.data());
    const allActive = await fetchPublicProperties();
    const similar = allActive
      .filter((p) => p.id !== property.id && p.listingStatus === 'Active')
      .sort((a, b) => Number(b.city === property.city) - Number(a.city === property.city))
      .slice(0, 3);
    return { property, similar };
  } catch (error) {
    if (error instanceof Error && error.message === 'Property not found.') {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitEnquiryOrVisit(payload: {
  customerId: string;
  fullName: string;
  phone: string;
  email: string;
  propertyId?: string;
  propertyTitle?: string;
  propertyLocation?: string;
  source: EnquirySource;
  preferredDate?: string;
  preferredTime?: string;
  requirements?: string;
}): Promise<{ enquiryId: string; visitId: string | null }> {
  const enquiryId = generateId();
  const fullName = cleanStr(payload.fullName, 100);
  const phone = cleanStr(payload.phone, 24);
  const email = cleanStr(payload.email, 160).toLowerCase();
  const requirements = cleanStr(payload.requirements, 1500);
  const preferredDate = cleanStr(payload.preferredDate, 30);
  const preferredTime = cleanStr(payload.preferredTime, 30);

  if (!fullName || !phone || !email) {
    throw new Error('Name, phone number, and email are required.');
  }

  const isVisit = payload.source === 'visit_request' && Boolean(payload.propertyId);
  if (isVisit && (!preferredDate || !preferredTime)) {
    throw new Error('Preferred viewing date and time slot are required.');
  }

  const enquiryDoc: Record<string, unknown> = {
    customerId: payload.customerId,
    fullName,
    phone,
    email,
    source: payload.source,
    status: isVisit ? 'Visit Scheduled' : 'New',
    notes: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (payload.propertyId) enquiryDoc.propertyId = cleanStr(payload.propertyId, 128);
  if (payload.propertyTitle) enquiryDoc.propertyTitle = cleanStr(payload.propertyTitle, 160);
  if (preferredDate) enquiryDoc.preferredDate = preferredDate;
  if (preferredTime) enquiryDoc.preferredTime = preferredTime;
  if (requirements) enquiryDoc.requirements = requirements;

  try {
    await setDoc(doc(db, 'enquiries', enquiryId), enquiryDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `enquiries/${enquiryId}`);
  }

  let visitId: string | null = null;
  if (isVisit && payload.propertyId) {
    visitId = generateId();
    const visitDoc = {
      enquiryId,
      customerId: payload.customerId,
      customerName: fullName,
      customerPhone: phone,
      customerEmail: email,
      propertyId: cleanStr(payload.propertyId, 128),
      propertyTitle: cleanStr(payload.propertyTitle, 160) || 'Property Viewing',
      propertyLocation: cleanStr(payload.propertyLocation, 200) || 'India',
      preferredDate,
      preferredTime,
      status: 'Scheduled',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'visits', visitId), visitDoc);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `visits/${visitId}`);
    }
  }

  const notifId = generateId();
  try {
    await setDoc(doc(db, 'notifications', notifId), {
      userId: payload.customerId,
      title: isVisit ? 'Visit Request Logged' : 'Enquiry Logged',
      message: isVisit
        ? `Your private viewing request for ${payload.propertyTitle || 'the selected residence'} on ${preferredDate} at ${preferredTime} has been recorded.`
        : `Thank you. Your enquiry${payload.propertyTitle ? ` for ${payload.propertyTitle}` : ''} has been received by Lighthouse Group.`,
      read: false,
      link: '/account',
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal notification failure
  }

  return { enquiryId, visitId };
}

export async function submitSellerProperty(payload: {
  userId: string;
  ownerName: string;
  phone: string;
  email: string;
  city: string;
  locality: string;
  address: string;
  propertyType: PropertyType;
  bhk: number;
  propertySize: number;
  expectedPrice: number;
  description: string;
  images: string[];
}): Promise<{ submissionId: string; enquiryId: string }> {
  const submissionId = generateId();
  const enquiryId = generateId();

  const ownerName = cleanStr(payload.ownerName, 100);
  const phone = cleanStr(payload.phone, 24);
  const email = cleanStr(payload.email, 160).toLowerCase();
  const city = cleanStr(payload.city, 80);
  const locality = cleanStr(payload.locality, 120);
  const address = cleanStr(payload.address, 260);
  const description = cleanStr(payload.description, 3000);
  const bhk = Math.min(20, Math.max(0, cleanNum(payload.bhk, 3)));
  const propertySize = Math.max(100, cleanNum(payload.propertySize, 1000));
  const expectedPrice = Math.max(100000, cleanNum(payload.expectedPrice, 1000000));
  const images = (payload.images || []).slice(0, 10).map((s) => cleanStr(s, 1000)).filter(Boolean);

  if (!ownerName || !phone || !email || !city || !locality || !description) {
    throw new Error('Please fill in all required owner and property fields.');
  }

  try {
    await setDoc(doc(db, 'enquiries', enquiryId), {
      customerId: payload.userId,
      fullName: ownerName,
      phone,
      email,
      propertyTitle: `${bhk} BHK ${payload.propertyType} in ${locality}, ${city}`.slice(0, 160),
      source: 'seller_submission',
      requirements: `Owner valuation submission — Expected INR ${expectedPrice.toLocaleString('en-IN')}, ${propertySize} sq.ft.`.slice(0, 1500),
      status: 'New',
      notes: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `enquiries/${enquiryId}`);
  }

  try {
    await setDoc(doc(db, 'sellerSubmissions', submissionId), {
      userId: payload.userId,
      ownerName,
      phone,
      email,
      city,
      locality,
      address,
      propertyType: payload.propertyType,
      bhk,
      propertySize,
      expectedPrice,
      description,
      images,
      status: 'Pending',
      linkedEnquiryId: enquiryId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `sellerSubmissions/${submissionId}`);
  }

  return { submissionId, enquiryId };
}

export async function fetchUserFavouriteIds(uid: string): Promise<string[]> {
  try {
    const q = query(collection(db, 'favourites'), where('userId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().propertyId || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'favourites');
  }
}

export async function toggleUserFavourite(uid: string, propertyId: string): Promise<boolean> {
  const favId = `${uid}_${propertyId}`;
  const refDoc = doc(db, 'favourites', favId);
  try {
    const existingSnap = await getDoc(refDoc);
    if (existingSnap.exists()) {
      await deleteDoc(refDoc);
      return false;
    }
    await setDoc(refDoc, {
      userId: uid,
      propertyId,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `favourites/${favId}`);
  }
}

export async function fetchAccountDashboard(uid: string): Promise<{
  enquiries: Enquiry[];
  visits: Visit[];
  favourites: Property[];
  notifications: AppNotification[];
  agentsById: Record<string, { id: string; name: string; phone: string; email: string }>;
}> {
  try {
    const [enqSnap, visSnap, favSnap, notifSnap, publicProps] = await Promise.all([
      getDocs(query(collection(db, 'enquiries'), where('customerId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'visits'), where('customerId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'favourites'), where('userId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'notifications'), where('userId', '==', uid), limit(50))),
      fetchPublicProperties(),
    ]);

    const enquiries = enqSnap.docs
      .map((d) => mapEnquiry(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const visits = visSnap.docs
      .map((d) => mapVisit(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const favIds = new Set(favSnap.docs.map((d) => String(d.data().propertyId || '')));
    const favourites = publicProps.filter((p) => favIds.has(p.id));

    const notifications = notifSnap.docs
      .map((d) => mapNotification(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const agentIds = Array.from(
      new Set(
        [...enquiries.map((e) => e.assignedAgentId), ...visits.map((v) => v.assignedAgentId)].filter(
          Boolean
        ) as string[]
      )
    );

    const agentsById: Record<string, { id: string; name: string; phone: string; email: string }> = {};
    await Promise.all(
      agentIds.map(async (aid) => {
        try {
          const agSnap = await getDoc(doc(db, 'agents', aid));
          if (agSnap.exists()) {
            const d = agSnap.data();
            agentsById[aid] = {
              id: agSnap.id,
              name: String(d.name || ''),
              phone: String(d.phone || ''),
              email: String(d.email || ''),
            };
          }
        } catch {
          // Skip if inaccessible
        }
      })
    );

    return { enquiries, visits, favourites, notifications, agentsById };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'account_dashboard');
  }
}

export async function updateUserProfile(
  uid: string,
  patch: { name: string; phone: string; email?: string; city: string }
): Promise<PublicUser> {
  const path = `users/${uid}`;
  try {
    const updates: Record<string, unknown> = {
      name: cleanStr(patch.name, 100),
      phone: cleanStr(patch.phone, 24),
      city: cleanStr(patch.city, 80),
      updatedAt: serverTimestamp(),
    };
    if (patch.email !== undefined) {
      updates.email = cleanStr(patch.email, 160).toLowerCase();
    }
    await updateDoc(doc(db, 'users', uid), updates);
    const updatedSnap = await getDoc(doc(db, 'users', uid));
    return mapUser(updatedSnap.id, updatedSnap.data() || {});
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markNotificationAsRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAgentWorkspace(
  uid: string,
  email: string
): Promise<{ agent: Agent | null; enquiries: Enquiry[]; visits: Visit[] }> {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const agentSnap = await getDocs(
      query(collection(db, 'agents'), where('email', '==', normalizedEmail), limit(5))
    );
    const agentDoc = agentSnap.docs[0];
    let agent: Agent | null = null;
    if (agentDoc) {
      agent = mapAgent(agentDoc.id, agentDoc.data());
      if (!agent.userId) {
        await updateDoc(doc(db, 'agents', agentDoc.id), {
          userId: uid,
          updatedAt: serverTimestamp(),
        });
        agent.userId = uid;
      }
    }

    const [enqSnap, visSnap] = await Promise.all([
      getDocs(
        query(collection(db, 'enquiries'), where('assignedAgentEmail', '==', normalizedEmail), limit(50))
      ),
      getDocs(
        query(collection(db, 'visits'), where('assignedAgentEmail', '==', normalizedEmail), limit(50))
      ),
    ]);

    return {
      agent,
      enquiries: enqSnap.docs
        .map((d) => mapEnquiry(d.id, d.data()))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      visits: visSnap.docs
        .map((d) => mapVisit(d.id, d.data()))
        .sort((a, b) => a.preferredDate.localeCompare(b.preferredDate)),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'agent_workspace');
  }
}

export async function updateEnquiryByAgent(
  id: string,
  patch: { status?: EnquiryStatus; note?: string },
  authorName: string
): Promise<void> {
  const path = `enquiries/${id}`;
  try {
    const snap = await getDoc(doc(db, 'enquiries', id));
    if (!snap.exists()) throw new Error('Enquiry not found.');
    const existingNotes = Array.isArray(snap.data().notes) ? (snap.data().notes as EnquiryNote[]) : [];
    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.status) updates.status = patch.status;
    if (patch.note?.trim()) {
      const nextNotes = [
        ...existingNotes,
        {
          id: generateId(),
          text: cleanStr(patch.note, 500),
          authorName: cleanStr(authorName, 100),
          createdAt: new Date().toISOString(),
        },
      ].slice(-50);
      updates.notes = nextNotes;
    }
    await updateDoc(doc(db, 'enquiries', id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateVisitByAgent(
  id: string,
  patch: { status?: VisitStatus }
): Promise<void> {
  const path = `visits/${id}`;
  try {
    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.status) updates.status = patch.status;
    await updateDoc(doc(db, 'visits', id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- ADMIN OPERATIONS ---

export interface AdminDashboardBundle {
  stats: {
    totalProperties: number;
    activeListings: number;
    totalEnquiries: number;
    pendingEnquiries: number;
    scheduledVisits: number;
    newSellerSubmissions: number;
    totalAgents: number;
    totalCustomers: number;
  };
  properties: Property[];
  enquiries: Enquiry[];
  visits: Visit[];
  submissions: SellerSubmission[];
  agents: (Agent & { enquiryCount: number; visitCount: number; completedVisits: number })[];
  customers: (PublicUser & { enquiryCount: number; visitCount: number })[];
  admins: AdminAccount[];
}

export async function isAdminBootstrapInitialized(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'system', 'adminBootstrap'));
    return snap.exists() && snap.data()?.initialized === true;
  } catch {
    return false;
  }
}

export async function fetchAdminDashboardData(): Promise<AdminDashboardBundle> {
  try {
    const [propSnap, enqSnap, visSnap, subSnap, agSnap, userSnap, adminSnap] = await Promise.all([
      getDocs(query(collection(db, 'properties'), limit(200))),
      getDocs(query(collection(db, 'enquiries'), limit(200))),
      getDocs(query(collection(db, 'visits'), limit(200))),
      getDocs(query(collection(db, 'sellerSubmissions'), limit(150))),
      getDocs(query(collection(db, 'agents'), limit(100))),
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collection(db, 'admins'), limit(50))),
    ]);

    const properties = propSnap.docs
      .map((d) => mapProperty(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const enquiries = enqSnap.docs
      .map((d) => mapEnquiry(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const visits = visSnap.docs
      .map((d) => mapVisit(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const submissions = subSnap.docs
      .map((d) => mapSellerSubmission(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const agentsRaw = agSnap.docs
      .map((d) => mapAgent(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const agents = agentsRaw.map((ag) => ({
      ...ag,
      enquiryCount: enquiries.filter((e) => e.assignedAgentId === ag.id).length,
      visitCount: visits.filter((v) => v.assignedAgentId === ag.id).length,
      completedVisits: visits.filter((v) => v.assignedAgentId === ag.id && v.status === 'Completed').length,
    }));

    const customers = userSnap.docs
      .map((d) => mapUser(d.id, d.data()))
      .filter((u) => u.role === 'customer')
      .map((u) => ({
        ...u,
        enquiryCount: enquiries.filter(
          (e) =>
            e.customerId === u.id ||
            (u.email && e.email === u.email) ||
            (u.phone && e.phone === u.phone)
        ).length,
        visitCount: visits.filter(
          (v) =>
            v.customerId === u.id ||
            (u.email && v.customerEmail === u.email) ||
            (u.phone && v.customerPhone === u.phone)
        ).length,
      }));

    const admins = adminSnap.docs
      .map((d) => mapAdminAccount(d.id, d.data()))
      .sort((a, b) => {
        if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      });

    return {
      stats: {
        totalProperties: properties.length,
        activeListings: properties.filter((p) => p.listingStatus === 'Active').length,
        totalEnquiries: enquiries.length,
        pendingEnquiries: enquiries.filter((e) => e.status === 'New' || e.status === 'Contacted').length,
        scheduledVisits: visits.filter((v) => v.status === 'Scheduled' || v.status === 'Rescheduled').length,
        newSellerSubmissions: submissions.filter((s) => s.status === 'Pending').length,
        totalAgents: agents.length,
        totalCustomers: customers.length,
      },
      properties,
      enquiries,
      visits,
      submissions,
      agents,
      customers,
      admins,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
  }
}

export async function saveAdminProperty(
  editingId: string | null,
  input: {
    title: string;
    projectName: string;
    listingIntent: ListingIntent;
    propertyType: PropertyType;
    city: string;
    locality: string;
    address: string;
    price: number;
    bhk: number;
    bathrooms: number;
    carpetArea: number;
    builtUpArea: number;
    floorInfo: string;
    parkingDetails: string;
    possessionStatus: PossessionStatus;
    listingStatus: ListingStatus;
    featured: boolean;
    description: string;
    amenities: string[];
    images: string[];
    coordinates: { lat: number; lng: number };
  }
): Promise<string> {
  const id = editingId || generateId();
  const path = `properties/${id}`;
  const docPayload = {
    title: cleanStr(input.title, 160),
    projectName: cleanStr(input.projectName, 140),
    listingIntent: input.listingIntent,
    propertyType: input.propertyType,
    city: cleanStr(input.city, 80),
    locality: cleanStr(input.locality, 120),
    address: cleanStr(input.address, 260),
    price: Math.max(1, cleanNum(input.price, 1)),
    bhk: Math.min(20, Math.max(0, cleanNum(input.bhk, 3))),
    bathrooms: Math.min(20, Math.max(0, cleanNum(input.bathrooms, 2))),
    carpetArea: Math.max(1, cleanNum(input.carpetArea, 1)),
    builtUpArea: Math.max(0, cleanNum(input.builtUpArea, 0)),
    floorInfo: cleanStr(input.floorInfo, 80),
    parkingDetails: cleanStr(input.parkingDetails, 120),
    possessionStatus: input.possessionStatus,
    listingStatus: input.listingStatus,
    featured: Boolean(input.featured),
    description: cleanStr(input.description, 4000),
    amenities: (input.amenities || []).slice(0, 25).map((a) => cleanStr(a, 80)).filter(Boolean),
    images: (input.images || []).slice(0, 10).map((img) => cleanStr(img, 1000)).filter(Boolean),
    coordinates: {
      lat: Number(input.coordinates?.lat) || 12.9716,
      lng: Number(input.coordinates?.lng) || 77.5946,
    },
    updatedAt: serverTimestamp(),
  };

  try {
    if (editingId) {
      await updateDoc(doc(db, 'properties', editingId), docPayload);
    } else {
      await setDoc(doc(db, 'properties', id), {
        ...docPayload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, editingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function patchAdminProperty(
  id: string,
  patch: Partial<Pick<Property, 'listingStatus' | 'featured'>>
): Promise<void> {
  const path = `properties/${id}`;
  try {
    await updateDoc(doc(db, 'properties', id), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAdminProperty(id: string): Promise<void> {
  const path = `properties/${id}`;
  try {
    await deleteDoc(doc(db, 'properties', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function bulkDeleteAdminProperties(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of ids.slice(0, 100)) {
      batch.delete(doc(db, 'properties', id));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'properties/bulk');
  }
}

export async function updateAdminEnquiry(
  id: string,
  patch: {
    status?: EnquiryStatus;
    assignedAgentId?: string;
    note?: string;
    followUpDate?: string;
  },
  authorName: string,
  agents: Agent[]
): Promise<Enquiry> {
  const path = `enquiries/${id}`;
  try {
    const snap = await getDoc(doc(db, 'enquiries', id));
    if (!snap.exists()) throw new Error('Enquiry not found.');
    const existingNotes = Array.isArray(snap.data().notes) ? (snap.data().notes as EnquiryNote[]) : [];
    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };

    if (patch.status) updates.status = patch.status;
    if (patch.followUpDate !== undefined) {
      updates.followUpDate = cleanStr(patch.followUpDate, 30);
    }
    if (patch.assignedAgentId !== undefined) {
      const ag = agents.find((a) => a.id === patch.assignedAgentId);
      if (ag) {
        updates.assignedAgentId = ag.id;
        updates.assignedAgentEmail = ag.email.toLowerCase();
      }
    }
    if (patch.note?.trim()) {
      updates.notes = [
        ...existingNotes,
        {
          id: generateId(),
          text: cleanStr(patch.note, 500),
          authorName: cleanStr(authorName, 100),
          createdAt: new Date().toISOString(),
        },
      ].slice(-50);
    }

    await updateDoc(doc(db, 'enquiries', id), updates);
    const updatedSnap = await getDoc(doc(db, 'enquiries', id));
    return mapEnquiry(updatedSnap.id, updatedSnap.data() || {});
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAdminVisit(
  id: string,
  patch: {
    status?: VisitStatus;
    assignedAgentId?: string;
    preferredDate?: string;
    preferredTime?: string;
  },
  agents: Agent[]
): Promise<void> {
  const path = `visits/${id}`;
  try {
    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.status) updates.status = patch.status;
    if (patch.preferredDate) updates.preferredDate = cleanStr(patch.preferredDate, 30);
    if (patch.preferredTime) updates.preferredTime = cleanStr(patch.preferredTime, 30);
    if (patch.assignedAgentId !== undefined) {
      const ag = agents.find((a) => a.id === patch.assignedAgentId);
      if (ag) {
        updates.assignedAgentId = ag.id;
        updates.assignedAgentEmail = ag.email.toLowerCase();
      }
    }
    await updateDoc(doc(db, 'visits', id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSellerSubmissionStatus(
  id: string,
  status: 'Approved' | 'Rejected'
): Promise<void> {
  const path = `sellerSubmissions/${id}`;
  try {
    await updateDoc(doc(db, 'sellerSubmissions', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function convertSubmissionToProperty(
  id: string,
  publishImmediately = true
): Promise<string> {
  const subPath = `sellerSubmissions/${id}`;
  try {
    const subSnap = await getDoc(doc(db, 'sellerSubmissions', id));
    if (!subSnap.exists()) throw new Error('Submission not found.');
    const sub = mapSellerSubmission(subSnap.id, subSnap.data());

    const propertyId = generateId();
    const coords = CITY_COORDINATES[sub.city] || { lat: 12.9716, lng: 77.5946 };

    await setDoc(doc(db, 'properties', propertyId), {
      title: cleanStr(`${sub.bhk} BHK ${sub.propertyType} in ${sub.locality}`, 160),
      projectName: cleanStr(sub.address || `${sub.locality} Residence`, 140),
      listingIntent: 'buy',
      propertyType: sub.propertyType,
      city: sub.city,
      locality: sub.locality,
      address: cleanStr(sub.address || `${sub.locality}, ${sub.city}`, 260),
      price: Math.max(100000, sub.expectedPrice),
      bhk: sub.bhk,
      bathrooms: Math.max(1, sub.bhk),
      carpetArea: Math.max(100, sub.propertySize),
      builtUpArea: Math.max(100, Math.round(sub.propertySize * 1.15)),
      floorInfo: 'On Request',
      parkingDetails: 'Covered Parking',
      possessionStatus: 'Ready to Move',
      listingStatus: publishImmediately ? 'Active' : 'Draft',
      featured: false,
      description: cleanStr(sub.description, 4000),
      amenities: [],
      images: (sub.images || []).slice(0, 10),
      coordinates: coords,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'sellerSubmissions', id), {
      status: 'Converted',
      convertedPropertyId: propertyId,
      updatedAt: serverTimestamp(),
    });

    if (sub.linkedEnquiryId) {
      await updateDoc(doc(db, 'enquiries', sub.linkedEnquiryId), {
        status: 'Converted',
        updatedAt: serverTimestamp(),
      });
    }

    return propertyId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, subPath);
  }
}

export async function saveAdminAgent(
  editingId: string | null,
  input: {
    name: string;
    email: string;
    phone: string;
    specialization: string;
    cities: string[];
  }
): Promise<string> {
  const id = editingId || generateId();
  const path = `agents/${id}`;
  const cleanCities = (input.cities || []).slice(0, 15).map((c) => cleanStr(c, 80)).filter(Boolean);

  try {
    if (editingId) {
      await updateDoc(doc(db, 'agents', editingId), {
        name: cleanStr(input.name, 100),
        phone: cleanStr(input.phone, 24),
        specialization: cleanStr(input.specialization, 120) || 'Residential Advisory',
        cities: cleanCities,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'agents', id), {
        name: cleanStr(input.name, 100),
        email: cleanStr(input.email, 160).toLowerCase(),
        phone: cleanStr(input.phone, 24),
        specialization: cleanStr(input.specialization, 120) || 'Residential Advisory',
        cities: cleanCities,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, editingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function toggleAdminAgentActive(id: string, active: boolean): Promise<void> {
  const path = `agents/${id}`;
  try {
    await updateDoc(doc(db, 'agents', id), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function assignAdminAccount(
  input: { displayName: string; username: string; password: string },
  assignedByUid: string
): Promise<void> {
  const username = normalizeAdminUsername(input.username);
  const displayName = cleanStr(input.displayName, 100);
  if (!displayName) throw new Error('Display name is required.');
  if (input.password.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }

  const { secondaryAuth, cleanup } = await createSecondaryProvisionerAuth();
  let newUid = '';
  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      adminUsernameToAuthEmail(username),
      input.password
    );
    newUid = cred.user.uid;
    await signOut(secondaryAuth);
  } catch (err) {
    await cleanup().catch(() => {});
    throw new Error(formatFirebaseAuthError(err, 'Unable to assign admin username.'));
  }
  await cleanup().catch(() => {});

  const batch = writeBatch(db);
  batch.set(doc(db, 'admins', newUid), {
    username,
    displayName,
    active: true,
    isPrimary: false,
    assignedBy: assignedByUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', newUid), {
    name: displayName,
    username,
    email: '',
    phone: '',
    city: '',
    role: 'admin',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${newUid}`);
  }
}

export async function setAdminAccountActive(adminId: string, active: boolean): Promise<void> {
  const path = `admins/${adminId}`;
  try {
    await updateDoc(doc(db, 'admins', adminId), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeAdminAccount(adminId: string): Promise<void> {
  const path = `admins/${adminId}`;
  try {
    await deleteDoc(doc(db, 'admins', adminId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

