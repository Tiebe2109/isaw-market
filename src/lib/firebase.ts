import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export class FirebaseAuthActionError extends Error {
  readonly code: string;
  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}

export async function signInWithGooglePopup(): Promise<{
  idToken: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}> {
  try {
    const result = await signInWithPopup(firebaseAuth, googleProvider);
    const idToken = await result.user.getIdToken();
    return {
      idToken,
      email: result.user.email,
      displayName: result.user.displayName,
      photoURL: result.user.photoURL,
    };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new FirebaseAuthActionError('Google sign-in popup was closed before completing.', code);
    }
    if (code === 'auth/popup-blocked') {
      throw new FirebaseAuthActionError(
        'Browser blocked the Google sign-in popup. Please allow popups for this site.',
        code
      );
    }
    if (code === 'auth/unauthorized-domain') {
      throw new FirebaseAuthActionError(
        'This domain is not yet authorized in Firebase Authentication (Authorized domains).',
        code
      );
    }
    throw new FirebaseAuthActionError((err as Error)?.message || 'Google sign-in failed.', code);
  }
}

export async function registerWithFirebaseEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<{
  idToken: string;
  email: string | null;
  displayName: string | null;
}> {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const cred = await createUserWithEmailAndPassword(firebaseAuth, cleanEmail, password);
    const cleanName = displayName?.trim();
    if (cleanName) {
      await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
    }
    const idToken = await cred.user.getIdToken(true);
    return {
      idToken,
      email: cred.user.email,
      displayName: cleanName || cred.user.displayName,
    };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/email-already-in-use') {
      throw new FirebaseAuthActionError(
        'An account with this email already exists in Firebase. Please sign in instead.',
        code
      );
    }
    if (code === 'auth/weak-password') {
      throw new FirebaseAuthActionError('Password must be at least 6 characters.', code);
    }
    if (code === 'auth/invalid-email') {
      throw new FirebaseAuthActionError('Please enter a valid email address.', code);
    }
    if (code === 'auth/operation-not-allowed') {
      throw new FirebaseAuthActionError(
        'Email/Password sign-up is not enabled yet in Firebase Console (Authentication -> Sign-in method).',
        code
      );
    }
    throw new FirebaseAuthActionError((err as Error)?.message || 'Firebase account creation failed.', code);
  }
}

export async function signInWithFirebaseEmail(
  email: string,
  password: string
): Promise<{
  idToken: string;
  email: string | null;
  displayName: string | null;
}> {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const cred = await signInWithEmailAndPassword(firebaseAuth, cleanEmail, password);
    const idToken = await cred.user.getIdToken();
    return {
      idToken,
      email: cred.user.email,
      displayName: cred.user.displayName,
    };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/user-not-found' ||
      code === 'auth/wrong-password'
    ) {
      throw new FirebaseAuthActionError('Invalid email or password.', code);
    }
    if (code === 'auth/too-many-requests') {
      throw new FirebaseAuthActionError(
        'Too many failed attempts. Wait a few minutes or reset your password.',
        code
      );
    }
    if (code === 'auth/operation-not-allowed') {
      throw new FirebaseAuthActionError(
        'Email/Password sign-in is not enabled yet in Firebase Console (Authentication -> Sign-in method).',
        code
      );
    }
    throw new FirebaseAuthActionError((err as Error)?.message || 'Firebase sign-in failed.', code);
  }
}

export async function sendFirebasePasswordReset(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(firebaseAuth, email.trim().toLowerCase());
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/invalid-email') {
      throw new FirebaseAuthActionError('Enter a valid email address to reset your password.', code);
    }
    if (code === 'auth/user-not-found') {
      throw new FirebaseAuthActionError('No Firebase account found for that email address.', code);
    }
    throw new FirebaseAuthActionError((err as Error)?.message || 'Could not send reset email.', code);
  }
}

export async function signOutFirebase(): Promise<void> {
  if (firebaseAuth.currentUser) {
    await signOut(firebaseAuth).catch(() => {});
  }
}
