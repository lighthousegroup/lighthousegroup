import { deleteApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

export const effectiveConfig = {
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseConfig.projectId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || firebaseConfig.appId,
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || firebaseConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfig.authDomain,
  firestoreDatabaseId:
    import.meta.env.VITE_FIREBASE_DATABASE_ID || firebaseConfig.firestoreDatabaseId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfig.storageBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfig.messagingSenderId,
};

const app = initializeApp(effectiveConfig);
export const db = getFirestore(app, effectiveConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function createSecondaryProvisionerAuth() {
  const existing = getApps().find((a) => a.name === 'adminProvisioner');
  if (existing) {
    await deleteApp(existing);
  }
  const secondaryApp = initializeApp(effectiveConfig, 'adminProvisioner');
  return {
    secondaryAuth: getAuth(secondaryApp),
    cleanup: () => deleteApp(secondaryApp),
  };
}

export function normalizeAdminUsername(raw: string): string {
  const cleaned = raw.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,32}$/.test(cleaned)) {
    throw new Error(
      'Username must be 3–32 characters using only letters, numbers, dots, underscores, or hyphens.'
    );
  }
  return cleaned;
}

export function adminUsernameToAuthEmail(username: string): string {
  const normalized = normalizeAdminUsername(username);
  return `${normalized}@admin.lighthouse.internal`;
}

export function normalizePhoneE164(raw: string): string {
  const stripped = raw.replace(/[\s()-]/g, '').trim();
  if (!stripped) {
    throw new Error('Please enter a valid mobile number.');
  }
  let candidate = stripped;
  if (/^\d{10}$/.test(candidate)) {
    candidate = `+91${candidate}`;
  } else if (/^0\d{10}$/.test(candidate)) {
    candidate = `+91${candidate.slice(1)}`;
  } else if (/^91\d{10}$/.test(candidate)) {
    candidate = `+${candidate}`;
  }
  if (!/^\+[1-9]\d{7,14}$/.test(candidate)) {
    throw new Error('Enter a valid 10-digit Indian mobile number or international format (e.g. +919876543210).');
  }
  return candidate;
}

export function formatFirebaseAuthError(err: unknown, fallback = 'Authentication failed.'): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled yet in Firebase Console → Authentication → Sign-in method.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid admin username or password.';
    case 'auth/email-already-in-use':
      return 'That admin username is already assigned.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters (8+ recommended).';
    case 'auth/invalid-verification-code':
      return 'The verification code is incorrect. Please check and try again.';
    case 'auth/code-expired':
      return 'Verification code expired. Please request a new OTP.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/captcha-check-failed':
      return 'Security verification failed. Please refresh and try again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing authentication.';
    default:
      return err instanceof Error ? err.message : fallback;
  }
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
