import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  sanitizeFoundationsProgress,
  type FoundationsProgressStore,
  type MasteryScoreRecord,
} from '../utils/foundationsProgress';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './firebaseClient';

const FOUNDATIONS_DOC_ID = 'main';
const MAX_STUDIED_KEYS = 250;
const MAX_PRACTICE_ENTRIES = 60;

function isAuthenticatedUid(userId: string | undefined | null): userId is string {
  if (!userId || userId === 'utamago-preview' || userId === 'utamago-guest') {
    return false;
  }
  return Boolean(auth.currentUser && auth.currentUser.uid === userId);
}

function serializeMasteryScore(record: MasteryScoreRecord) {
  const total = Math.max(0, Math.min(1000, Math.floor(record.total || 0)));
  const bestScore = Math.max(
    0,
    Math.min(total > 0 ? total : 1000, Math.floor(record.bestScore || 0)),
  );
  const attempts = Math.max(
    0,
    Math.min(100000, Math.floor(record.attempts || 0)),
  );
  const lastCompletedAt =
    typeof record.lastCompletedAt === 'string' &&
    record.lastCompletedAt.trim().length > 0
      ? record.lastCompletedAt.trim().slice(0, 40)
      : '';
  return {
    bestScore,
    total,
    attempts,
    lastCompletedAt,
  };
}

function serializeScoreMap(
  map: Record<string, MasteryScoreRecord>,
): Record<string, ReturnType<typeof serializeMasteryScore>> {
  const result: Record<string, ReturnType<typeof serializeMasteryScore>> = {};
  const entries = Object.entries(map).slice(0, MAX_PRACTICE_ENTRIES);
  for (const [key, value] of entries) {
    const cleanKey = key.trim().slice(0, 64);
    if (!cleanKey) continue;
    result[cleanKey] = serializeMasteryScore(value);
  }
  return result;
}

function serializeFoundationsDoc(
  userId: string,
  progress: FoundationsProgressStore,
) {
  const clean = sanitizeFoundationsProgress(progress);
  const studiedKeys = clean.kana.studiedKeys
    .map((k) => k.trim().slice(0, 32))
    .filter(Boolean)
    .slice(0, MAX_STUDIED_KEYS);

  return {
    userId,
    version: 1,
    kana: {
      hiragana: serializeMasteryScore(clean.kana.hiragana),
      katakana: serializeMasteryScore(clean.kana.katakana),
      studiedKeys,
    },
    fondasi: {
      quizzes: {
        konjugasi: serializeMasteryScore(clean.fondasi.quizzes.konjugasi),
        partikel: serializeMasteryScore(clean.fondasi.quizzes.partikel),
        counter: serializeMasteryScore(clean.fondasi.quizzes.counter),
        keigo: serializeMasteryScore(clean.fondasi.quizzes.keigo),
      },
      dokkai: serializeScoreMap(clean.fondasi.dokkai),
      choukai: serializeScoreMap(clean.fondasi.choukai),
    },
    updatedAt: serverTimestamp(),
  };
}

export async function loadFoundationsProgressFromFirestore(
  userId: string,
): Promise<FoundationsProgressStore | null> {
  if (!isAuthenticatedUid(userId)) return null;
  const path = `users/${userId}/foundationsProgress/${FOUNDATIONS_DOC_ID}`;
  const ref = doc(db, 'users', userId, 'foundationsProgress', FOUNDATIONS_DOC_ID);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    return sanitizeFoundationsProgress({
      version: 1,
      kana: data?.kana,
      fondasi: data?.fondasi,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveFoundationsProgressToFirestore(
  userId: string,
  progress: FoundationsProgressStore,
): Promise<void> {
  if (!isAuthenticatedUid(userId)) return;
  const path = `users/${userId}/foundationsProgress/${FOUNDATIONS_DOC_ID}`;
  const ref = doc(db, 'users', userId, 'foundationsProgress', FOUNDATIONS_DOC_ID);
  const payload = serializeFoundationsDoc(userId, progress);
  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFoundationsProgressInFirestore(
  userId: string,
): Promise<void> {
  if (!isAuthenticatedUid(userId)) return;
  const path = `users/${userId}/foundationsProgress/${FOUNDATIONS_DOC_ID}`;
  const ref = doc(db, 'users', userId, 'foundationsProgress', FOUNDATIONS_DOC_ID);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
