/**
 * Buzz a friend, through the user's own Firebase project (see docs/BUZZ.md).
 *
 * Data: pairs/{code} (two member uids, and until when the code can still be used to join); buzzes/{id} (one routine
 * buzz, written by a member); users/{uid}/devices/{token} (each phone's push token and language). A Cloud Function
 * (functions/index.js) sends the push when a buzz is written. Nothing here runs unless the build has a Firebase
 * configuration (accountAvailable) and the person has signed in with Google.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { canJoin, isValidCode, newPairCode, normalizeCode, pairExpired, PAIR_TTL_MS, type BuzzKind } from '@/core/buzz';
import { useSettings } from '@/stores/settingsStore';
import { accountAvailable, firebaseHandles, useAccount } from './account';

export const BUZZ_CHANNEL = 'rafeeq-buzz';

export interface BuzzPair {
  code: string;
  members: string[];
  /** Until when a new friend can still join with this code (the pairing itself lasts until someone leaves it). */
  joinUntil: number;
}

function uid(): string {
  const u = useAccount.getState().user;
  if (!u) throw new Error('signed-out');
  return u.uid;
}

async function handles() {
  if (!accountAvailable) throw new Error('not-configured');
  return firebaseHandles();
}

/** A high-priority channel so the buzz vibrates and shows even on a quiet phone. */
export async function ensureBuzzChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(BUZZ_CHANNEL, {
    name: 'Buzz from a friend',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 400, 200, 400],
    enableVibrate: true,
    sound: 'default',
  });
}

/** Saves this phone's push token under the signed-in user so friends can buzz it. False when notifications are off. */
export async function registerDevice(): Promise<boolean> {
  const perm = await Notifications.getPermissionsAsync();
  let status = perm.status;
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return false;
  await ensureBuzzChannel();
  const tok = await Notifications.getDevicePushTokenAsync();
  if (typeof tok.data !== 'string' || !tok.data) return false;
  const { store } = await handles();
  const { doc, serverTimestamp, setDoc } = await import('firebase/firestore');
  await setDoc(
    doc(store, 'users', uid(), 'devices', tok.data),
    { token: tok.data, lang: useSettings.getState().language, updatedAt: serverTimestamp() },
    { merge: true },
  );
  return true;
}

/** A new joint code for the person to share. Retries if a random code is already taken. */
export async function createPair(): Promise<BuzzPair> {
  const { store } = await handles();
  const { doc, getDoc, serverTimestamp, setDoc, Timestamp } = await import('firebase/firestore');
  for (let i = 0; i < 5; i++) {
    const code = newPairCode();
    const ref = doc(store, 'pairs', code);
    if ((await getDoc(ref)).exists()) continue;
    const joinUntil = Date.now() + PAIR_TTL_MS;
    await setDoc(ref, { members: [uid()], createdAt: serverTimestamp(), joinUntil: Timestamp.fromMillis(joinUntil) });
    return { code, members: [uid()], joinUntil };
  }
  throw new Error('try-again');
}

/** Joins a friend's pair with their code. Errors: invalid-code, not-found, expired, full. */
export async function joinPair(input: string): Promise<BuzzPair> {
  const code = normalizeCode(input);
  if (!isValidCode(code)) throw new Error('invalid-code');
  const { store } = await handles();
  const { arrayUnion, doc, getDoc, updateDoc } = await import('firebase/firestore');
  const ref = doc(store, 'pairs', code);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('not-found');
  const data = snap.data();
  const members = (data.members as string[]) ?? [];
  const joinUntil = (data.joinUntil as { toMillis: () => number }).toMillis();
  const state = canJoin(members, uid());
  if (state === 'member') return { code, members, joinUntil };
  if (state === 'full') throw new Error('full');
  if (pairExpired(joinUntil, Date.now())) throw new Error('expired');
  await updateDoc(ref, { members: arrayUnion(uid()) });
  return { code, members: [...members, uid()], joinUntil };
}

/** Every pair the signed-in person is in. */
export async function listPairs(): Promise<BuzzPair[]> {
  const { store } = await handles();
  const { collection, getDocs, query, where } = await import('firebase/firestore');
  const snaps = await getDocs(query(collection(store, 'pairs'), where('members', 'array-contains', uid())));
  return snaps.docs.map((d) => ({
    code: d.id,
    members: (d.data().members as string[]) ?? [],
    joinUntil: (d.data().joinUntil as { toMillis: () => number }).toMillis(),
  }));
}

/** Sends one routine buzz to the friend in this pair. The server limits how many can go out in a short time. */
export async function sendBuzz(pairCode: string, kind: BuzzKind): Promise<void> {
  const { store } = await handles();
  const { addDoc, collection, serverTimestamp } = await import('firebase/firestore');
  await addDoc(collection(store, 'buzzes'), { pairId: pairCode, from: uid(), kind, createdAt: serverTimestamp() });
}

/** Ends the link for both people in the pair. */
export async function leavePair(pairCode: string): Promise<void> {
  const { store } = await handles();
  const { deleteDoc, doc } = await import('firebase/firestore');
  await deleteDoc(doc(store, 'pairs', pairCode));
}
