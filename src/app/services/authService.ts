import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { auth, firebaseEnabled } from '../config/firebase';
import { SessionUser } from '../types';

const DEMO_KEY = 'irrigacao_demo_user';
const demoUser: SessionUser = { uid: 'demo-user', email: 'produtor@demo.local' };

export const authService = {
  isDemo: !firebaseEnabled,

  subscribe(callback: (user: SessionUser | null) => void) {
    if (auth) return onAuthStateChanged(auth, user => callback(user ? { uid: user.uid, email: user.email ?? '' } : null));
    callback(localStorage.getItem(DEMO_KEY) ? demoUser : null);
    return () => undefined;
  },

  async login(email: string, password: string) {
    if (auth) {
      const result = await signInWithEmailAndPassword(auth, email, password);
      return { uid: result.user.uid, email: result.user.email ?? email };
    }
    if (!email || !password) throw new Error('Informe e-mail e senha.');
    localStorage.setItem(DEMO_KEY, email);
    return { ...demoUser, email };
  },

  async register(email: string, password: string) {
    if (auth) {
      const result = await createUserWithEmailAndPassword(auth, email, password);
      return { uid: result.user.uid, email: result.user.email ?? email };
    }
    return this.login(email, password);
  },

  async resetPassword(email: string) {
    if (auth) return sendPasswordResetEmail(auth, email);
  },

  async logout() {
    if (auth) return signOut(auth);
    localStorage.removeItem(DEMO_KEY);
  },

  async token() {
    return auth?.currentUser ? auth.currentUser.getIdToken() : null;
  },
};
