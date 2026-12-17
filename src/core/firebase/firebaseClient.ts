import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../../firebase-applet-config.json';
import type {
  CalendarEvent,
  GameEntry,
  NoteItem,
  OryviaWorkspaceState,
  ProjectItem,
  SyncConflict,
  TaskItem,
  UserPreferences,
} from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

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
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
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
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

function toIso(ts: unknown): string {
  if (ts instanceof Timestamp) return ts.toDate().toISOString();
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
}

function safeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

export async function syncWorkspaceWithCloud(
  user: User,
  localState: OryviaWorkspaceState,
): Promise<{
  merged: Partial<OryviaWorkspaceState>;
  conflicts: SyncConflict[];
  syncedAt: string;
}> {
  const uid = user.uid;
  const conflicts: SyncConflict[] = [];

  // 1. Ensure private user profile document exists
  const profilePath = `users/${uid}`;
  try {
    const profileRef = doc(db, 'users', uid);
    const profileSnap = await getDoc(profileRef);
    const profilePayload = {
      uid,
      displayName: (user.displayName || 'ORYVIA User').slice(0, 100),
      email: (user.email || 'user@oryvia.app').slice(0, 160),
      photoUrl: (user.photoURL || '').slice(0, 512),
      updatedAt: serverTimestamp(),
    };
    if (!profileSnap.exists()) {
      await setDoc(profileRef, { ...profilePayload, createdAt: serverTimestamp() });
    } else {
      await setDoc(profileRef, profilePayload, { merge: true });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, profilePath);
  }

  // 2. Sync preferences
  const prefPath = `users/${uid}/settings/preferences`;
  let mergedPreferences: UserPreferences | undefined;
  try {
    const prefRef = doc(db, 'users', uid, 'settings', 'preferences');
    const prefSnap = await getDoc(prefRef);
    const localPrefs = localState.preferences;

    const writeCloudPrefs = async (includeCreate: boolean) => {
      const payload = {
        ownerId: uid,
        language: localPrefs.language,
        themeMode: localPrefs.themeMode,
        accentColor: /^#[0-9a-fA-F]{6}$/.test(localPrefs.accentColor) ? localPrefs.accentColor : '#D6B66D',
        assistantName: (localPrefs.assistantName || 'ORYVIA').slice(0, 40),
        hijriOffset: Math.max(-3, Math.min(3, Math.trunc(localPrefs.hijriOffset))),
        prayerCity: (localPrefs.prayerCity || 'Mecca').slice(0, 80),
        prayerMethod: localPrefs.prayerMethod,
        companionEnabled: Boolean(localPrefs.companionEnabled),
        focusMode: localPrefs.focusMode,
        updatedAt: serverTimestamp(),
      };
      if (includeCreate) {
        await setDoc(prefRef, { ...payload, createdAt: serverTimestamp() });
      } else {
        await setDoc(prefRef, payload, { merge: true });
      }
    };

    if (!prefSnap.exists()) {
      await writeCloudPrefs(true);
    } else {
      const cloudData = prefSnap.data();
      const cloudUpdatedAt = toIso(cloudData.updatedAt);
      const localTime = Date.parse(localPrefs.updatedAt || '1970-01-01');
      const cloudTime = Date.parse(cloudUpdatedAt);
      if (Math.abs(cloudTime - localTime) > 5000 && cloudTime > localTime) {
        conflicts.push({
          id: 'pref_conflict',
          collection: 'preferences',
          itemTitle: localPrefs.language === 'ar' ? 'تفضيلات مساحة العمل' : 'Workspace Preferences',
          localUpdatedAt: localPrefs.updatedAt,
          cloudUpdatedAt,
          localData: localPrefs,
          cloudData: {
            ...localPrefs,
            language: cloudData.language,
            themeMode: cloudData.themeMode,
            accentColor: cloudData.accentColor,
            assistantName: cloudData.assistantName,
            hijriOffset: cloudData.hijriOffset,
            prayerCity: cloudData.prayerCity,
            prayerMethod: cloudData.prayerMethod,
            companionEnabled: cloudData.companionEnabled,
            focusMode: cloudData.focusMode,
            updatedAt: cloudUpdatedAt,
          },
        });
      } else {
        await writeCloudPrefs(false);
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, prefPath);
  }

  // 3. Helper to sync a collection cleanly with bounded queries
  const syncCollection = async <T extends { id: string; updatedAt: string }>(
    colName: 'notes' | 'projects' | 'tasks' | 'events' | 'games',
    localItems: T[],
    toCloudPayload: (item: T, isCreate: boolean) => Record<string, unknown>,
    fromCloudDoc: (id: string, data: Record<string, unknown>) => T,
    getTitle: (item: T) => string,
  ): Promise<T[]> => {
    const colPath = `users/${uid}/${colName}`;
    try {
      const q = query(collection(db, 'users', uid, colName), where('ownerId', '==', uid), limit(100));
      const snap = await getDocs(q);
      const cloudMap = new Map<string, { item: T; rawUpdatedAt: string }>();
      snap.docs.forEach((d) => {
        const data = d.data();
        const item = fromCloudDoc(d.id, data);
        cloudMap.set(d.id, { item, rawUpdatedAt: toIso(data.updatedAt) });
      });

      const mergedMap = new Map<string, T>();
      for (const local of localItems) {
        const docId = safeId(local.id);
        const cloudEntry = cloudMap.get(docId);
        if (!cloudEntry) {
          await setDoc(doc(db, 'users', uid, colName, docId), toCloudPayload(local, true));
          mergedMap.set(docId, { ...local, id: docId });
        } else {
          const localTime = Date.parse(local.updatedAt || '1970-01-01');
          const cloudTime = Date.parse(cloudEntry.rawUpdatedAt);
          if (cloudTime > localTime + 5000 && JSON.stringify(local) !== JSON.stringify(cloudEntry.item)) {
            conflicts.push({
              id: `${colName}_${docId}`,
              collection: colName,
              itemTitle: getTitle(local),
              localUpdatedAt: local.updatedAt,
              cloudUpdatedAt: cloudEntry.rawUpdatedAt,
              localData: local,
              cloudData: cloudEntry.item,
            });
            mergedMap.set(docId, local);
          } else {
            if (localTime > cloudTime + 2000) {
              await setDoc(doc(db, 'users', uid, colName, docId), toCloudPayload(local, false), { merge: true });
            }
            mergedMap.set(docId, local);
          }
        }
      }

      // Add cloud-only items locally
      for (const [docId, entry] of cloudMap.entries()) {
        if (!mergedMap.has(docId)) {
          mergedMap.set(docId, entry.item);
        }
      }

      return Array.from(mergedMap.values());
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
  };

  const mergedNotes = await syncCollection<NoteItem>(
    'notes',
    localState.notes.slice(0, 80),
    (n, isCreate) => ({
      ownerId: uid,
      title: (n.title || 'Untitled').slice(0, 160),
      content: (n.content || '').slice(0, 20000),
      category: (n.category || 'General').slice(0, 48),
      tags: n.tags.slice(0, 10).map((t) => String(t).slice(0, 32)),
      pinned: Boolean(n.pinned),
      archived: Boolean(n.archived),
      isSticky: Boolean(n.isSticky),
      color: (n.color || '#18243A').slice(0, 16),
      ...(isCreate ? { createdAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    }),
    (id, d) => ({
      id,
      title: String(d.title || ''),
      content: String(d.content || ''),
      category: String(d.category || 'General'),
      tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
      pinned: Boolean(d.pinned),
      archived: Boolean(d.archived),
      isSticky: Boolean(d.isSticky),
      color: String(d.color || '#18243A'),
      attachments: [],
      createdAt: toIso(d.createdAt),
      updatedAt: toIso(d.updatedAt),
    }),
    (n) => n.title,
  );

  const mergedProjects = await syncCollection<ProjectItem>(
    'projects',
    localState.projects.slice(0, 60),
    (p, isCreate) => ({
      ownerId: uid,
      title: (p.title || 'Project').slice(0, 140),
      description: (p.description || '').slice(0, 2000),
      category: (p.category || 'General').slice(0, 48),
      priority: p.priority,
      status: p.status,
      deadline: (p.deadline || '').slice(0, 32),
      progress: Math.max(0, Math.min(100, Math.round(p.progress))),
      archived: Boolean(p.archived),
      ...(isCreate ? { createdAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    }),
    (id, d) => ({
      id,
      title: String(d.title || ''),
      description: String(d.description || ''),
      category: String(d.category || 'General'),
      priority: (d.priority as ProjectItem['priority']) || 'medium',
      status: (d.status as ProjectItem['status']) || 'active',
      deadline: String(d.deadline || ''),
      progress: Number(d.progress || 0),
      notes: '',
      archived: Boolean(d.archived),
      createdAt: toIso(d.createdAt),
      updatedAt: toIso(d.updatedAt),
    }),
    (p) => p.title,
  );

  const validProjectIds = new Set(mergedProjects.map((p) => p.id));

  const mergedTasks = await syncCollection<TaskItem>(
    'tasks',
    localState.tasks.slice(0, 100),
    (t, isCreate) => ({
      ownerId: uid,
      projectId: t.projectId && validProjectIds.has(safeId(t.projectId)) ? safeId(t.projectId) : '',
      title: (t.title || 'Task').slice(0, 200),
      status: t.status,
      priority: t.priority,
      dueDate: (t.dueDate || '').slice(0, 32),
      completed: Boolean(t.completed),
      ...(isCreate ? { createdAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    }),
    (id, d) => ({
      id,
      projectId: String(d.projectId || ''),
      title: String(d.title || ''),
      status: (d.status as TaskItem['status']) || 'todo',
      priority: (d.priority as TaskItem['priority']) || 'medium',
      dueDate: String(d.dueDate || ''),
      completed: Boolean(d.completed),
      createdAt: toIso(d.createdAt),
      updatedAt: toIso(d.updatedAt),
    }),
    (t) => t.title,
  );

  const mergedEvents = await syncCollection<CalendarEvent>(
    'events',
    localState.events.slice(0, 80),
    (e, isCreate) => ({
      ownerId: uid,
      title: (e.title || 'Event').slice(0, 160),
      dateIso: (e.dateIso || new Date().toISOString().slice(0, 10)).slice(0, 32),
      kind: e.kind,
      notes: (e.notes || '').slice(0, 1000),
      reminderMinutes: Math.max(0, Math.min(43200, Math.round(e.reminderMinutes))),
      ...(isCreate ? { createdAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    }),
    (id, d) => ({
      id,
      title: String(d.title || ''),
      dateIso: String(d.dateIso || ''),
      kind: (d.kind as CalendarEvent['kind']) || 'event',
      notes: String(d.notes || ''),
      reminderMinutes: Number(d.reminderMinutes || 15),
      createdAt: toIso(d.createdAt),
      updatedAt: toIso(d.updatedAt),
    }),
    (e) => e.title,
  );

  const mergedGames = await syncCollection<GameEntry>(
    'games',
    localState.games.slice(0, 60),
    (g, isCreate) => ({
      ownerId: uid,
      title: (g.title || 'Game').slice(0, 140),
      category: (g.category || 'Action').slice(0, 48),
      launchPath: (g.launchPath || '').slice(0, 512),
      description: (g.description || '').slice(0, 1000),
      favorite: Boolean(g.favorite),
      lastPlayedAt: (g.lastPlayedAt || '').slice(0, 40),
      ...(isCreate ? { createdAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    }),
    (id, d) => ({
      id,
      title: String(d.title || ''),
      category: String(d.category || 'Action'),
      launchPath: String(d.launchPath || ''),
      coverUrl: '',
      description: String(d.description || ''),
      favorite: Boolean(d.favorite),
      lastPlayedAt: String(d.lastPlayedAt || ''),
      createdAt: toIso(d.createdAt),
      updatedAt: toIso(d.updatedAt),
    }),
    (g) => g.title,
  );

  return {
    merged: {
      ...(mergedPreferences ? { preferences: mergedPreferences } : {}),
      notes: mergedNotes,
      projects: mergedProjects,
      tasks: mergedTasks,
      events: mergedEvents,
      games: mergedGames,
    },
    conflicts,
    syncedAt: new Date().toISOString(),
  };
}

export async function deleteCloudDocument(
  uid: string,
  colName: 'notes' | 'projects' | 'tasks' | 'events' | 'games',
  docId: string,
): Promise<void> {
  const path = `users/${uid}/${colName}/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, colName, safeId(docId)));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
