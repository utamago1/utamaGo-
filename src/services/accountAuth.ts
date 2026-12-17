import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type DocumentReference,
} from 'firebase/firestore';
import type { JlptLevel } from '../data/utamagoContent';
import {
  normalizeEmail,
  normalizeUsername,
  sanitizeDisplayName,
  validateEmail,
  validatePassword,
  validateUsername,
} from '../utils/accountValidation';
import type { LearnerGender } from '../utils/levelProgression';
import {
  auth,
  db,
  handleFirestoreError,
  isFirestoreOfflineError,
  OperationType,
  testFirestoreConnection,
} from './firebaseClient';

export interface UserProgressSummary {
  xp: number;
  learnerLevel: number;
  streakDays: number;
  ankiReviewedTotal: number;
  ankiMasteredTotal: number;
  tryOutCompletedCount: number;
  challengeClearedCount: number;
  lastActiveDate: string;
}

export interface AuthenticatedUserProfile {
  uid: string;
  username: string;
  email: string;
  name: string;
  gender: LearnerGender;
  selfAssessedLevel: JlptLevel;
  targetLevel: JlptLevel;
  dailyMinutes: number;
  onboardingCompleted: boolean;
  progressSummary?: UserProgressSummary;
}

const VALID_JLPT_LEVELS: readonly JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

let isRegistering = false;

function normalizeJlpt(raw: unknown): JlptLevel {
  return typeof raw === 'string' && VALID_JLPT_LEVELS.includes(raw as JlptLevel)
    ? (raw as JlptLevel)
    : 'N5';
}

function normalizeGender(raw: unknown): LearnerGender {
  return raw === 'cewek' ? 'cewek' : 'cowok';
}

function mapSnapshotToProfile(
  user: User,
  data: Record<string, unknown>,
): AuthenticatedUserProfile {
  const email = normalizeEmail(
    typeof data.email === 'string' ? data.email : user.email ?? '',
  );
  const fallbackUsername = email.split('@')[0]?.replace(/[^a-z0-9_.]/g, '_') || 'pelajar';
  const username =
    typeof data.username === 'string' && data.username.trim().length >= 3
      ? normalizeUsername(data.username)
      : fallbackUsername.slice(0, 24);

  return {
    uid: user.uid,
    username,
    email,
    name: sanitizeDisplayName(typeof data.name === 'string' ? data.name : ''),
    gender: normalizeGender(data.gender),
    selfAssessedLevel: normalizeJlpt(data.selfAssessedLevel),
    targetLevel: normalizeJlpt(data.targetLevel),
    dailyMinutes:
      typeof data.dailyMinutes === 'number' &&
      data.dailyMinutes >= 5 &&
      data.dailyMinutes <= 240
        ? Math.round(data.dailyMinutes)
        : 20,
    onboardingCompleted: Boolean(data.onboardingCompleted),
  };
}

export function formatAccountAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  if (code === 'auth/operation-not-allowed') {
    return 'Metode masuk Username/Email & Password belum diaktifkan di Firebase Console (Authentication → Sign-in method → aktifkan Email/Password).';
  }
  if (
    code === 'auth/user-not-found' ||
    code === 'auth/wrong-password' ||
    code === 'auth/invalid-credential'
  ) {
    return 'Username, email, atau password salah. Periksa kembali atau klik Lupa password.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Email ini sudah terdaftar. Silakan masuk atau gunakan menu Lupa password.';
  }
  if (code === 'auth/weak-password') {
    return 'Password terlalu lemah. Gunakan minimal 6 karakter.';
  }
  if (code === 'auth/invalid-email') {
    return 'Format email tidak valid.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'Demi keamanan, silakan masukkan password saat ini atau masuk ulang terlebih dahulu sebelum menghapus akun.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Verifikasi dibatalkan sebelum selesai. Silakan coba lagi.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Jendela verifikasi diblokir browser. Izinkan pop-up lalu coba lagi.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi internet bermasalah. Periksa jaringanmu lalu coba lagi.';
  }
  if (isFirestoreOfflineError(error)) {
    return 'Koneksi ke server akun sedang tidak stabil. Periksa jaringanmu lalu coba lagi sebentar.';
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    if (error.message.includes('"operationType"')) {
      return 'Terjadi kendala izin penyimpanan data akun. Silakan coba lagi atau hubungi pengajar.';
    }
    return error.message;
  }
  return 'Terjadi kendala saat memproses akun. Silakan coba lagi.';
}

const PROFILE_CACHE_PREFIX = 'utamago_profile_cache_v1_';

function saveCachedUserProfile(profile: AuthenticatedUserProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${PROFILE_CACHE_PREFIX}${profile.uid}`,
      JSON.stringify(profile),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function readCachedUserProfile(uid: string): AuthenticatedUserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${PROFILE_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthenticatedUserProfile>;
    if (!parsed || parsed.uid !== uid || typeof parsed.username !== 'string') {
      return null;
    }
    return parsed as AuthenticatedUserProfile;
  } catch {
    return null;
  }
}

function buildOfflineFallbackProfile(
  user: User,
  fallbackUsername?: string,
): AuthenticatedUserProfile {
  const cached = readCachedUserProfile(user.uid);
  if (cached) {
    return cached;
  }
  const canonicalEmail = normalizeEmail(user.email ?? '');
  const rawCandidate = (
    fallbackUsername ||
    canonicalEmail.split('@')[0] ||
    'pelajar'
  )
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '_');
  const paddedUsername =
    rawCandidate.length >= 3
      ? rawCandidate.slice(0, 24)
      : `${rawCandidate}_user`.slice(0, 24);
  return {
    uid: user.uid,
    username: paddedUsername,
    email: canonicalEmail,
    name: sanitizeDisplayName(user.displayName ?? ''),
    gender: 'cowok',
    selfAssessedLevel: 'N5',
    targetLevel: 'N5',
    dailyMinutes: 20,
    onboardingCompleted: true,
  };
}

async function fetchOrCreateUserProfile(
  user: User,
  fallbackUsername?: string,
): Promise<AuthenticatedUserProfile> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      try {
        snap = await getDoc(userRef);
      } catch (retryError) {
        if (isFirestoreOfflineError(retryError)) {
          return buildOfflineFallbackProfile(user, fallbackUsername);
        }
        handleFirestoreError(retryError, OperationType.GET, userPath);
      }
    } else {
      handleFirestoreError(error, OperationType.GET, userPath);
    }
  }

  if (snap.exists()) {
    const profile = mapSnapshotToProfile(user, snap.data());
    saveCachedUserProfile(profile);
    return profile;
  }

  const canonicalEmail = normalizeEmail(user.email ?? '');
  const rawCandidate = (
    fallbackUsername ||
    canonicalEmail.split('@')[0] ||
    'pelajar'
  )
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '_');
  const paddedUsername =
    rawCandidate.length >= 3
      ? rawCandidate.slice(0, 24)
      : `${rawCandidate}_user`.slice(0, 24);

  const initialPayload = {
    uid: user.uid,
    username: paddedUsername,
    email: canonicalEmail,
    name: sanitizeDisplayName(user.displayName ?? ''),
    gender: 'cowok' as LearnerGender,
    selfAssessedLevel: 'N5' as JlptLevel,
    targetLevel: 'N5' as JlptLevel,
    dailyMinutes: 20,
    onboardingCompleted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(userRef, initialPayload);
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return buildOfflineFallbackProfile(user, fallbackUsername);
    }
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  const createdProfile: AuthenticatedUserProfile = {
    uid: user.uid,
    username: paddedUsername,
    email: canonicalEmail,
    name: initialPayload.name,
    gender: 'cowok',
    selfAssessedLevel: 'N5',
    targetLevel: 'N5',
    dailyMinutes: 20,
    onboardingCompleted: false,
  };
  saveCachedUserProfile(createdProfile);
  return createdProfile;
}

export function initAccountAuth(
  onAuthenticated: (profile: AuthenticatedUserProfile) => void,
  onSignedOut: () => void,
): () => void {
  void testFirestoreConnection();

  return onAuthStateChanged(auth, (user: User | null) => {
    if (!user) {
      onSignedOut();
      return;
    }
    if (isRegistering) {
      return;
    }
    void fetchOrCreateUserProfile(user)
      .then((profile) => {
        onAuthenticated(profile);
      })
      .catch(() => {
        onSignedOut();
      });
  });
}

export async function loginWithUsernameOrEmail(
  identifier: string,
  password: string,
): Promise<AuthenticatedUserProfile> {
  const trimmed = identifier.trim();
  if (!trimmed) {
    throw new Error('Masukkan username atau email terlebih dahulu.');
  }

  const passwordCheck = validatePassword(password);
  if (!passwordCheck.valid) {
    throw new Error(passwordCheck.error);
  }

  if (!trimmed.includes('@')) {
    throw new Error(
      'Demi privasi akun, silakan masuk menggunakan alamat email yang terdaftar atau tombol Masuk dengan Google.',
    );
  }

  const emailCheck = validateEmail(trimmed);
  if (!emailCheck.valid) {
    throw new Error(emailCheck.error);
  }
  const resolvedEmail = emailCheck.normalized;

  const credential = await signInWithEmailAndPassword(
    auth,
    resolvedEmail,
    password,
  );
  return fetchOrCreateUserProfile(credential.user);
}

export async function registerWithUsernameEmailPassword(input: {
  username: string;
  email: string;
  password: string;
}): Promise<AuthenticatedUserProfile> {
  const usernameCheck = validateUsername(input.username);
  if (!usernameCheck.valid) {
    throw new Error(usernameCheck.error);
  }
  const emailCheck = validateEmail(input.email);
  if (!emailCheck.valid) {
    throw new Error(emailCheck.error);
  }
  const passwordCheck = validatePassword(input.password);
  if (!passwordCheck.valid) {
    throw new Error(passwordCheck.error);
  }

  const usernameLower = usernameCheck.normalized;
  const emailLower = emailCheck.normalized;

  isRegistering = true;
  let createdUser: User | null = null;

  try {
    const credential = await createUserWithEmailAndPassword(
      auth,
      emailLower,
      input.password,
    );
    createdUser = credential.user;
    const canonicalEmail = normalizeEmail(createdUser.email ?? emailLower);

    // Check username availability while authenticated (no unauthenticated reads or PII exposure)
    let usernameTaken = false;
    try {
      const existingUsername = await getDoc(doc(db, 'usernames', usernameLower));
      if (existingUsername.exists()) {
        usernameTaken = true;
      }
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'permission-denied') {
        usernameTaken = true;
      } else {
        await createdUser.delete().catch(() => {});
        handleFirestoreError(
          error,
          OperationType.GET,
          `usernames/${usernameLower}`,
        );
      }
    }

    if (usernameTaken) {
      await createdUser.delete().catch(() => {});
      throw new Error('Username sudah dipakai. Silakan pilih username lain.');
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'usernames', usernameLower), {
      uid: createdUser.uid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', createdUser.uid), {
      uid: createdUser.uid,
      username: usernameLower,
      email: canonicalEmail,
      name: '',
      gender: 'cowok' as LearnerGender,
      selfAssessedLevel: 'N5' as JlptLevel,
      targetLevel: 'N5' as JlptLevel,
      dailyMinutes: 20,
      onboardingCompleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      await createdUser.delete().catch(() => {});
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `users/${createdUser.uid}`,
      );
    }

    return {
      uid: createdUser.uid,
      username: usernameLower,
      email: canonicalEmail,
      name: '',
      gender: 'cowok',
      selfAssessedLevel: 'N5',
      targetLevel: 'N5',
      dailyMinutes: 20,
      onboardingCompleted: false,
    };
  } finally {
    isRegistering = false;
  }
}

export async function requestPasswordResetByEmail(email: string): Promise<string> {
  const emailCheck = validateEmail(email);
  if (!emailCheck.valid) {
    throw new Error(emailCheck.error);
  }
  await sendPasswordResetEmail(auth, emailCheck.normalized);
  return emailCheck.normalized;
}

function clampNonNegativeInt(val: unknown, min: number, max: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function sanitizeProgressSummary(
  input: UserProgressSummary,
): UserProgressSummary {
  const rawDate =
    typeof input.lastActiveDate === 'string' ? input.lastActiveDate.trim() : '';
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '';
  return {
    xp: clampNonNegativeInt(input.xp, 0, 10_000_000),
    learnerLevel: clampNonNegativeInt(input.learnerLevel, 1, 999),
    streakDays: clampNonNegativeInt(input.streakDays, 0, 10_000),
    ankiReviewedTotal: clampNonNegativeInt(input.ankiReviewedTotal, 0, 1_000_000),
    ankiMasteredTotal: clampNonNegativeInt(input.ankiMasteredTotal, 0, 100_000),
    tryOutCompletedCount: clampNonNegativeInt(input.tryOutCompletedCount, 0, 500),
    challengeClearedCount: clampNonNegativeInt(input.challengeClearedCount, 0, 500),
    lastActiveDate: validDate,
  };
}

export async function syncUserProfileToFirestore(
  uid: string,
  patch: Partial<
    Pick<
      AuthenticatedUserProfile,
      | 'name'
      | 'gender'
      | 'selfAssessedLevel'
      | 'targetLevel'
      | 'dailyMinutes'
      | 'onboardingCompleted'
      | 'progressSummary'
    >
  >,
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    return;
  }
  const userPath = `users/${uid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (typeof patch.name === 'string') {
    payload.name = sanitizeDisplayName(patch.name);
  }
  if (patch.gender === 'cowok' || patch.gender === 'cewek') {
    payload.gender = patch.gender;
  }
  if (
    patch.selfAssessedLevel &&
    VALID_JLPT_LEVELS.includes(patch.selfAssessedLevel)
  ) {
    payload.selfAssessedLevel = patch.selfAssessedLevel;
  }
  if (patch.targetLevel && VALID_JLPT_LEVELS.includes(patch.targetLevel)) {
    payload.targetLevel = patch.targetLevel;
  }
  if (typeof patch.dailyMinutes === 'number') {
    payload.dailyMinutes = Math.max(5, Math.min(240, Math.round(patch.dailyMinutes)));
  }
  if (typeof patch.onboardingCompleted === 'boolean') {
    payload.onboardingCompleted = patch.onboardingCompleted;
  }
  if (patch.progressSummary) {
    payload.progressSummary = sanitizeProgressSummary(patch.progressSummary);
  }

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function logoutAccount(): Promise<void> {
  await auth.signOut();
}

export type AuthProviderKind = 'password' | 'google' | 'other' | 'none';

export function getCurrentAuthProviderKind(): AuthProviderKind {
  const user = auth.currentUser;
  if (!user) return 'none';
  const ids = user.providerData.map((p) => p.providerId);
  if (ids.includes('password')) return 'password';
  if (ids.includes('google.com')) return 'google';
  return 'other';
}

const FIRESTORE_DELETE_BATCH_LIMIT = 400;

async function deleteDocRefsInBatches(
  refs: DocumentReference<unknown, DocumentData>[],
  errorPath: string,
): Promise<void> {
  for (let i = 0; i < refs.length; i += FIRESTORE_DELETE_BATCH_LIMIT) {
    const chunk = refs.slice(i, i + FIRESTORE_DELETE_BATCH_LIMIT);
    const batch = writeBatch(db);
    for (const ref of chunk) {
      batch.delete(ref);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, errorPath);
    }
  }
}

export async function deleteCurrentAccountPermanently(params: {
  username?: string;
  password?: string;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Sesi akun tidak ditemukan. Silakan masuk ulang terlebih dahulu.');
  }

  const uid = currentUser.uid;
  const providerKind = getCurrentAuthProviderKind();

  // 1. Re-authenticate BEFORE deleting any Firestore data so a wrong password
  //    never wipes data and deleteUser() has a fresh auth token.
  if (providerKind === 'password') {
    const email = normalizeEmail(currentUser.email ?? '');
    const password = params.password ?? '';
    if (!email) {
      throw new Error('Email akun tidak ditemukan untuk verifikasi penghapusan.');
    }
    if (!password) {
      throw new Error('Masukkan password saat ini untuk konfirmasi hapus akun.');
    }
    const credential = EmailAuthProvider.credential(email, password);
    await reauthenticateWithCredential(currentUser, credential);
  } else if (providerKind === 'google') {
    await reauthenticateWithPopup(currentUser, new GoogleAuthProvider());
  }

  // 2. Determine username from Firestore profile (fallback to passed username)
  const userRef = doc(db, 'users', uid);
  let resolvedUsername = params.username ? normalizeUsername(params.username) : '';
  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const dataUsername = userSnap.data()?.username;
      if (typeof dataUsername === 'string' && dataUsername.trim().length >= 3) {
        resolvedUsername = normalizeUsername(dataUsername);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  // 3. Delete all owned subcollection docs & user-submitted feedback docs
  const ownedQueries: Array<{ path: string; q: ReturnType<typeof query> }> = [
    {
      path: `users/${uid}/ankiCards`,
      q: query(collection(db, 'users', uid, 'ankiCards'), where('userId', '==', uid)),
    },
    {
      path: `users/${uid}/ankiDecks`,
      q: query(collection(db, 'users', uid, 'ankiDecks'), where('userId', '==', uid)),
    },
    {
      path: 'betaFeedback',
      q: query(collection(db, 'betaFeedback'), where('userId', '==', uid)),
    },
  ];

  for (const item of ownedQueries) {
    let snap;
    try {
      snap = await getDocs(item.q);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, item.path);
    }
    if (snap && !snap.empty) {
      const refs = snap.docs.map((d) => d.ref);
      await deleteDocRefsInBatches(refs, item.path);
    }
  }

  // 3b. Delete foundationsProgress/main document if present
  try {
    const foundationsRef = doc(db, 'users', uid, 'foundationsProgress', 'main');
    const foundationsSnap = await getDoc(foundationsRef);
    if (foundationsSnap.exists()) {
      await deleteDoc(foundationsRef);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `users/${uid}/foundationsProgress/main`,
    );
  }

  // 4. Delete username reservation document if it belongs to this user
  if (resolvedUsername) {
    const usernameRef = doc(db, 'usernames', resolvedUsername);
    try {
      const usernameSnap = await getDoc(usernameRef);
      if (usernameSnap.exists() && usernameSnap.data()?.uid === uid) {
        await deleteDoc(usernameRef);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `usernames/${resolvedUsername}`);
    }
  }

  // 5. Delete main user profile document
  try {
    await deleteDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }

  // 6. Permanently delete Firebase Auth user record
  await deleteUser(currentUser);
}

