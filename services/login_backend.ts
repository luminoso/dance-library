/**
 * This interface represents the user data returned by an external authentication provider.
 * It typically includes a unique ID, display name, email, and other profile information.
 */
export interface AuthProviderUser {
  uid: string;
  displayName: string | null;
  email: string | null;
}

/**
 * Defines the contract for an authentication service.
 * This allows for abstracting the specific implementation (e.g., Firebase, Auth0, or a mock)
 * from the rest of the application.
 */
export interface AuthService {
  signInWithGoogle(): Promise<AuthProviderUser | null>;
  signInWithFacebook(): Promise<AuthProviderUser | null>;
  signInWithTwitter(): Promise<AuthProviderUser | null>;
  signInWithOutlook(): Promise<AuthProviderUser | null>;
  logout(): Promise<void>;
  /**
   * Listens for changes in the user's authentication state.
   * @param callback A function to be called whenever the auth state changes.
   * @returns An unsubscribe function to stop listening for changes.
   */
  onAuthStateChanged(callback: (user: AuthProviderUser | null) => void): () => void;
}

/**
 * A concrete implementation of the AuthService.
 * This class is a placeholder where you would integrate a real authentication provider SDK, such as Firebase Authentication.
 * For now, it simulates the sign-in flows.
 */
class LoginBackendService implements AuthService {
  constructor() {
    // In a real application, you would initialize your auth provider SDK here.
    // Example for Firebase:
    // import firebase from 'firebase/app';
    // import 'firebase/auth';
    // if (!firebase.apps.length) {
    //   firebase.initializeApp({ /* your firebase config */ });
    // }
    console.log("LoginBackendService initialized. Ready for a real auth provider SDK.");
  }

  /**
   * A private helper to simulate an OAuth sign-in flow.
   * In a real implementation, this would contain provider-specific SDK calls.
   * @param providerName The name of the provider (e.g., 'Google', 'Facebook').
   * @returns A promise that resolves to a mock authenticated user.
   */
  private async _simulateSignIn(providerName: string): Promise<AuthProviderUser> {
    console.log(`Simulating sign-in with ${providerName}...`);
    
    // Simulating a successful login with mock data after a short delay.
    // This is set up to return the specific test users from the mock backend
    // to preserve the existing login functionality for demonstration.
    await new Promise(resolve => setTimeout(resolve, 500));
    
    let mockUser: AuthProviderUser;
    switch(providerName) {
        case 'Google':
            mockUser = { uid: 'mock-uid-g', displayName: 'Admin User', email: 'admin@example.com' };
            break;
        case 'Facebook':
            mockUser = { uid: 'mock-uid-f', displayName: 'New User', email: 'new.user@example.com' };
            break;
        case 'Twitter (X)':
            mockUser = { uid: 'mock-uid-t', displayName: 'Another User', email: 'another.user@x.com' };
            break;
        case 'Outlook':
            mockUser = { uid: 'mock-uid-o', displayName: 'Pending User', email: 'pending@example.com' };
            break;
        default:
            mockUser = {
                uid: `mock-uid-${Date.now()}`,
                displayName: `${providerName} User`,
                email: `${providerName.toLowerCase().replace(/\s/g, '')}.user@example.com`,
            };
    }
    
    console.log(`Simulated sign-in successful for:`, mockUser);
    return mockUser;
  }

  async signInWithGoogle(): Promise<AuthProviderUser | null> {
    try {
      return await this._simulateSignIn('Google');
    } catch (error) {
      console.error("Error during Google sign-in:", error);
      return null;
    }
  }

  async signInWithFacebook(): Promise<AuthProviderUser | null> {
    try {
      return await this._simulateSignIn('Facebook');
    } catch (error) {
      console.error("Error during Facebook sign-in:", error);
      return null;
    }
  }
  
  async signInWithTwitter(): Promise<AuthProviderUser | null> {
    try {
      return await this._simulateSignIn('Twitter (X)');
    } catch (error) {
      console.error("Error during Twitter sign-in:", error);
      return null;
    }
  }

  async signInWithOutlook(): Promise<AuthProviderUser | null> {
    try {
      return await this._simulateSignIn('Outlook');
    } catch (error) {
      console.error("Error during Outlook sign-in:", error);
      return null;
    }
  }

  async logout(): Promise<void> {
    // REAL IMPLEMENTATION EXAMPLE (Firebase Auth):
    // await firebase.auth().signOut();
    console.log("User signed out from auth provider.");
  }

  onAuthStateChanged(callback: (user: AuthProviderUser | null) => void): () => void {
    // This method is crucial for keeping the app's state in sync with the auth provider.
    // REAL IMPLEMENTATION EXAMPLE (Firebase Auth):
    // return firebase.auth().onAuthStateChanged(callback);

    console.log("Mock onAuthStateChanged listener set up. Does not produce events.");
    // Return a dummy unsubscribe function.
    return () => console.log("Unsubscribed from mock onAuthStateChanged listener.");
  }
}

// Export a singleton instance of the service for use across the application.
export const loginBackendService = new LoginBackendService();
