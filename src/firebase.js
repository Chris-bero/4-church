import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  enableIndexedDbPersistence,
  doc,
  getDocFromServer,
} from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: "AIzaSyDVUp3M1FKvhgRx8ndT6gmuZNEI64QnFMc",
  authDomain: "grade4-service.firebaseapp.com",
  projectId: "grade4-service",
  storageBucket: "grade4-service.firebasestorage.app",
  messagingSenderId: "174082799803",
  appId: "1:174082799803:web:d0a233af96e37bf938d19e",
  measurementId: "G-53E06W6WX0",
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    !firebaseConfig.apiKey.startsWith('YOUR_')
);

export const firebaseProjectId = firebaseConfig.projectId;

export const app =
  getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export let isOfflinePersistenceActive = false;

const persistenceReady = (async () => {
  try {
    await enableIndexedDbPersistence(db);
    isOfflinePersistenceActive = true;
  } catch (err) {
    const code = err?.code;
    if (code === 'failed-precondition') {
      console.warn(
        'Firestore offline persistence unavailable: multiple tabs are open.'
      );
    } else if (code === 'unimplemented') {
      console.warn(
        'Firestore offline persistence is not supported by this browser.'
      );
    } else {
      console.warn('Firestore offline persistence warning:', err);
    }
    isOfflinePersistenceActive = false;
  }
})();

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

/**
 * @param {unknown} error
 * @param {string} operationType
 * @param {string | null} path
 * @returns {never}
 */
export function handleFirestoreError(error, operationType, path) {
  const currentUser = auth?.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await persistenceReady;
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
