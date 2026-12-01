import { DBSchema, IDBPDatabase, openDB } from 'idb';
import { AssessmentSession, AssessmentSessionRepository } from '../domain/entities';

interface AssessmentDB extends DBSchema {
  sessions: {
    key: string;
    value: AssessmentSession;
  };
  submissions: {
    key: string;
    value: AssessmentSession;
  };
}

const DB_NAME = 'codebench-assessment-db';
const DB_VERSION = 1;
const ACTIVE_SESSION_KEY = 'active-assessment-session';
const LAST_SUBMISSION_KEY = 'last-assessment-submission';

let dbPromise: Promise<IDBPDatabase<AssessmentDB>> | null = null;

function getAssessmentDB(): Promise<IDBPDatabase<AssessmentDB>> {
  if (!dbPromise) {
    dbPromise = openDB<AssessmentDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('sessions')) {
          db.createObjectStore('sessions');
        }
        if (!db.objectStoreNames.contains('submissions')) {
          db.createObjectStore('submissions');
        }
      },
    });
  }
  return dbPromise;
}

/**
 * IndexedDB-backed AssessmentSessionRepository with localStorage fallback.
 */
export class IndexedDbAssessmentRepository implements AssessmentSessionRepository {
  async loadActiveSession(): Promise<AssessmentSession | null> {
    try {
      const db = await getAssessmentDB();
      const found = await db.get('sessions', ACTIVE_SESSION_KEY);
      if (found) return found;
    } catch {
      // Fallback to localStorage below
    }

    try {
      const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
      return raw ? (JSON.parse(raw) as AssessmentSession) : null;
    } catch {
      return null;
    }
  }

  async saveSession(session: AssessmentSession): Promise<void> {
    try {
      const db = await getAssessmentDB();
      await db.put('sessions', session, ACTIVE_SESSION_KEY);
    } catch {
      try {
        localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
      } catch {
        // Ignore quota restrictions
      }
    }
  }

  async clearActiveSession(): Promise<void> {
    try {
      const db = await getAssessmentDB();
      await db.delete('sessions', ACTIVE_SESSION_KEY);
    } catch {
      // Ignore
    }
    try {
      localStorage.removeItem(ACTIVE_SESSION_KEY);
    } catch {
      // Ignore
    }
  }

  async saveSubmittedConfirmation(session: AssessmentSession): Promise<void> {
    try {
      const db = await getAssessmentDB();
      await db.put('submissions', session, LAST_SUBMISSION_KEY);
    } catch {
      try {
        localStorage.setItem(LAST_SUBMISSION_KEY, JSON.stringify(session));
      } catch {
        // Ignore
      }
    }
  }
}
