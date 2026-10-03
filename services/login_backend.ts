import {
  signInWithPopup,
  GoogleAuthProvider,
  FacebookAuthProvider,

  OAuthProvider,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser
} from 'firebase/auth';
import { auth } from './firebaseConfig';

/**
 * This interface represents the user data returned by an external authentication provider.
 * It typically includes a unique ID, display name, email, and other profile information.
 */
export interface AuthProviderUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  getIdToken: () => Promise<string>;
}

/**
 * Defines the contract for an authentication service.
 */
export interface AuthService {
  signInWithGoogle(): Promise<AuthProviderUser | null>;
  signInWithFacebook(): Promise<AuthProviderUser | null>;

  signInWithOutlook(): Promise<AuthProviderUser | null>;
  logout(): Promise<void>;
  onAuthStateChanged(callback: (user: AuthProviderUser | null) => void): () => void;
  getCurrentUser(): AuthProviderUser | null;
}

class LoginBackendService implements AuthService {
  constructor() {
    console.log("LoginBackendService initialized with real Firebase Auth.");
  }

  private async _signInWithProvider(provider: any): Promise<AuthProviderUser | null> {
    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      return this._mapFirebaseUser(user);
    } catch (error) {
      console.error("Error during sign-in:", error);
      return null;
    }
  }

  private _mapFirebaseUser(user: FirebaseUser): AuthProviderUser {
    return {
      uid: user.uid,
      displayName: user.displayName,
      email: user.email,
      photoURL: user.photoURL,
      getIdToken: () => user.getIdToken()
    };
  }

  async signInWithGoogle(): Promise<AuthProviderUser | null> {
    const provider = new GoogleAuthProvider();
    // Without the chooser a signed-in browser reuses its account, and "Use another account" could not switch.
    provider.setCustomParameters({ prompt: 'select_account' });
    return this._signInWithProvider(provider);
  }

  async signInWithFacebook(): Promise<AuthProviderUser | null> {
    const provider = new FacebookAuthProvider();
    // Facebook has no account chooser parameter like prompt=select_account, so it keeps the browser's account.
    return this._signInWithProvider(provider);
  }



  async signInWithOutlook(): Promise<AuthProviderUser | null> {
    const provider = new OAuthProvider('microsoft.com');
    provider.setCustomParameters({ prompt: 'select_account' });
    return this._signInWithProvider(provider);
  }

  async logout(): Promise<void> {
    await signOut(auth);
    console.log("User signed out from Firebase.");
  }

  onAuthStateChanged(callback: (user: AuthProviderUser | null) => void): () => void {
    return onAuthStateChanged(auth, (user) => {
      if (user) {
        callback(this._mapFirebaseUser(user));
      } else {
        callback(null);
      }
    });
  }

  getCurrentUser(): AuthProviderUser | null {
    const user = auth.currentUser;
    return user ? this._mapFirebaseUser(user) : null;
  }
}

export const loginBackendService = new LoginBackendService();
