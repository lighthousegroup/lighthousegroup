import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import type {
  Agent,
  AppNotification,
  Enquiry,
  EnquirySource,
  EnquiryStatus,
  Favourite,
  ListingIntent,
  ListingStatus,
  PossessionStatus,
  Property,
  PropertyType,
  PublicUser,
  SellerSubmission,
  UserRole,
  Visit,
  VisitStatus,
} from './src/types';

dotenv.config();

interface StoredUser extends PublicUser {
  passwordHash: string;
  passwordSalt: string;
}

interface DataStore {
  users: StoredUser[];
  properties: Property[];
  enquiries: Enquiry[];
  sellerSubmissions: SellerSubmission[];
  agents: Agent[];
  visits: Visit[];
  favourites: Favourite[];
  notifications: AppNotification[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

function ensureStorageDirs() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const emptyStore: DataStore = {
      users: [],
      properties: [],
      enquiries: [],
      sellerSubmissions: [],
      agents: [],
      visits: [],
      favourites: [],
      notifications: [],
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(emptyStore, null, 2), 'utf-8');
  }
}

ensureStorageDirs();

function readStore(): DataStore {
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DataStore>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      properties: Array.isArray(parsed.properties) ? parsed.properties : [],
      enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
      sellerSubmissions: Array.isArray(parsed.sellerSubmissions) ? parsed.sellerSubmissions : [],
      agents: Array.isArray(parsed.agents) ? parsed.agents : [],
      visits: Array.isArray(parsed.visits) ? parsed.visits : [],
      favourites: Array.isArray(parsed.favourites) ? parsed.favourites : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
    };
  } catch {
    return {
      users: [],
      properties: [],
      enquiries: [],
      sellerSubmissions: [],
      agents: [],
      visits: [],
      favourites: [],
      notifications: [],
    };
  }
}

function writeStore(store: DataStore): void {
  const tempPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tempPath, STORE_PATH);
}

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const COOKIE_NAME = 'lighthouse_session';

function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const effectiveSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, effectiveSalt, 64).toString('hex');
  return { hash, salt: effectiveSalt };
}

function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const computed = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(computed, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

interface TokenPayload {
  uid: string;
  role: UserRole;
  exp: number;
}

function signToken(user: PublicUser): string {
  const payload: TokenPayload = {
    uid: user.id,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    if (!payload.uid || !payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function toPublicUser(user: StoredUser): PublicUser {
  const { passwordHash: _h, passwordSalt: _s, ...pub } = user;
  return pub;
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  return header.split(';').reduce<Record<string, string>>((acc, part) => {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      acc[k] = v;
    }
    return acc;
  }, {});
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const maxAge = 60 * 60 * 24 * 7;
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAge}`,
    'HttpOnly',
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [`${COOKIE_NAME}=`, 'Path=/', 'Max-Age=0', 'HttpOnly'];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

interface AuthedRequest extends Request {
  user?: PublicUser;
}

function resolveUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  let token = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookies(req);
    token = cookies[COOKIE_NAME] || '';
  }

  if (token) {
    const verified = verifyToken(token);
    if (verified) {
      const store = readStore();
      const user = store.users.find((u) => u.id === verified.uid);
      if (user) {
        req.user = toPublicUser(user);
      }
    }
  }
  next();
}

function requireCsrfForCookie(req: AuthedRequest, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
  if (hasBearer) return next();
  const hasHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
  if (hasHeader) return next();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return next();
    } catch {
      // fall through
    }
  }
  res.status(403).json({ error: 'Cross-site request blocked' });
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  next();
}

function requireRole(roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }
    next();
  };
}

function cleanStr(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function cleanNum(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function createNotification(
  store: DataStore,
  userId: string,
  title: string,
  message: string,
  link?: string
) {
  store.notifications.unshift({
    id: crypto.randomUUID(),
    userId,
    title: title.slice(0, 120),
    message: message.slice(0, 400),
    read: false,
    link,
    createdAt: new Date().toISOString(),
  });
}

function notifyAdmins(store: DataStore, title: string, message: string, link?: string) {
  for (const admin of store.users.filter((u) => u.role === 'admin')) {
    createNotification(store, admin.id, title, message, link);
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '35mb' }));
  app.use(resolveUser);
  app.use('/api', requireCsrfForCookie);

  // Serve uploaded images safely
  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const filename = req.params.filename;
    if (!/^[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/.test(filename)) {
      res.status(400).send('Invalid file name');
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).send('Not found');
      return;
    }
    res.sendFile(resolved);
  });

  // Upload property / seller images
  app.post('/api/upload', (req: Request, res: Response) => {
    const files = Array.isArray(req.body?.files) ? req.body.files : [];
    if (files.length === 0 || files.length > 10) {
      res.status(400).json({ error: 'Provide between 1 and 10 image files.' });
      return;
    }

    const uploadedUrls: string[] = [];
    const extMap: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    };

    for (const file of files) {
      const dataUrl = typeof file?.dataUrl === 'string' ? file.dataUrl : '';
      const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Only JPEG, PNG, and WebP images are supported.' });
        return;
      }
      const mime = match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 5 * 1024 * 1024) {
        res.status(400).json({ error: 'Each image must be 5 MB or smaller.' });
        return;
      }
      const ext = extMap[mime] || 'jpg';
      const filename = `${crypto.randomUUID()}.${ext}`;
      const target = path.resolve(UPLOADS_DIR, filename);
      if (!target.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload path.' });
        return;
      }
      fs.writeFileSync(target, buffer);
      uploadedUrls.push(`/uploads/${filename}`);
    }

    res.json({ urls: uploadedUrls });
  });

  // --- AUTH ROUTES ---

  app.get('/api/auth/status', (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const hasAdmin = store.users.some((u) => u.role === 'admin');
    res.json({
      hasAdmin,
      requiresSetupCode: Boolean(process.env.ADMIN_SETUP_CODE?.trim()),
      user: req.user || null,
    });
  });

  app.post('/api/auth/register', (req: AuthedRequest, res: Response) => {
    const name = cleanStr(req.body?.name, 100);
    const email = normalizeEmail(cleanStr(req.body?.email, 160));
    const phone = cleanStr(req.body?.phone, 24);
    const city = cleanStr(req.body?.city, 80);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name || !isValidEmail(email) || password.length < 8) {
      res.status(400).json({ error: 'Provide a valid name, email address, and password (minimum 8 characters).' });
      return;
    }

    const store = readStore();
    if (store.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const { hash, salt } = hashPassword(password);
    const newUser: StoredUser = {
      id: crypto.randomUUID(),
      name,
      email,
      phone,
      city,
      role: 'customer',
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: now,
      updatedAt: now,
    };

    // Link any previous enquiries submitted with same email
    for (const enq of store.enquiries) {
      if (!enq.customerId && enq.email.toLowerCase() === email) {
        enq.customerId = newUser.id;
      }
    }
    for (const visit of store.visits) {
      if (!visit.customerId && visit.customerEmail.toLowerCase() === email) {
        visit.customerId = newUser.id;
      }
    }

    store.users.push(newUser);
    writeStore(store);

    const pub = toPublicUser(newUser);
    const token = signToken(pub);
    setSessionCookie(req, res, token);
    res.status(201).json({ user: pub, token });
  });

  app.post('/api/auth/admin-bootstrap', (req: AuthedRequest, res: Response) => {
    const store = readStore();
    if (store.users.some((u) => u.role === 'admin')) {
      res.status(403).json({ error: 'An administrator account already exists. Please sign in.' });
      return;
    }

    const requiredCode = process.env.ADMIN_SETUP_CODE?.trim();
    if (requiredCode) {
      const provided = typeof req.body?.setupCode === 'string' ? req.body.setupCode.trim() : '';
      const a = Buffer.from(provided);
      const b = Buffer.from(requiredCode);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(403).json({ error: 'Invalid administrator setup code.' });
        return;
      }
    }

    const name = cleanStr(req.body?.name, 100);
    const email = normalizeEmail(cleanStr(req.body?.email, 160));
    const phone = cleanStr(req.body?.phone, 24);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name || !isValidEmail(email) || password.length < 8) {
      res.status(400).json({ error: 'Provide a valid name, email, and password (minimum 8 characters).' });
      return;
    }

    if (store.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'This email is already registered.' });
      return;
    }

    const now = new Date().toISOString();
    const { hash, salt } = hashPassword(password);
    const adminUser: StoredUser = {
      id: crypto.randomUUID(),
      name,
      email,
      phone,
      city: '',
      role: 'admin',
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: now,
      updatedAt: now,
    };

    store.users.push(adminUser);
    writeStore(store);

    const pub = toPublicUser(adminUser);
    const token = signToken(pub);
    setSessionCookie(req, res, token);
    res.status(201).json({ user: pub, token });
  });

  app.post('/api/auth/login', (req: AuthedRequest, res: Response) => {
    const email = normalizeEmail(cleanStr(req.body?.email, 160));
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const store = readStore();
    const user = store.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const pub = toPublicUser(user);
    const token = signToken(pub);
    setSessionCookie(req, res, token);
    res.json({ user: pub, token });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // --- PUBLIC PROPERTIES ROUTES ---

  app.get('/api/properties/city-counts', (_req: Request, res: Response) => {
    const store = readStore();
    const counts: Record<string, number> = {};
    for (const p of store.properties) {
      if (p.listingStatus === 'Active') {
        counts[p.city] = (counts[p.city] || 0) + 1;
      }
    }
    res.json({ counts });
  });

  app.get('/api/properties', (req: Request, res: Response) => {
    const store = readStore();
    let list = store.properties.filter((p) => p.listingStatus !== 'Draft');

    const intent = cleanStr(req.query.intent, 20);
    if (intent === 'buy' || intent === 'rent') {
      list = list.filter((p) => p.listingIntent === intent);
    }

    const search = cleanStr(req.query.search, 120).toLowerCase();
    if (search) {
      list = list.filter(
        (p) =>
          p.city.toLowerCase().includes(search) ||
          p.locality.toLowerCase().includes(search) ||
          p.projectName.toLowerCase().includes(search) ||
          p.title.toLowerCase().includes(search)
      );
    }

    const city = cleanStr(req.query.city, 80).toLowerCase();
    if (city) {
      list = list.filter((p) => p.city.toLowerCase().includes(city));
    }

    const propertyType = cleanStr(req.query.propertyType, 50);
    if (propertyType && propertyType !== 'All') {
      list = list.filter((p) => p.propertyType === propertyType);
    }

    const minPrice = Number(req.query.minPrice);
    if (Number.isFinite(minPrice) && minPrice > 0) {
      list = list.filter((p) => p.price >= minPrice);
    }

    const maxPrice = Number(req.query.maxPrice);
    if (Number.isFinite(maxPrice) && maxPrice > 0) {
      list = list.filter((p) => p.price <= maxPrice);
    }

    const bhk = cleanStr(req.query.bhk, 10);
    if (bhk && bhk !== 'All') {
      if (bhk === '5+') {
        list = list.filter((p) => p.bhk >= 5);
      } else {
        const bhkNum = Number(bhk);
        if (Number.isFinite(bhkNum)) {
          list = list.filter((p) => p.bhk === bhkNum);
        }
      }
    }

    const minCarpetArea = Number(req.query.minCarpetArea);
    if (Number.isFinite(minCarpetArea) && minCarpetArea > 0) {
      list = list.filter((p) => p.carpetArea >= minCarpetArea);
    }

    const possessionStatus = cleanStr(req.query.possessionStatus, 50);
    if (possessionStatus && possessionStatus !== 'All') {
      list = list.filter((p) => p.possessionStatus === possessionStatus);
    }

    if (req.query.featured === 'true') {
      const featuredOnly = list.filter((p) => p.featured && p.listingStatus === 'Active');
      list = featuredOnly.length > 0 ? featuredOnly : list.filter((p) => p.listingStatus === 'Active').slice(0, 6);
    }

    const sort = cleanStr(req.query.sort, 30);
    if (sort === 'price_asc') {
      list.sort((a, b) => a.price - b.price);
    } else if (sort === 'price_desc') {
      list.sort((a, b) => b.price - a.price);
    } else {
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    res.json({ properties: list });
  });

  app.get('/api/properties/:id', (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const prop = store.properties.find((p) => p.id === req.params.id);
    if (!prop || (prop.listingStatus === 'Draft' && req.user?.role !== 'admin')) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }

    const similar = store.properties
      .filter(
        (p) =>
          p.id !== prop.id &&
          p.listingStatus === 'Active' &&
          (p.city === prop.city || p.propertyType === prop.propertyType || p.bhk === prop.bhk)
      )
      .slice(0, 3);

    res.json({ property: prop, similar });
  });

  // --- ENQUIRIES & VISIT SCHEDULING (WITH DEDUPLICATION) ---

  app.post('/api/enquiries', (req: AuthedRequest, res: Response) => {
    const fullName = cleanStr(req.body?.fullName, 100);
    const phone = cleanStr(req.body?.phone, 24);
    const email = normalizeEmail(cleanStr(req.body?.email, 160));
    const propertyId = cleanStr(req.body?.propertyId, 128) || undefined;
    const preferredDate = cleanStr(req.body?.preferredDate, 30) || undefined;
    const preferredTime = cleanStr(req.body?.preferredTime, 30) || undefined;
    const requirements = cleanStr(req.body?.requirements, 1500) || undefined;
    const sourceRaw = cleanStr(req.body?.source, 40);
    const source: EnquirySource =
      sourceRaw === 'visit_request' || sourceRaw === 'general_contact'
        ? sourceRaw
        : 'property_enquiry';

    if (!fullName || !phone || !isValidEmail(email)) {
      res.status(400).json({ error: 'Full name, phone number, and valid email are required.' });
      return;
    }

    const store = readStore();
    let prop: Property | undefined;
    if (propertyId) {
      prop = store.properties.find((p) => p.id === propertyId && p.listingStatus !== 'Draft');
      if (!prop) {
        res.status(404).json({ error: 'Selected property was not found.' });
        return;
      }
    }

    const now = new Date().toISOString();
    const normPhone = normalizePhone(phone);

    // Deduplicate against active enquiries for same customer + property (or general contact)
    const existingEnquiry = store.enquiries.find((e) => {
      if (e.status === 'Closed' || e.status === 'Converted') return false;
      const emailMatch = e.email.toLowerCase() === email;
      const phoneMatch = normPhone.length >= 7 && normalizePhone(e.phone) === normPhone;
      if (!emailMatch && !phoneMatch) return false;
      if (propertyId) return e.propertyId === propertyId;
      return !e.propertyId && e.source === source;
    });

    let enquiry: Enquiry;
    let deduplicated = false;

    if (existingEnquiry) {
      deduplicated = true;
      if (req.user?.id && !existingEnquiry.customerId) {
        existingEnquiry.customerId = req.user.id;
      }
      if (preferredDate) existingEnquiry.preferredDate = preferredDate;
      if (preferredTime) existingEnquiry.preferredTime = preferredTime;
      if (requirements) {
        existingEnquiry.requirements = existingEnquiry.requirements
          ? `${existingEnquiry.requirements}\n\nFollow-up (${now.slice(0, 10)}): ${requirements}`
          : requirements;
      }
      existingEnquiry.notes.push({
        id: crypto.randomUUID(),
        text: `Follow-up submitted${preferredDate ? ` for ${preferredDate}${preferredTime ? ` at ${preferredTime}` : ''}` : ''}${requirements ? `: "${requirements.slice(0, 180)}"` : ''}.`,
        authorName: fullName,
        createdAt: now,
      });
      if (preferredDate && existingEnquiry.status === 'New') {
        existingEnquiry.status = 'Visit Scheduled';
      }
      existingEnquiry.updatedAt = now;
      enquiry = existingEnquiry;
    } else {
      enquiry = {
        id: crypto.randomUUID(),
        customerId: req.user?.id,
        fullName,
        phone,
        email,
        propertyId: prop?.id,
        propertyTitle: prop?.title,
        source,
        preferredDate,
        preferredTime,
        requirements,
        status: preferredDate && prop ? 'Visit Scheduled' : 'New',
        notes: [],
        createdAt: now,
        updatedAt: now,
      };
      store.enquiries.unshift(enquiry);
    }

    let visit: Visit | undefined;
    if (prop && preferredDate) {
      const existingVisit = store.visits.find(
        (v) => v.enquiryId === enquiry.id && v.status !== 'Cancelled' && v.status !== 'Completed'
      );
      if (existingVisit) {
        existingVisit.preferredDate = preferredDate;
        existingVisit.preferredTime = preferredTime || existingVisit.preferredTime || '11:00 AM';
        existingVisit.status = 'Rescheduled';
        existingVisit.updatedAt = now;
        visit = existingVisit;
      } else {
        visit = {
          id: crypto.randomUUID(),
          enquiryId: enquiry.id,
          customerId: req.user?.id,
          customerName: fullName,
          customerPhone: phone,
          customerEmail: email,
          propertyId: prop.id,
          propertyTitle: prop.title,
          propertyLocation: `${prop.locality}, ${prop.city}`,
          preferredDate,
          preferredTime: preferredTime || '11:00 AM',
          assignedAgentId: enquiry.assignedAgentId,
          status: 'Scheduled',
          notes: requirements,
          createdAt: now,
          updatedAt: now,
        };
        store.visits.unshift(visit);
      }
    }

    if (req.user?.id) {
      createNotification(
        store,
        req.user.id,
        visit ? 'Viewing Request Received' : 'Enquiry Recorded',
        prop
          ? `Your ${visit ? 'visit request' : 'enquiry'} for ${prop.title} has been received.`
          : 'Our advisory desk has received your message and will respond shortly.',
        '/account'
      );
    }

    notifyAdmins(
      store,
      deduplicated ? 'Updated Client Enquiry' : visit ? 'New Property Visit Request' : 'New Client Enquiry',
      `${fullName} ${prop ? `enquired about ${prop.title}` : 'submitted an advisory request'}.`,
      '/admin'
    );

    writeStore(store);
    res.status(deduplicated ? 200 : 201).json({ enquiry, visit, deduplicated });
  });

  // --- SELLER SUBMISSIONS ---

  app.post('/api/seller-submissions', (req: AuthedRequest, res: Response) => {
    const ownerName = cleanStr(req.body?.ownerName, 100);
    const phone = cleanStr(req.body?.phone, 24);
    const email = normalizeEmail(cleanStr(req.body?.email, 160));
    const city = cleanStr(req.body?.city, 80);
    const locality = cleanStr(req.body?.locality, 120);
    const address = cleanStr(req.body?.address, 260);
    const propertyType = (cleanStr(req.body?.propertyType, 40) || 'Apartment') as PropertyType;
    const bhk = cleanNum(req.body?.bhk, 2);
    const propertySize = cleanNum(req.body?.propertySize, 0);
    const expectedPrice = cleanNum(req.body?.expectedPrice, 0);
    const description = cleanStr(req.body?.description, 2500);
    const images = Array.isArray(req.body?.images)
      ? req.body.images.filter((i: unknown): i is string => typeof i === 'string' && i.startsWith('/uploads/')).slice(0, 12)
      : [];

    if (!ownerName || !phone || !isValidEmail(email) || !city || !locality || propertySize <= 0 || expectedPrice <= 0) {
      res.status(400).json({ error: 'Please complete all required property and contact fields.' });
      return;
    }

    const store = readStore();
    const now = new Date().toISOString();

    const enquiry: Enquiry = {
      id: crypto.randomUUID(),
      customerId: req.user?.id,
      fullName: ownerName,
      phone,
      email,
      propertyTitle: `${bhk} BHK ${propertyType} in ${locality}, ${city}`,
      source: 'seller_submission',
      requirements: `Owner listing submission — ${propertySize} sq.ft., Expected ₹${expectedPrice.toLocaleString('en-IN')}. ${description}`,
      status: 'New',
      notes: [],
      createdAt: now,
      updatedAt: now,
    };

    const submission: SellerSubmission = {
      id: crypto.randomUUID(),
      userId: req.user?.id,
      ownerName,
      phone,
      email,
      city,
      locality,
      address,
      propertyType,
      bhk,
      propertySize,
      expectedPrice,
      description,
      images,
      status: 'Pending',
      linkedEnquiryId: enquiry.id,
      createdAt: now,
      updatedAt: now,
    };

    store.enquiries.unshift(enquiry);
    store.sellerSubmissions.unshift(submission);
    notifyAdmins(
      store,
      'New Seller Listing Submission',
      `${ownerName} submitted a ${bhk} BHK ${propertyType} in ${locality}, ${city}.`,
      '/admin'
    );

    writeStore(store);
    res.status(201).json({ submission, enquiry });
  });

  // --- CUSTOMER ACCOUNT ROUTES ---

  app.get('/api/account/dashboard', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const store = readStore();

    const enquiries = store.enquiries.filter(
      (e) => e.customerId === user.id || e.email.toLowerCase() === user.email.toLowerCase()
    );
    const visits = store.visits.filter(
      (v) => v.customerId === user.id || v.customerEmail.toLowerCase() === user.email.toLowerCase()
    );
    const favIds = store.favourites.filter((f) => f.userId === user.id).map((f) => f.propertyId);
    const favourites = store.properties.filter((p) => favIds.includes(p.id) && p.listingStatus !== 'Draft');
    const notifications = store.notifications.filter((n) => n.userId === user.id).slice(0, 30);
    const agentsById = Object.fromEntries(
      store.agents.map((a) => [a.id, { id: a.id, name: a.name, phone: a.phone, email: a.email }])
    );

    res.json({ enquiries, visits, favourites, notifications, agentsById });
  });

  app.get('/api/account/favourites', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const ids = store.favourites.filter((f) => f.userId === req.user!.id).map((f) => f.propertyId);
    res.json({ propertyIds: ids });
  });

  app.post('/api/account/favourites/toggle', requireAuth, (req: AuthedRequest, res: Response) => {
    const propertyId = cleanStr(req.body?.propertyId, 128);
    if (!propertyId) {
      res.status(400).json({ error: 'Property ID is required.' });
      return;
    }
    const store = readStore();
    const propExists = store.properties.some((p) => p.id === propertyId && p.listingStatus !== 'Draft');
    if (!propExists) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    const existingIdx = store.favourites.findIndex(
      (f) => f.userId === req.user!.id && f.propertyId === propertyId
    );
    let saved = false;
    if (existingIdx > -1) {
      store.favourites.splice(existingIdx, 1);
      saved = false;
    } else {
      store.favourites.push({
        id: crypto.randomUUID(),
        userId: req.user!.id,
        propertyId,
        createdAt: new Date().toISOString(),
      });
      saved = true;
    }
    writeStore(store);
    res.json({ saved, propertyId });
  });

  app.patch('/api/account/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    const name = cleanStr(req.body?.name, 100);
    const phone = cleanStr(req.body?.phone, 24);
    const city = cleanStr(req.body?.city, 80);
    if (!name) {
      res.status(400).json({ error: 'Name is required.' });
      return;
    }
    const store = readStore();
    const user = store.users.find((u) => u.id === req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    user.name = name;
    user.phone = phone;
    user.city = city;
    user.updatedAt = new Date().toISOString();
    writeStore(store);
    res.json({ user: toPublicUser(user) });
  });

  app.patch('/api/account/notifications/:id/read', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const notif = store.notifications.find((n) => n.id === req.params.id && n.userId === req.user!.id);
    if (!notif) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    notif.read = true;
    writeStore(store);
    res.json({ notification: notif });
  });

  // --- AGENT PORTAL ROUTES ---

  app.get('/api/agent/workspace', requireRole(['agent', 'admin']), (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const user = req.user!;
    const agent = store.agents.find((a) => a.userId === user.id || a.id === user.agentId);
    if (!agent && user.role !== 'admin') {
      res.status(404).json({ error: 'Agent profile not found.' });
      return;
    }
    const enquiries = agent
      ? store.enquiries.filter((e) => e.assignedAgentId === agent.id)
      : store.enquiries;
    const visits = agent
      ? store.visits.filter((v) => v.assignedAgentId === agent.id)
      : store.visits;
    res.json({ agent: agent || null, enquiries, visits });
  });

  app.patch('/api/agent/enquiries/:id', requireRole(['agent', 'admin']), (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const user = req.user!;
    const agent = store.agents.find((a) => a.userId === user.id || a.id === user.agentId);
    const enquiry = store.enquiries.find((e) => e.id === req.params.id);
    if (!enquiry) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    if (user.role !== 'admin' && (!agent || enquiry.assignedAgentId !== agent.id)) {
      res.status(403).json({ error: 'You can only update enquiries assigned to you.' });
      return;
    }

    const status = cleanStr(req.body?.status, 30) as EnquiryStatus;
    const allowedStatuses: EnquiryStatus[] = ['New', 'Contacted', 'Visit Scheduled', 'Negotiation', 'Converted', 'Closed'];
    if (status && allowedStatuses.includes(status)) {
      enquiry.status = status;
    }
    if (typeof req.body?.followUpDate === 'string') {
      enquiry.followUpDate = cleanStr(req.body.followUpDate, 30);
    }
    const noteText = cleanStr(req.body?.note, 1000);
    if (noteText) {
      enquiry.notes.push({
        id: crypto.randomUUID(),
        text: noteText,
        authorName: user.name,
        createdAt: new Date().toISOString(),
      });
    }
    enquiry.updatedAt = new Date().toISOString();
    writeStore(store);
    res.json({ enquiry });
  });

  app.patch('/api/agent/visits/:id', requireRole(['agent', 'admin']), (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const user = req.user!;
    const agent = store.agents.find((a) => a.userId === user.id || a.id === user.agentId);
    const visit = store.visits.find((v) => v.id === req.params.id);
    if (!visit) {
      res.status(404).json({ error: 'Visit not found.' });
      return;
    }
    if (user.role !== 'admin' && (!agent || visit.assignedAgentId !== agent.id)) {
      res.status(403).json({ error: 'You can only update visits assigned to you.' });
      return;
    }

    const status = cleanStr(req.body?.status, 30) as VisitStatus;
    const allowed: VisitStatus[] = ['Scheduled', 'Rescheduled', 'Completed', 'Cancelled'];
    if (status && allowed.includes(status)) visit.status = status;
    if (typeof req.body?.preferredDate === 'string' && req.body.preferredDate.trim()) {
      visit.preferredDate = cleanStr(req.body.preferredDate, 30);
    }
    if (typeof req.body?.preferredTime === 'string' && req.body.preferredTime.trim()) {
      visit.preferredTime = cleanStr(req.body.preferredTime, 30);
    }
    if (typeof req.body?.notes === 'string') {
      visit.notes = cleanStr(req.body.notes, 1000);
    }
    visit.updatedAt = new Date().toISOString();
    writeStore(store);
    res.json({ visit });
  });

  // --- ADMIN DASHBOARD ROUTES ---

  app.get('/api/admin/overview', requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
    const store = readStore();
    const stats = {
      totalProperties: store.properties.length,
      activeListings: store.properties.filter((p) => p.listingStatus === 'Active').length,
      totalEnquiries: store.enquiries.length,
      pendingEnquiries: store.enquiries.filter((e) => e.status === 'New' || e.status === 'Contacted').length,
      scheduledVisits: store.visits.filter((v) => v.status === 'Scheduled' || v.status === 'Rescheduled').length,
      newSellerSubmissions: store.sellerSubmissions.filter((s) => s.status === 'Pending').length,
      totalAgents: store.agents.filter((a) => a.active).length,
      totalCustomers: store.users.filter((u) => u.role === 'customer').length,
    };
    res.json({
      stats,
      recentEnquiries: store.enquiries.slice(0, 6),
      recentVisits: store.visits.slice(0, 6),
      recentSubmissions: store.sellerSubmissions.slice(0, 6),
    });
  });

  app.get('/api/admin/properties', requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
    const store = readStore();
    res.json({ properties: store.properties });
  });

  app.post('/api/admin/properties', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
    const b = req.body || {};
    const title = cleanStr(b.title, 160);
    const projectName = cleanStr(b.projectName, 140);
    const city = cleanStr(b.city, 80);
    const locality = cleanStr(b.locality, 120);
    const address = cleanStr(b.address, 260);
    const price = cleanNum(b.price, 0);
    const carpetArea = cleanNum(b.carpetArea, 0);

    if (!title || !city || !locality || price <= 0 || carpetArea <= 0) {
      res.status(400).json({ error: 'Title, city, locality, price, and carpet area are required.' });
      return;
    }

    const now = new Date().toISOString();
    const property: Property = {
      id: crypto.randomUUID(),
      title,
      projectName: projectName || title,
      listingIntent: (b.listingIntent === 'rent' ? 'rent' : 'buy') as ListingIntent,
      propertyType: (cleanStr(b.propertyType, 40) || 'Apartment') as PropertyType,
      city,
      locality,
      address: address || `${locality}, ${city}`,
      price,
      bhk: cleanNum(b.bhk, 3),
      bathrooms: cleanNum(b.bathrooms, 2),
      carpetArea,
      builtUpArea: cleanNum(b.builtUpArea, carpetArea),
      floorInfo: cleanStr(b.floorInfo, 80) || 'Middle Floor',
      parkingDetails: cleanStr(b.parkingDetails, 120) || '2 Covered Bays',
      possessionStatus: (cleanStr(b.possessionStatus, 40) || 'Ready to Move') as PossessionStatus,
      listingStatus: (cleanStr(b.listingStatus, 40) || 'Active') as ListingStatus,
      featured: Boolean(b.featured),
      description: cleanStr(b.description, 4000),
      amenities: Array.isArray(b.amenities)
        ? b.amenities.filter((a: unknown): a is string => typeof a === 'string').slice(0, 30)
        : [],
      images: Array.isArray(b.images)
        ? b.images
            .filter(
              (i: unknown): i is string =>
                typeof i === 'string' &&
                (i.startsWith('/uploads/') || i.startsWith('/src/assets/') || i.startsWith('https://'))
            )
            .slice(0, 15)
        : [],
      coordinates: {
        lat: Number(b.coordinates?.lat) || 12.9716,
        lng: Number(b.coordinates?.lng) || 77.5946,
      },
      createdAt: now,
      updatedAt: now,
    };

    const store = readStore();
    store.properties.unshift(property);
    writeStore(store);
    res.status(201).json({ property });
  });

  app.patch('/api/admin/properties/:id', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const prop = store.properties.find((p) => p.id === req.params.id);
    if (!prop) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }

    const b = req.body || {};
    if (typeof b.title === 'string' && b.title.trim()) prop.title = cleanStr(b.title, 160);
    if (typeof b.projectName === 'string') prop.projectName = cleanStr(b.projectName, 140);
    if (b.listingIntent === 'buy' || b.listingIntent === 'rent') prop.listingIntent = b.listingIntent;
    if (typeof b.propertyType === 'string') prop.propertyType = cleanStr(b.propertyType, 40) as PropertyType;
    if (typeof b.city === 'string' && b.city.trim()) prop.city = cleanStr(b.city, 80);
    if (typeof b.locality === 'string' && b.locality.trim()) prop.locality = cleanStr(b.locality, 120);
    if (typeof b.address === 'string') prop.address = cleanStr(b.address, 260);
    if (b.price !== undefined) prop.price = cleanNum(b.price, prop.price);
    if (b.bhk !== undefined) prop.bhk = cleanNum(b.bhk, prop.bhk);
    if (b.bathrooms !== undefined) prop.bathrooms = cleanNum(b.bathrooms, prop.bathrooms);
    if (b.carpetArea !== undefined) prop.carpetArea = cleanNum(b.carpetArea, prop.carpetArea);
    if (b.builtUpArea !== undefined) prop.builtUpArea = cleanNum(b.builtUpArea, prop.builtUpArea);
    if (typeof b.floorInfo === 'string') prop.floorInfo = cleanStr(b.floorInfo, 80);
    if (typeof b.parkingDetails === 'string') prop.parkingDetails = cleanStr(b.parkingDetails, 120);
    if (typeof b.possessionStatus === 'string') prop.possessionStatus = cleanStr(b.possessionStatus, 40) as PossessionStatus;
    if (typeof b.listingStatus === 'string') prop.listingStatus = cleanStr(b.listingStatus, 40) as ListingStatus;
    if (typeof b.featured === 'boolean') prop.featured = b.featured;
    if (typeof b.description === 'string') prop.description = cleanStr(b.description, 4000);
    if (Array.isArray(b.amenities)) {
      prop.amenities = b.amenities.filter((a: unknown): a is string => typeof a === 'string').slice(0, 30);
    }
    if (Array.isArray(b.images)) {
      prop.images = b.images
        .filter(
          (i: unknown): i is string =>
            typeof i === 'string' &&
            (i.startsWith('/uploads/') || i.startsWith('/src/assets/') || i.startsWith('https://'))
        )
        .slice(0, 15);
    }
    if (b.coordinates && Number.isFinite(Number(b.coordinates.lat)) && Number.isFinite(Number(b.coordinates.lng))) {
      prop.coordinates = {
        lat: Number(b.coordinates.lat),
        lng: Number(b.coordinates.lng),
      };
    }

    prop.updatedAt = new Date().toISOString();
    writeStore(store);
    res.json({ property: prop });
  });

  app.delete('/api/admin/properties/:id', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const idx = store.properties.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Property not found.' });
      return;
    }
    store.properties.splice(idx, 1);
    store.favourites = store.favourites.filter((f) => f.propertyId !== req.params.id);
    writeStore(store);
    res.json({ ok: true });
  });

  app.post('/api/admin/properties/bulk-delete', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.filter((id: unknown): id is string => typeof id === 'string')
      : [];
    if (ids.length === 0) {
      res.status(400).json({ error: 'Provide property IDs to remove.' });
      return;
    }
    const idSet = new Set(ids);
    const store = readStore();
    const before = store.properties.length;
    store.properties = store.properties.filter((p) => !idSet.has(p.id));
    store.favourites = store.favourites.filter((f) => !idSet.has(f.propertyId));
    writeStore(store);
    res.json({ removed: before - store.properties.length });
  });

  app.get('/api/admin/enquiries', requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
    const store = readStore();
    res.json({ enquiries: store.enquiries });
  });

  app.patch('/api/admin/enquiries/:id', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const enquiry = store.enquiries.find((e) => e.id === req.params.id);
    if (!enquiry) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }

    const allowedStatuses: EnquiryStatus[] = ['New', 'Contacted', 'Visit Scheduled', 'Negotiation', 'Converted', 'Closed'];
    if (typeof req.body?.status === 'string' && allowedStatuses.includes(req.body.status as EnquiryStatus)) {
      enquiry.status = req.body.status as EnquiryStatus;
      if (enquiry.customerId) {
        createNotification(
          store,
          enquiry.customerId,
          'Enquiry Status Updated',
          `${enquiry.propertyTitle || 'Your advisory request'} is now marked "${enquiry.status}".`,
          '/account'
        );
      }
    }

    if (req.body?.assignedAgentId !== undefined) {
      const agentId = cleanStr(req.body.assignedAgentId, 128);
      enquiry.assignedAgentId = agentId || undefined;
      for (const v of store.visits) {
        if (v.enquiryId === enquiry.id && !v.assignedAgentId) {
          v.assignedAgentId = enquiry.assignedAgentId;
        }
      }
    }

    if (typeof req.body?.followUpDate === 'string') {
      enquiry.followUpDate = cleanStr(req.body.followUpDate, 30);
    }

    const noteText = cleanStr(req.body?.note, 1000);
    if (noteText) {
      enquiry.notes.push({
        id: crypto.randomUUID(),
        text: noteText,
        authorName: req.user!.name,
        createdAt: new Date().toISOString(),
      });
    }

    enquiry.updatedAt = new Date().toISOString();
    writeStore(store);
    res.json({ enquiry });
  });

  app.get('/api/admin/visits', requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
    const store = readStore();
    res.json({ visits: store.visits });
  });

  app.patch('/api/admin/visits/:id', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const visit = store.visits.find((v) => v.id === req.params.id);
    if (!visit) {
      res.status(404).json({ error: 'Visit not found.' });
      return;
    }

    const allowed: VisitStatus[] = ['Scheduled', 'Rescheduled', 'Completed', 'Cancelled'];
    if (typeof req.body?.status === 'string' && allowed.includes(req.body.status as VisitStatus)) {
      visit.status = req.body.status as VisitStatus;
    }
    if (req.body?.assignedAgentId !== undefined) {
      visit.assignedAgentId = cleanStr(req.body.assignedAgentId, 128) || undefined;
    }
    if (typeof req.body?.preferredDate === 'string' && req.body.preferredDate.trim()) {
      visit.preferredDate = cleanStr(req.body.preferredDate, 30);
    }
    if (typeof req.body?.preferredTime === 'string' && req.body.preferredTime.trim()) {
      visit.preferredTime = cleanStr(req.body.preferredTime, 30);
    }
    if (typeof req.body?.notes === 'string') {
      visit.notes = cleanStr(req.body.notes, 1000);
    }

    visit.updatedAt = new Date().toISOString();

    if (visit.customerId) {
      createNotification(
        store,
        visit.customerId,
        `Property Visit ${visit.status}`,
        `${visit.propertyTitle} — ${visit.preferredDate} at ${visit.preferredTime}.`,
        '/account'
      );
    }

    writeStore(store);
    res.json({ visit });
  });

  app.get('/api/admin/seller-submissions', requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
    const store = readStore();
    res.json({ submissions: store.sellerSubmissions });
  });

  app.patch('/api/admin/seller-submissions/:id', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const sub = store.sellerSubmissions.find((s) => s.id === req.params.id);
    if (!sub) {
      res.status(404).json({ error: 'Seller submission not found.' });
      return;
    }

    const status = cleanStr(req.body?.status, 30);
    if (status === 'Pending' || status === 'Approved' || status === 'Rejected') {
      sub.status = status;
      const linkedEnq = store.enquiries.find((e) => e.id === sub.linkedEnquiryId);
      if (linkedEnq) {
        linkedEnq.status = status === 'Rejected' ? 'Closed' : status === 'Approved' ? 'Negotiation' : linkedEnq.status;
        linkedEnq.updatedAt = new Date().toISOString();
      }
    }
    sub.updatedAt = new Date().toISOString();
    writeStore(store);
    res.json({ submission: sub });
  });

  app.post('/api/admin/seller-submissions/:id/convert', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const sub = store.sellerSubmissions.find((s) => s.id === req.params.id);
    if (!sub) {
      res.status(404).json({ error: 'Seller submission not found.' });
      return;
    }
    if (sub.convertedPropertyId) {
      const existingProp = store.properties.find((p) => p.id === sub.convertedPropertyId);
      if (existingProp) {
        res.json({ property: existingProp, submission: sub });
        return;
      }
    }

    const now = new Date().toISOString();
    const newProperty: Property = {
      id: crypto.randomUUID(),
      title: cleanStr(req.body?.title, 160) || `${sub.bhk} BHK ${sub.propertyType} in ${sub.locality}`,
      projectName: cleanStr(req.body?.projectName, 140) || `${sub.locality} Residence`,
      listingIntent: 'buy',
      propertyType: sub.propertyType,
      city: sub.city,
      locality: sub.locality,
      address: sub.address || `${sub.locality}, ${sub.city}`,
      price: sub.expectedPrice,
      bhk: sub.bhk,
      bathrooms: Math.max(1, sub.bhk),
      carpetArea: sub.propertySize,
      builtUpArea: Math.round(sub.propertySize * 1.18),
      floorInfo: cleanStr(req.body?.floorInfo, 80) || 'Standard Floor',
      parkingDetails: cleanStr(req.body?.parkingDetails, 120) || '1 Covered Bay',
      possessionStatus: 'Ready to Move',
      listingStatus: (req.body?.publishImmediately ? 'Active' : 'Draft') as ListingStatus,
      featured: false,
      description: sub.description || `${sub.bhk} BHK ${sub.propertyType} located in ${sub.locality}, ${sub.city}.`,
      amenities: [],
      images: sub.images,
      coordinates: { lat: 12.9716, lng: 77.5946 },
      createdAt: now,
      updatedAt: now,
    };

    sub.status = 'Converted';
    sub.convertedPropertyId = newProperty.id;
    sub.updatedAt = now;

    const linkedEnq = store.enquiries.find((e) => e.id === sub.linkedEnquiryId);
    if (linkedEnq) {
      linkedEnq.propertyId = newProperty.id;
      linkedEnq.status = 'Converted';
      linkedEnq.updatedAt = now;
    }

    store.properties.unshift(newProperty);
    writeStore(store);
    res.status(201).json({ property: newProperty, submission: sub });
  });

  app.get('/api/admin/agents', requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
    const store = readStore();
    const agentsWithCounts = store.agents.map((agent) => ({
      ...agent,
      enquiryCount: store.enquiries.filter((e) => e.assignedAgentId === agent.id).length,
      visitCount: store.visits.filter((v) => v.assignedAgentId === agent.id).length,
      completedVisits: store.visits.filter((v) => v.assignedAgentId === agent.id && v.status === 'Completed').length,
    }));
    res.json({ agents: agentsWithCounts });
  });

  app.post('/api/admin/agents', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
    const name = cleanStr(req.body?.name, 100);
    const email = normalizeEmail(cleanStr(req.body?.email, 160));
    const phone = cleanStr(req.body?.phone, 24);
    const specialization = cleanStr(req.body?.specialization, 120) || 'Residential Advisory';
    const cities = Array.isArray(req.body?.cities)
      ? req.body.cities.filter((c: unknown): c is string => typeof c === 'string').slice(0, 10)
      : [];
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name || !isValidEmail(email) || !phone || password.length < 8) {
      res.status(400).json({ error: 'Name, valid email, phone, and password (min 8 chars) are required.' });
      return;
    }

    const store = readStore();
    if (store.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const userId = crypto.randomUUID();
    const agentId = crypto.randomUUID();
    const { hash, salt } = hashPassword(password);

    const agentUser: StoredUser = {
      id: userId,
      name,
      email,
      phone,
      city: cities[0] || '',
      role: 'agent',
      agentId,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: now,
      updatedAt: now,
    };

    const agent: Agent = {
      id: agentId,
      userId,
      name,
      email,
      phone,
      specialization,
      cities,
      active: true,
      createdAt: now,
      updatedAt: now,
    };

    store.users.push(agentUser);
    store.agents.unshift(agent);
    writeStore(store);

    res.status(201).json({ agent });
  });

  app.patch('/api/admin/agents/:id', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const agent = store.agents.find((a) => a.id === req.params.id);
    if (!agent) {
      res.status(404).json({ error: 'Agent not found.' });
      return;
    }
    if (typeof req.body?.name === 'string' && req.body.name.trim()) agent.name = cleanStr(req.body.name, 100);
    if (typeof req.body?.phone === 'string') agent.phone = cleanStr(req.body.phone, 24);
    if (typeof req.body?.specialization === 'string') agent.specialization = cleanStr(req.body.specialization, 120);
    if (Array.isArray(req.body?.cities)) {
      agent.cities = req.body.cities.filter((c: unknown): c is string => typeof c === 'string').slice(0, 10);
    }
    if (typeof req.body?.active === 'boolean') agent.active = req.body.active;
    agent.updatedAt = new Date().toISOString();

    const user = store.users.find((u) => u.id === agent.userId);
    if (user) {
      user.name = agent.name;
      user.phone = agent.phone;
      user.updatedAt = agent.updatedAt;
    }

    writeStore(store);
    res.json({ agent });
  });

  app.get('/api/admin/customers', requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
    const store = readStore();
    const customers = store.users
      .filter((u) => u.role === 'customer')
      .map((u) => ({
        ...toPublicUser(u),
        enquiryCount: store.enquiries.filter((e) => e.customerId === u.id || e.email === u.email).length,
        visitCount: store.visits.filter((v) => v.customerId === u.id || v.customerEmail === u.email).length,
      }));
    res.json({ customers });
  });

  // Unknown API routes should return JSON 404 instead of SPA HTML fallback
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const httpServer = http.createServer(app);

  // --- VITE / STATIC SERVING ---

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Lighthouse Group server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
