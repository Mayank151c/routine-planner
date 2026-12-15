import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc, waitForPendingWrites } from "firebase/firestore";
import { auth, firestore } from "./client";

const SCHEMA_VERSION = 2;

export const subscribeToUser = callback => onAuthStateChanged(auth, callback);

export const loginWithEmail = (email, password) =>
  signInWithEmailAndPassword(auth, email, password);

export const createAccountWithEmail = (email, password) =>
  createUserWithEmailAndPassword(auth, email, password);

export const signOutUser = () => signOut(auth);
export const waitForCloudWrites = () => waitForPendingWrites(firestore);

export const loadCloudState = async userId => {
  const snapshot = await getDoc(doc(firestore, "users", userId));
  if (!snapshot.exists()) return null;
  const data = snapshot.data();
  return data.state || null;
};

export const saveCloudState = (userId, state) =>
  setDoc(doc(firestore, "users", userId), {
    schemaVersion: SCHEMA_VERSION,
    state,
    clientRevision: `${Date.now()}-${globalThis.crypto?.randomUUID?.() || Math.random().toString(16).slice(2)}`,
    updatedAt: serverTimestamp()
  });
