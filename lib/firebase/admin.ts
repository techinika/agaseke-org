const FIREBASE_ADMIN_CLIENT_EMAIL = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
const FIREBASE_ADMIN_PRIVATE_KEY = process.env.FIREBASE_ADMIN_PRIVATE_KEY;
const FIREBASE_PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

interface FirebaseAdminConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

export function getAdminConfig(): FirebaseAdminConfig {
  if (!FIREBASE_ADMIN_CLIENT_EMAIL || !FIREBASE_ADMIN_PRIVATE_KEY || !FIREBASE_PROJECT_ID) {
    throw new Error(
      'Firebase Admin SDK credentials not configured. Set FIREBASE_ADMIN_CLIENT_EMAIL, ' +
        'FIREBASE_ADMIN_PRIVATE_KEY, and NEXT_PUBLIC_FIREBASE_PROJECT_ID in .env.local'
    );
  }
  return {
    projectId: FIREBASE_PROJECT_ID,
    clientEmail: FIREBASE_ADMIN_CLIENT_EMAIL,
    privateKey: FIREBASE_ADMIN_PRIVATE_KEY.replace(/\\n/g, '\n'),
  };
}
