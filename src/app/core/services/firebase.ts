import {isPlatformBrowser} from '@angular/common';
import {Injectable, PLATFORM_ID, inject, signal} from '@angular/core';
import {FirebaseApp, getApps, initializeApp} from 'firebase/app';
import {Firestore, doc, getDocFromServer, getFirestore} from 'firebase/firestore';
import firebaseConfig from '../../../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | null;
    email: string | null;
    emailVerified: boolean;
    isAnonymous: boolean;
    tenantId: string | null;
    providerInfo: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null,
      email: null,
      emailVerified: false,
      isAnonymous: true,
      tenantId: null,
      providerInfo: [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function isVitestEnv(): boolean {
  const g = globalThis as {__vitest_worker__?: unknown};
  return (
    Boolean(g.__vitest_worker__) ||
    (typeof navigator !== 'undefined' && navigator.userAgent.includes('jsdom'))
  );
}

@Injectable({providedIn: 'root'})
export class FirebaseService {
  private readonly platformId = inject(PLATFORM_ID);

  readonly app: FirebaseApp | null;
  readonly db: Firestore | null;
  readonly isConfigured = signal(false);

  constructor() {
    if (
      !isPlatformBrowser(this.platformId) ||
      isVitestEnv() ||
      !firebaseConfig?.projectId ||
      !firebaseConfig?.apiKey
    ) {
      this.app = null;
      this.db = null;
      return;
    }

    const existingApps = getApps();
    const app = existingApps.length > 0 ? existingApps[0] : initializeApp(firebaseConfig);
    const db =
      firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
        ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
        : getFirestore(app);

    this.app = app;
    this.db = db;
    this.isConfigured.set(true);

    void this.testConnection();
  }

  private async testConnection(): Promise<void> {
    if (!this.db) return;
    try {
      await getDocFromServer(doc(this.db, 'test', 'connection'));
    } catch (error) {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.error('Please check your Firebase configuration.');
      }
    }
  }
}
