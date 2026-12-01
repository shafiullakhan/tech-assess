import { DBSchema, IDBPDatabase, openDB } from 'idb';
import { EditorPreferences, SnippetDefinition } from '../../core/types/common';

interface PreferencesDB extends DBSchema {
  settings: {
    key: string;
    value: unknown;
  };
  customSnippets: {
    key: string;
    value: SnippetDefinition;
  };
}

const DB_NAME = 'codebench-prefs-db';
const DB_VERSION = 1;
const PREFERENCES_KEY = 'editor-preferences';

export const DEFAULT_PREFERENCES: EditorPreferences = {
  theme: 'dark',
  fontSize: 14,
  tabSize: 2,
  wordWrap: 'on',
  minimap: false,
  autoFormatOnSave: true,
  autoImportOnSnippet: true,
  eslintEnabled: true,
};

let dbPromise: Promise<IDBPDatabase<PreferencesDB>> | null = null;

function getPrefsDB(): Promise<IDBPDatabase<PreferencesDB>> {
  if (!dbPromise) {
    dbPromise = openDB<PreferencesDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings');
        }
        if (!db.objectStoreNames.contains('customSnippets')) {
          db.createObjectStore('customSnippets', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function loadEditorPreferences(): Promise<EditorPreferences> {
  try {
    const db = await getPrefsDB();
    const stored = (await db.get('settings', PREFERENCES_KEY)) as EditorPreferences | undefined;
    if (stored) return { ...DEFAULT_PREFERENCES, ...stored };
  } catch {
    // Fallback
  }

  try {
    const raw = localStorage.getItem(PREFERENCES_KEY);
    return raw ? { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) } : DEFAULT_PREFERENCES;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export async function saveEditorPreferences(prefs: EditorPreferences): Promise<void> {
  try {
    const db = await getPrefsDB();
    await db.put('settings', prefs, PREFERENCES_KEY);
  } catch {
    try {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore quota errors
    }
  }
}

export async function loadCustomSnippets(): Promise<SnippetDefinition[]> {
  try {
    const db = await getPrefsDB();
    return await db.getAll('customSnippets');
  } catch {
    try {
      const raw = localStorage.getItem('codebench-custom-snippets');
      return raw ? (JSON.parse(raw) as SnippetDefinition[]) : [];
    } catch {
      return [];
    }
  }
}
