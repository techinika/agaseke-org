import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  QueryConstraint,
  DocumentData,
  WithFieldValue,
  serverTimestamp,
} from 'firebase/firestore';
import { getDb } from './client';

/**
 * Strips keys whose value is `undefined` so Firestore never throws
 * "Function ... called with invalid data. Unsupported field value: undefined".
 * Deliberate `null` values are preserved so optional fields can be cleared.
 */
function omitUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result;
}

export async function getDocument<T>(path: string): Promise<T | null> {
  try {
    const db = getDb();
    const snap = await getDoc(doc(db, path));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as T;
  } catch (error) {
    console.error(`Error fetching document at ${path}:`, error);
    throw error;
  }
}

export async function setDocument<T extends DocumentData>(
  path: string,
  data: WithFieldValue<T>
): Promise<void> {
  try {
    const db = getDb();
    const clean = omitUndefined(data as Record<string, unknown>);
    await setDoc(doc(db, path), { ...clean, updatedAt: serverTimestamp() }, { merge: true });
  } catch (error) {
    console.error(`Error setting document at ${path}:`, error);
    throw error;
  }
}

export async function updateDocument(path: string, data: Partial<DocumentData>): Promise<void> {
  try {
    const db = getDb();
    const clean = omitUndefined(data as Record<string, unknown>);
    await updateDoc(doc(db, path), { ...clean, updatedAt: serverTimestamp() });
  } catch (error) {
    console.error(`Error updating document at ${path}:`, error);
    throw error;
  }
}

export async function deleteDocument(path: string): Promise<void> {
  try {
    const db = getDb();
    await deleteDoc(doc(db, path));
  } catch (error) {
    console.error(`Error deleting document at ${path}:`, error);
    throw error;
  }
}

export async function addDocument<T extends DocumentData>(
  path: string,
  data: T
): Promise<string> {
  try {
    const db = getDb();
    const clean = omitUndefined(data as Record<string, unknown>);
    const ref = await addDoc(collection(db, path), {
      ...clean,
      ...('createdAt' in clean ? {} : { createdAt: serverTimestamp() }),
    });
    return ref.id;
  } catch (error) {
    console.error(`Error adding document to ${path}:`, error);
    throw error;
  }
}

export async function queryDocuments<T>(
  path: string,
  ...constraints: QueryConstraint[]
): Promise<T[]> {
  try {
    const db = getDb();
    const q = query(collection(db, path), ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as T));
  } catch (error) {
    console.error(`Error querying documents at ${path}:`, error);
    throw error;
  }
}
