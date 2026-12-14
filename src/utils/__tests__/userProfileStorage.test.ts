import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultState } from '../../data/defaultCurriculum';
import type { AppState } from '../../types';
import {
  STORAGE_KEY,
  USER_PROFILE_BACKUP_KEY,
  USER_PROFILE_KEY,
  clearCatalogOverridesKeepingUser,
  createBackupPayload,
  extractUserProfileFromState,
  hydrateAppStateFromProfile,
  loadAppState,
  parseBackupPayload,
  saveAppState,
} from '../storage';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe('separated user profile storage', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('extracts and hydrates user statuses, difficulty stars, custom offers, and scenarios independently', () => {
    const state = createDefaultState(false);
    state.courses = state.courses.map((c) => {
      if (c.code === 'EEL410') return { ...c, status: 'concluida', difficulty: 5 };
      if (c.code === 'EEL580') return { ...c, difficulty: 1 };
      return c;
    });
    state.classOffers.push({
      id: 'user-custom-1',
      courseCode: 'OPT-RG1-1',
      name: 'Turma Custom',
      active: true,
      slots: [{ id: 's1', day: 'SEX', startMinutes: 600, endMinutes: 720, type: 'Teórica' }],
    });
    state.scenarios[0].name = 'Meu Plano Oficial';

    saveAppState(state);

    const savedProfileRaw = localStorage.getItem(USER_PROFILE_KEY);
    expect(savedProfileRaw).not.toBeNull();
    expect(localStorage.getItem(USER_PROFILE_BACKUP_KEY)).toBe(savedProfileRaw);

    const reloaded = loadAppState();
    expect(reloaded.courses.find((c) => c.code === 'EEL410')).toMatchObject({
      status: 'concluida',
      difficulty: 5,
    });
    expect(reloaded.courses.find((c) => c.code === 'EEL580')?.difficulty).toBe(1);
    expect(reloaded.classOffers.some((o) => o.id === 'user-custom-1')).toBe(true);
    expect(reloaded.classOffers).toHaveLength(54); // 53 mural + 1 custom
    expect(reloaded.scenarios[0].name).toBe('Meu Plano Oficial');
  });

  it('recovers automatically from shadow backup when primary key is corrupted or missing', () => {
    const state = createDefaultState(false);
    state.courses = state.courses.map((c) =>
      c.code === 'EEL640' ? { ...c, status: 'cursando', difficulty: 4 } : c
    );
    saveAppState(state);

    // Corrupt primary key
    localStorage.setItem(USER_PROFILE_KEY, '{corrupted json');

    const recovered = loadAppState();
    expect(recovered.courses.find((c) => c.code === 'EEL640')).toMatchObject({
      status: 'cursando',
      difficulty: 4,
    });
    // Primary key should be healed
    expect(localStorage.getItem(USER_PROFILE_KEY)).toBe(
      localStorage.getItem(USER_PROFILE_BACKUP_KEY)
    );
  });

  it('migrates legacy v1 localStorage state into separated v2 profile without losing data', () => {
    const legacy = createDefaultState(false);
    const legacyWithoutDiff: AppState = {
      ...legacy,
      offersSeedVersion: 1,
      courses: legacy.courses.map((c) => {
        const copy = { ...c } as Record<string, unknown>;
        delete copy.difficulty;
        if (c.code === 'EEL410') copy.status = 'concluida';
        return copy as unknown as AppState['courses'][number];
      }),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(legacyWithoutDiff));

    const loaded = loadAppState();
    expect(loaded.courses.find((c) => c.code === 'EEL410')).toMatchObject({
      status: 'concluida',
      difficulty: 3,
    });
    expect(localStorage.getItem(USER_PROFILE_KEY)).not.toBeNull();
  });

  it('supports exporting/importing v2 user profile backups and legacy v1 backups', () => {
    const state = createDefaultState(false);
    state.courses = state.courses.map((c) =>
      c.code === 'EEL555' ? { ...c, difficulty: 2, status: 'concluida' } : c
    );

    const backup = createBackupPayload(state);
    expect(backup.format).toBe('gradepro-user-profile');

    const parsedV2 = parseBackupPayload(JSON.parse(JSON.stringify(backup)));
    expect(parsedV2?.courses.find((c) => c.code === 'EEL555')).toMatchObject({
      difficulty: 2,
      status: 'concluida',
    });

    const parsedV1 = parseBackupPayload(JSON.parse(JSON.stringify(state)));
    expect(parsedV1?.courses.find((c) => c.code === 'EEL555')?.difficulty).toBe(2);
  });

  it('preserves user statuses, stars, and scenarios when syncing catalog overrides', () => {
    const state = createDefaultState(false);
    state.courses = state.courses.map((c) =>
      c.code === 'EEL410' ? { ...c, status: 'concluida', difficulty: 5, name: 'Editado' } : c
    );
    const profile = extractUserProfileFromState(state);
    const hydrated = hydrateAppStateFromProfile(profile);
    const synced = clearCatalogOverridesKeepingUser(hydrated);

    const eel410 = synced.courses.find((c) => c.code === 'EEL410');
    expect(eel410?.name).toBe('Eletrônica II'); // catalog restored
    expect(eel410?.status).toBe('concluida'); // user status kept
    expect(eel410?.difficulty).toBe(5); // user stars kept
  });
});
