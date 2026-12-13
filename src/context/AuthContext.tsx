import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  RecaptchaVerifier,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updatePassword,
  type ConfirmationResult,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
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
import {
  adminUsernameToAuthEmail,
  auth,
  db,
  formatFirebaseAuthError,
  googleProvider,
  handleFirestoreError,
  normalizeAdminUsername,
  normalizePhoneE164,
  OperationType,
} from '../firebase';
import { fetchUserFavouriteIds, toggleUserFavourite } from '../lib/firestoreService';
import type { PublicUser, UserRole } from '../types';

export interface RegistrationHint {
  name?: string;
  city?: string;
  email?: string;
}

interface AuthContextValue {
  user: PublicUser | null;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  loading: boolean;
  favouriteIds: string[];
  signInWithGoogle: (hint?: RegistrationHint) => Promise<PublicUser>;
  sendPhoneOtp: (phoneInput: string, containerId: string) => Promise<ConfirmationResult>;
  verifyPhoneOtp: (
    confirmation: ConfirmationResult,
    otpCode: string,
    hint?: RegistrationHint
  ) => Promise<PublicUser>;
  signInAdminUsername: (username: string, password: string) => Promise<PublicUser>;
  initializePrimaryAdmin: (input: {
    displayName: string;
    username: string;
    password: string;
  }) => Promise<PublicUser>;
  changeAdminPassword: (newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  toggleFavourite: (propertyId: string) => Promise<boolean>;
  updateUserLocal: (user: PublicUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (
    val &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

async function resolveUserProfile(
  fbUser: FirebaseUser,
  hint?: RegistrationHint
): Promise<PublicUser | null> {
  const uid = fbUser.uid;
  const providerIds = fbUser.providerData.map((p) => p.providerId);
  const isPasswordAdminSession = providerIds.includes('password');
  const isPhoneSession = providerIds.includes('phone') && Boolean(fbUser.phoneNumber);
  const verifiedEmail = fbUser.emailVerified && fbUser.email ? fbUser.email.trim().toLowerCase() : '';

  let isAdminUser = false;
  let adminUsername: string | undefined;
  let adminDisplayName: string | undefined;

  if (isPasswordAdminSession) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      if (adminSnap.exists() && adminSnap.data()?.active === true) {
        isAdminUser = true;
        adminUsername = String(adminSnap.data()?.username || '');
        adminDisplayName = String(adminSnap.data()?.displayName || '');
      }
    } catch {
      isAdminUser = false;
    }

    if (!isAdminUser) {
      return null;
    }
  }

  let matchedAgentId: string | undefined;
  if (!isAdminUser && verifiedEmail) {
    try {
      const agentSnap = await getDocs(
        query(collection(db, 'agents'), where('email', '==', verifiedEmail), limit(1))
      );
      if (!agentSnap.empty) {
        const agDoc = agentSnap.docs[0];
        const agData = agDoc.data();
        if (agData.active) {
          matchedAgentId = agDoc.id;
          if (!agData.userId) {
            await updateDoc(doc(db, 'agents', agDoc.id), {
              userId: uid,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }
    } catch {
      // Not an active agent
    }
  }

  const resolvedRole: UserRole = isAdminUser ? 'admin' : matchedAgentId ? 'agent' : 'customer';

  const fallbackName = (
    hint?.name ||
    fbUser.displayName ||
    adminDisplayName ||
    (verifiedEmail ? verifiedEmail.split('@')[0] : '') ||
    (isPhoneSession ? 'Lighthouse Member' : 'Client')
  )
    .trim()
    .slice(0, 100);

  const userRef = doc(db, 'users', uid);
  let userData: Record<string, unknown> | null = null;
  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      userData = userSnap.data();
    } else {
      const newProfile: Record<string, unknown> = {
        name: fallbackName,
        email: verifiedEmail || (hint?.email ? hint.email.trim().toLowerCase().slice(0, 160) : ''),
        phone: fbUser.phoneNumber || '',
        city: (hint?.city || '').trim().slice(0, 80),
        role: isAdminUser ? 'admin' : 'customer',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (adminUsername) newProfile.username = adminUsername;
      await setDoc(userRef, newProfile);
      const freshSnap = await getDoc(userRef);
      userData = freshSnap.exists() ? freshSnap.data() : newProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  return {
    id: uid,
    name: String(userData?.name || fallbackName),
    username: userData?.username ? String(userData.username) : adminUsername,
    email: String(userData?.email ?? verifiedEmail),
    phone: String(userData?.phone || fbUser.phoneNumber || ''),
    city: String(userData?.city || ''),
    role: resolvedRole,
    agentId: matchedAgentId,
    createdAt: toIso(userData?.createdAt),
    updatedAt: toIso(userData?.updatedAt),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [favouriteIds, setFavouriteIds] = useState<string[]>([]);

  const suppressListenerRef = useRef(false);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (suppressListenerRef.current) {
        return;
      }
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setUser(null);
        setFavouriteIds([]);
        setAuthReady(true);
        setLoading(false);
        return;
      }

      try {
        const profile = await resolveUserProfile(fbUser);
        if (!profile) {
          await signOut(auth);
          setFirebaseUser(null);
          setUser(null);
          setFavouriteIds([]);
        } else {
          setUser(profile);
          try {
            const favs = await fetchUserFavouriteIds(fbUser.uid);
            setFavouriteIds(favs);
          } catch {
            setFavouriteIds([]);
          }
        }
      } catch {
        setUser(null);
        setFavouriteIds([]);
      } finally {
        setAuthReady(true);
        setLoading(false);
      }
    });

    return () => {
      unsubscribe();
      recaptchaRef.current?.clear();
      recaptchaRef.current = null;
    };
  }, []);

  const signInWithGoogle = useCallback(async (hint?: RegistrationHint) => {
    suppressListenerRef.current = true;
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const profile = await resolveUserProfile(cred.user, hint);
      if (!profile) {
        await signOut(auth);
        throw new Error('Unable to sign in with this Google account.');
      }
      setFirebaseUser(cred.user);
      setUser(profile);
      try {
        const favs = await fetchUserFavouriteIds(cred.user.uid);
        setFavouriteIds(favs);
      } catch {
        setFavouriteIds([]);
      }
      return profile;
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err, 'Google sign-in failed.'));
    } finally {
      suppressListenerRef.current = false;
    }
  }, []);

  const sendPhoneOtp = useCallback(async (phoneInput: string, containerId: string) => {
    const e164 = normalizePhoneE164(phoneInput);
    const container = document.getElementById(containerId);
    if (!container) {
      throw new Error('Verification container is not ready. Please try again.');
    }

    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // Ignore clear errors
      }
      recaptchaRef.current = null;
    }
    container.innerHTML = '';

    try {
      const verifier = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
      recaptchaRef.current = verifier;
      return await signInWithPhoneNumber(auth, e164, verifier);
    } catch (err) {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // Ignore
        }
        recaptchaRef.current = null;
      }
      throw new Error(formatFirebaseAuthError(err, 'Could not send verification OTP.'));
    }
  }, []);

  const verifyPhoneOtp = useCallback(
    async (confirmation: ConfirmationResult, otpCode: string, hint?: RegistrationHint) => {
      const cleanCode = otpCode.trim();
      if (!/^\d{6}$/.test(cleanCode)) {
        throw new Error('Enter the 6-digit OTP code sent to your phone.');
      }

      suppressListenerRef.current = true;
      try {
        const cred = await confirmation.confirm(cleanCode);
        const profile = await resolveUserProfile(cred.user, hint);
        if (!profile) {
          await signOut(auth);
          throw new Error('Unable to verify your phone profile.');
        }

        // If user entered registration name/email/city and profile previously had defaults, update them
        if (hint && (hint.name?.trim() || hint.city?.trim() || hint.email?.trim())) {
          const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
          let changed = false;
          if (hint.name?.trim() && (!profile.name || profile.name === 'Lighthouse Member')) {
            updates.name = hint.name.trim().slice(0, 100);
            profile.name = String(updates.name);
            changed = true;
          }
          if (hint.city?.trim() && !profile.city) {
            updates.city = hint.city.trim().slice(0, 80);
            profile.city = String(updates.city);
            changed = true;
          }
          if (hint.email?.trim() && !profile.email) {
            updates.email = hint.email.trim().toLowerCase().slice(0, 160);
            profile.email = String(updates.email);
            changed = true;
          }
          if (changed) {
            await updateDoc(doc(db, 'users', cred.user.uid), updates).catch(() => {});
          }
        }

        setFirebaseUser(cred.user);
        setUser(profile);
        try {
          const favs = await fetchUserFavouriteIds(cred.user.uid);
          setFavouriteIds(favs);
        } catch {
          setFavouriteIds([]);
        }
        return profile;
      } catch (err) {
        throw new Error(formatFirebaseAuthError(err, 'OTP verification failed.'));
      } finally {
        suppressListenerRef.current = false;
      }
    },
    []
  );

  const signInAdminUsername = useCallback(async (usernameInput: string, password: string) => {
    const authEmail = adminUsernameToAuthEmail(usernameInput);
    if (!password) {
      throw new Error('Password is required.');
    }

    suppressListenerRef.current = true;
    try {
      const cred = await signInWithEmailAndPassword(auth, authEmail, password);
      const profile = await resolveUserProfile(cred.user);
      if (!profile || profile.role !== 'admin') {
        await signOut(auth);
        throw new Error('This admin username is disabled or does not have administrator access.');
      }
      setFirebaseUser(cred.user);
      setUser(profile);
      setFavouriteIds([]);
      return profile;
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err, 'Invalid admin username or password.'));
    } finally {
      suppressListenerRef.current = false;
    }
  }, []);

  const initializePrimaryAdmin = useCallback(
    async (input: { displayName: string; username: string; password: string }) => {
      const username = normalizeAdminUsername(input.username);
      const displayName = input.displayName.trim().slice(0, 100);
      if (!displayName) throw new Error('Full name is required.');
      if (input.password.length < 8) {
        throw new Error('Password must be at least 8 characters long.');
      }

      suppressListenerRef.current = true;
      try {
        const cred = await createUserWithEmailAndPassword(
          auth,
          adminUsernameToAuthEmail(username),
          input.password
        );
        const uid = cred.user.uid;

        const batch = writeBatch(db);
        batch.set(doc(db, 'system', 'adminBootstrap'), {
          initialized: true,
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, 'admins', uid), {
          username,
          displayName,
          active: true,
          isPrimary: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'users', uid), {
          name: displayName,
          username,
          email: '',
          phone: '',
          city: '',
          role: 'admin',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();

        const profile: PublicUser = {
          id: uid,
          name: displayName,
          username,
          email: '',
          phone: '',
          city: '',
          role: 'admin',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setFirebaseUser(cred.user);
        setUser(profile);
        setFavouriteIds([]);
        return profile;
      } catch (err) {
        throw new Error(formatFirebaseAuthError(err, 'Unable to initialize primary admin account.'));
      } finally {
        suppressListenerRef.current = false;
      }
    },
    []
  );

  const changeAdminPassword = useCallback(async (newPassword: string) => {
    if (!auth.currentUser) throw new Error('Not signed in.');
    if (newPassword.length < 8) {
      throw new Error('Password must be at least 8 characters long.');
    }
    try {
      await updatePassword(auth.currentUser, newPassword);
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err, 'Unable to update password. Please sign in again first.'));
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setFirebaseUser(null);
    setUser(null);
    setFavouriteIds([]);
  }, []);

  const toggleFavourite = useCallback(
    async (propertyId: string) => {
      if (!user) throw new Error('Authentication required');
      const saved = await toggleUserFavourite(user.id, propertyId);
      setFavouriteIds((prev) =>
        saved
          ? prev.includes(propertyId)
            ? prev
            : [...prev, propertyId]
          : prev.filter((id) => id !== propertyId)
      );
      return saved;
    },
    [user]
  );

  const updateUserLocal = useCallback((updated: PublicUser) => {
    setUser(updated);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        authReady,
        loading,
        favouriteIds,
        signInWithGoogle,
        sendPhoneOtp,
        verifyPhoneOtp,
        signInAdminUsername,
        initializePrimaryAdmin,
        changeAdminPassword,
        logout,
        toggleFavourite,
        updateUserLocal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
