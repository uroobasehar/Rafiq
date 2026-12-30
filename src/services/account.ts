/**
 * Google sign-in and cloud backup, through the user's own Firebase project.
 *
 * Nothing here is active until the app is built with a Firebase configuration (google-services.json in the project
 * root, read by app.config.ts into `extra.firebase`). Without it the Account page offers only the backup file.
 *
 * Flow: the native Google Sign-In module returns a Google ID token for the project's web client; Firebase Auth (the
 * JavaScript SDK) signs in with it; the backup JSON is stored in Firestore under users/{uid}, in chunks under the
 * 1 MiB document limit. Firestore rules (firestore.rules) let each user read and write only their own documents.
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { create } from 'zustand';
import type { FirebaseApp } from 'firebase/app';
import type { Auth, User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import { createBackup, parseBackup, restoreBackup } from './backup';

interface FirebaseConfig {
  apiKey: string;
  projectId: string;
  appId: string;
  authDomain: string;
  storageBucket?: string;
  messagingSenderId?: string;
  webClientId: string;
}

const config = (Constants.expoConfig?.extra?.firebase ?? null) as FirebaseConfig | null;

/** Google sign-in is offered only on Android builds made with a Firebase configuration. */
export const accountAvailable = Platform.OS === 'android' && !!config?.apiKey && !!config.webClientId;

export interface AccountUser {
  uid: string;
  name: string;
  email: string;
  photo: string | null;
}

export const useAccount = create<{ user: AccountUser | null; ready: boolean; lastBackup: string | null }>(() => ({ user: null, ready: false, lastBackup: null }));

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let store: Firestore | null = null;

async function firebase() {
  if (!config) throw new Error('not-configured');
  if (app && auth && store) return { auth, store };
  const { initializeApp, getApps } = await import('firebase/app');
  const authMod = await import('firebase/auth');
  const { getFirestore } = await import('firebase/firestore');
  app = getApps()[0] ?? initializeApp({ apiKey: config.apiKey, authDomain: config.authDomain, projectId: config.projectId, appId: config.appId, storageBucket: config.storageBucket, messagingSenderId: config.messagingSenderId });
  // React Native keeps the session in the app's key-value storage (the RN build of firebase/auth provides this).
  const rnPersistence = (authMod as unknown as { getReactNativePersistence?: (s: unknown) => unknown }).getReactNativePersistence;
  try {
    if (rnPersistence) {
      const { default: Storage } = await import('expo-sqlite/kv-store');
      auth = authMod.initializeAuth(app, { persistence: rnPersistence(Storage) as never });
    } else {
      auth = authMod.getAuth(app);
    }
  } catch {
    auth = authMod.getAuth(app);
  }
  store = getFirestore(app);
  authMod.onAuthStateChanged(auth, (u: User | null) => {
    useAccount.setState({ user: u ? { uid: u.uid, name: u.displayName ?? '', email: u.email ?? '', photo: u.photoURL } : null, ready: true });
    if (u) void readLastBackup();
  });
  return { auth, store };
}

/** The signed-in Firebase handles, for the buzz feature (src/services/buzz.ts). Throws when the build has no configuration. */
export async function firebaseHandles() {
  return firebase();
}

/** Starts Firebase (restores a signed-in session) when the build has a configuration. */
export async function initAccount() {
  if (!accountAvailable) {
    useAccount.setState({ ready: true });
    return;
  }
  try {
    await firebase();
  } catch {
    useAccount.setState({ ready: true });
  }
}

async function googleIdToken(): Promise<string> {
  const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
  GoogleSignin.configure({ webClientId: config!.webClientId, offlineAccess: false });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const res = await GoogleSignin.signIn();
  if (res.type !== 'success' || !res.data.idToken) throw new Error('cancelled');
  return res.data.idToken;
}

export async function signInWithGoogle(): Promise<AccountUser> {
  const { auth } = await firebase();
  const { GoogleAuthProvider, signInWithCredential } = await import('firebase/auth');
  const token = await googleIdToken();
  const cred = await signInWithCredential(auth, GoogleAuthProvider.credential(token));
  const u = cred.user;
  const user = { uid: u.uid, name: u.displayName ?? '', email: u.email ?? '', photo: u.photoURL };
  useAccount.setState({ user });
  return user;
}

export async function signOutAccount() {
  const { auth } = await firebase();
  const { signOut } = await import('firebase/auth');
  await signOut(auth);
  try {
    const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
    await GoogleSignin.signOut();
  } catch {
    // not signed in with Google on this phone
  }
  useAccount.setState({ user: null, lastBackup: null });
}

const CHUNK = 900_000;

function uid(): string {
  const u = useAccount.getState().user;
  if (!u) throw new Error('signed-out');
  return u.uid;
}

async function readLastBackup() {
  try {
    const { store } = await firebase();
    const { doc, getDoc } = await import('firebase/firestore');
    const snap = await getDoc(doc(store, 'users', uid()));
    useAccount.setState({ lastBackup: (snap.data()?.backupAt as string | undefined) ?? null });
  } catch {
    // offline: shown as unknown
  }
}

/** Uploads a fresh backup, replacing the previous one. */
export async function backupToCloud(): Promise<string> {
  const { store } = await firebase();
  const { doc, writeBatch } = await import('firebase/firestore');
  const json = JSON.stringify(await createBackup());
  const parts = Math.ceil(json.length / CHUNK);
  const id = uid();
  const batch = writeBatch(store);
  for (let i = 0; i < parts; i++) batch.set(doc(store, 'users', id, 'backup', String(i)), { data: json.slice(i * CHUNK, (i + 1) * CHUNK) });
  const at = new Date().toISOString();
  batch.set(doc(store, 'users', id), { backupAt: at, parts, size: json.length, platform: Platform.OS }, { merge: true });
  await batch.commit();
  useAccount.setState({ lastBackup: at });
  return at;
}

/** Downloads the cloud backup and replaces this phone's data with it. */
export async function restoreFromCloud() {
  const { store } = await firebase();
  const { doc, getDoc } = await import('firebase/firestore');
  const id = uid();
  const meta = await getDoc(doc(store, 'users', id));
  const parts = Number(meta.data()?.parts ?? 0);
  if (!parts) throw new Error('no-backup');
  let json = '';
  for (let i = 0; i < parts; i++) json += String((await getDoc(doc(store, 'users', id, 'backup', String(i)))).data()?.data ?? '');
  return restoreBackup(parseBackup(json));
}

/** Deletes the cloud backup and the account (Play policy: in-app account deletion). */
export async function deleteAccount() {
  const { auth, store } = await firebase();
  const { doc, getDoc, writeBatch } = await import('firebase/firestore');
  const { GoogleAuthProvider, reauthenticateWithCredential } = await import('firebase/auth');
  const id = uid();
  const meta = await getDoc(doc(store, 'users', id));
  const parts = Number(meta.data()?.parts ?? 0);
  const batch = writeBatch(store);
  for (let i = 0; i < Math.max(parts, 1); i++) batch.delete(doc(store, 'users', id, 'backup', String(i)));
  batch.delete(doc(store, 'users', id));
  await batch.commit();
  const current = auth.currentUser;
  if (current) {
    try {
      await current.delete();
    } catch {
      // Firebase asks for a recent sign-in before deleting: confirm with Google once more.
      await reauthenticateWithCredential(current, GoogleAuthProvider.credential(await googleIdToken()));
      await current.delete();
    }
  }
  try {
    const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
    await GoogleSignin.revokeAccess();
    await GoogleSignin.signOut();
  } catch {
    // nothing to revoke
  }
  useAccount.setState({ user: null, lastBackup: null });
}
