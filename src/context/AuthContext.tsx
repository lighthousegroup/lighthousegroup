import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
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
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { fetchUserFavouriteIds, toggleUserFavourite } from '../lib/firestoreService';
import type { PublicUser, UserRole } from '../types';

interface AuthContextValue {
  user: PublicUser | null;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  loading: boolean;
  favouriteIds: string[];
  signInWithGoogle: () => Promise<PublicUser>;
  logout: () => Promise<void>;
  toggleFavourite: (propertyId: string) => Promise<boolean>;
  updateUserLocal: (user: PublicUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

async function resolveUserProfile(fbUser: FirebaseUser): Promise<PublicUser> {
  const uid = fbUser.uid;
  const email = (fbUser.email || '').trim().toLowerCase();
  const displayName = (fbUser.displayName || email.split('@')[0] || 'Client').trim().slice(0, 100);

  let isAdminUser = email === BOOTSTRAP_ADMIN_EMAIL && fbUser.emailVerified;
  if (!isAdminUser) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      if (adminSnap.exists()) isAdminUser = true;
    } catch {
      // Not an admin
    }
  }

  let matchedAgentId: string | undefined;
  if (!isAdminUser && email) {
    try {
      const agentSnap = await getDocs(
        query(collection(db, 'agents'), where('email', '==', email), limit(1))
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
      // No agent record
    }
  }

  const resolvedRole: UserRole = isAdminUser ? 'admin' : matchedAgentId ? 'agent' : 'customer';

  const userRef = doc(db, 'users', uid);
  let userData: Record<string, unknown> | null = null;
  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      userData = userSnap.data();
    } else {
      const newProfile = {
        name: displayName,
        email: fbUser.email || email,
        phone: fbUser.phoneNumber || '',
        city: '',
        role: isAdminUser ? 'admin' : 'customer',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, newProfile);
      const freshSnap = await getDoc(userRef);
      userData = freshSnap.exists() ? freshSnap.data() : newProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  return {
    id: uid,
    name: String(userData?.name || displayName),
    email: String(userData?.email || fbUser.email || email),
    phone: String(userData?.phone || ''),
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

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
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
        setUser(profile);
        try {
          const favs = await fetchUserFavouriteIds(fbUser.uid);
          setFavouriteIds(favs);
        } catch {
          setFavouriteIds([]);
        }
      } catch {
        setUser(null);
        setFavouriteIds([]);
      } finally {
        setAuthReady(true);
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    const profile = await resolveUserProfile(cred.user);
    setFirebaseUser(cred.user);
    setUser(profile);
    try {
      const favs = await fetchUserFavouriteIds(cred.user.uid);
      setFavouriteIds(favs);
    } catch {
      setFavouriteIds([]);
    }
    return profile;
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
        saved ? (prev.includes(propertyId) ? prev : [...prev, propertyId]) : prev.filter((id) => id !== propertyId)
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
