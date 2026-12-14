import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createDefaultState } from '../data/defaultCurriculum';
import type {
  ActiveTab,
  AppSettings,
  AppState,
  BlockedSlot,
  ClassOffer,
  Course,
  CourseStatus,
  DifficultyLevel,
  Scenario,
} from '../types';
import {
  type PostponeSimulationResult,
  simulatePostponeCourse,
} from '../utils/dependencyGraph';
import { downloadFile } from '../utils/icsExport';
import { nextTermCode, uid } from '../utils/semesterUtils';
import {
  clearCatalogOverridesKeepingUser,
  createBackupPayload,
  loadAppState,
  parseBackupPayload,
  saveAppState,
} from '../utils/storage';

export interface ToastAction {
  label: string;
  variant?: 'primary' | 'secondary';
  onClick: () => void;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: 'info' | 'success' | 'warning' | 'error';
  actions?: ToastAction[];
}

export interface LastPostponeImpact {
  result: PostponeSimulationResult;
  previousScenarioSnapshot: Scenario;
  courseCode: string;
}

interface AppStateContextValue {
  state: AppState;
  activeScenario: Scenario;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  focusedCourseForClasses: string | null;
  setFocusedCourseForClasses: (code: string | null) => void;
  focusedSemesterForBuilder: string | null;
  setFocusedSemesterForBuilder: (semId: string | null) => void;
  jumpToCourseClasses: (courseCode: string) => void;
  jumpToSemesterBuilder: (semesterId: string) => void;

  // Toasts
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>, autoDismissMs?: number) => string;
  dismissToast: (id: string) => void;

  // Courses
  cycleCourseStatus: (courseCode: string) => void;
  setCourseStatus: (courseCode: string, status: CourseStatus, includePrereqs?: boolean) => void;
  setCourseDifficulty: (courseCode: string, difficulty: DifficultyLevel) => void;
  addCourse: (course: Omit<Course, 'id'>) => void;
  updateCourse: (originalCode: string, updated: Course) => void;
  deleteCourse: (courseCode: string) => void;

  // Class Offers
  addClassOffer: (offer: Omit<ClassOffer, 'id'>) => ClassOffer;
  updateClassOffer: (offer: ClassOffer) => void;
  deleteClassOffer: (offerId: string) => void;
  toggleClassOfferActive: (offerId: string) => void;

  // Scenarios & Semesters
  setActiveScenario: (scenarioId: string) => void;
  createScenario: (name: string) => void;
  duplicateScenario: (scenarioId: string) => void;
  renameScenario: (scenarioId: string, newName: string) => void;
  deleteScenario: (scenarioId: string) => void;
  addSemester: () => void;
  removeSemester: (semesterId: string) => void;
  addCourseToSemester: (semesterId: string, courseCode: string, classOfferId?: string | null) => void;
  removeCourseFromSemester: (semesterId: string, courseCode: string) => void;
  moveCourseBetweenSemesters: (
    fromSemesterId: string,
    toSemesterId: string,
    courseCode: string
  ) => void;
  setSemesterCourseOffer: (
    semesterId: string,
    courseCode: string,
    classOfferId: string | null
  ) => void;
  applyScheduleToSemester: (
    semesterId: string,
    assignments: { courseCode: string; classOfferId: string }[]
  ) => void;
  updateSemesterBlockedSlots: (semesterId: string, blockedSlots: BlockedSlot[]) => void;

  // Postpone simulation
  lastPostponeImpact: LastPostponeImpact | null;
  clearPostponeImpact: () => void;
  postponeCourseAndSimulate: (fromSemesterIndex: number, courseCode: string) => void;
  undoLastPostpone: () => void;

  // Settings & Backup
  updateSettings: (patch: Partial<AppSettings>) => void;
  exportBackup: () => void;
  importBackup: (jsonText: string) => boolean;
  refreshCatalogKeepingUser: () => void;
  resetProgressOnly: () => void;
  resetToDefault: (startBlank?: boolean) => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('flowchart');
  const [focusedCourseForClasses, setFocusedCourseForClasses] = useState<string | null>(null);
  const [focusedSemesterForBuilder, setFocusedSemesterForBuilder] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [lastPostponeImpact, setLastPostponeImpact] = useState<LastPostponeImpact | null>(null);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.theme]);

  // Persist to localStorage
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const activeScenario = useMemo(() => {
    return (
      state.scenarios.find((s) => s.id === state.activeScenarioId) ?? state.scenarios[0]
    );
  }, [state.scenarios, state.activeScenarioId]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>, autoDismissMs = 5500) => {
      const id = uid('toast');
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      if (autoDismissMs > 0) {
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, autoDismissMs);
      }
      return id;
    },
    []
  );

  const jumpToCourseClasses = useCallback((courseCode: string) => {
    setFocusedCourseForClasses(courseCode);
    setActiveTab('classes');
  }, []);

  const jumpToSemesterBuilder = useCallback((semesterId: string) => {
    setFocusedSemesterForBuilder(semesterId);
    setActiveTab('builder');
  }, []);

  const setCourseStatus = useCallback(
    (courseCode: string, status: CourseStatus, includePrereqs = false) => {
      setState((prev) => {
        const byCode = new Map(prev.courses.map((c) => [c.code, c]));
        const toComplete = new Set<string>([courseCode]);

        if (status === 'concluida' && includePrereqs) {
          const queue = [...(byCode.get(courseCode)?.prerequisites ?? [])];
          while (queue.length > 0) {
            const p = queue.shift()!;
            if (toComplete.has(p)) continue;
            toComplete.add(p);
            for (const gp of byCode.get(p)?.prerequisites ?? []) {
              if (!toComplete.has(gp)) queue.push(gp);
            }
          }
        }

        return {
          ...prev,
          courses: prev.courses.map((c) => {
            if (c.code === courseCode) return { ...c, status };
            if (includePrereqs && toComplete.has(c.code) && c.status !== 'concluida') {
              return { ...c, status: 'concluida' };
            }
            return c;
          }),
        };
      });
    },
    []
  );

  const cycleCourseStatus = useCallback(
    (courseCode: string) => {
      const target = state.courses.find((c) => c.code === courseCode);
      if (!target) return;

      const nextStatus: CourseStatus =
        target.status === 'pendente'
          ? 'cursando'
          : target.status === 'cursando'
            ? 'concluida'
            : 'pendente';

      setCourseStatus(courseCode, nextStatus, false);

      if (nextStatus === 'concluida') {
        const byCode = new Map(state.courses.map((c) => [c.code, c]));
        const pendingPrereqs = target.prerequisites.filter(
          (p) => byCode.get(p)?.status !== 'concluida'
        );
        if (pendingPrereqs.length > 0) {
          const toastId = pushToast(
            {
              title: `${target.code} marcada como concluída`,
              description: `Pré-requisitos ainda pendentes/em andamento: ${pendingPrereqs.join(', ')}. Deseja concluí-los também?`,
              tone: 'warning',
              actions: [
                {
                  label: 'Concluir pré-requisitos',
                  variant: 'primary',
                  onClick: () => {
                    setCourseStatus(courseCode, 'concluida', true);
                    dismissToast(toastId);
                    pushToast({
                      title: 'Pré-requisitos atualizados',
                      description: `Todos os pré-requisitos de ${target.code} foram marcados como concluídos.`,
                      tone: 'success',
                    });
                  },
                },
                {
                  label: 'Manter como está',
                  variant: 'secondary',
                  onClick: () => dismissToast(toastId),
                },
              ],
            },
            10000
          );
        }
      }
    },
    [state.courses, setCourseStatus, pushToast, dismissToast]
  );

  const setCourseDifficulty = useCallback(
    (courseCode: string, difficulty: DifficultyLevel) => {
      setState((prev) => ({
        ...prev,
        courses: prev.courses.map((c) =>
          c.code === courseCode ? { ...c, difficulty } : c
        ),
      }));
    },
    []
  );

  const addCourse = useCallback(
    (courseData: Omit<Course, 'id'>) => {
      const normalizedCode = courseData.code.trim().toUpperCase();
      setState((prev) => {
        if (prev.courses.some((c) => c.code === normalizedCode)) return prev;
        const newCourse: Course = {
          ...courseData,
          id: normalizedCode,
          code: normalizedCode,
        };
        return {
          ...prev,
          courses: [...prev.courses, newCourse],
        };
      });
      pushToast({
        title: `Disciplina ${normalizedCode} adicionada`,
        tone: 'success',
      });
    },
    [pushToast]
  );

  const updateCourse = useCallback(
    (originalCode: string, updated: Course) => {
      const nextCode = updated.code.trim().toUpperCase();
      setState((prev) => {
        const renamed = originalCode !== nextCode;
        const courses = prev.courses.map((c) => {
          let next = c.code === originalCode ? { ...updated, id: nextCode, code: nextCode } : c;
          if (renamed) {
            next = {
              ...next,
              prerequisites: next.prerequisites.map((p) => (p === originalCode ? nextCode : p)),
              corequisites: next.corequisites.map((co) => (co === originalCode ? nextCode : co)),
            };
          }
          return next;
        });

        const classOffers = renamed
          ? prev.classOffers.map((o) =>
              o.courseCode === originalCode ? { ...o, courseCode: nextCode } : o
            )
          : prev.classOffers;

        const scenarios = renamed
          ? prev.scenarios.map((sc) => ({
              ...sc,
              semesters: sc.semesters.map((sem) => ({
                ...sem,
                selectedCourses: sem.selectedCourses.map((sel) =>
                  sel.courseCode === originalCode ? { ...sel, courseCode: nextCode } : sel
                ),
              })),
            }))
          : prev.scenarios;

        return { ...prev, courses, classOffers, scenarios };
      });
      pushToast({
        title: `Disciplina ${nextCode} atualizada`,
        tone: 'success',
      });
    },
    [pushToast]
  );

  const deleteCourse = useCallback(
    (courseCode: string) => {
      setState((prev) => ({
        ...prev,
        courses: prev.courses
          .filter((c) => c.code !== courseCode)
          .map((c) => ({
            ...c,
            prerequisites: c.prerequisites.filter((p) => p !== courseCode),
            corequisites: c.corequisites.filter((co) => co !== courseCode),
          })),
        classOffers: prev.classOffers.filter((o) => o.courseCode !== courseCode),
        scenarios: prev.scenarios.map((sc) => ({
          ...sc,
          semesters: sc.semesters.map((sem) => ({
            ...sem,
            selectedCourses: sem.selectedCourses.filter((s) => s.courseCode !== courseCode),
          })),
        })),
      }));
      pushToast({ title: `Disciplina ${courseCode} removida`, tone: 'info' });
    },
    [pushToast]
  );

  const addClassOffer = useCallback(
    (offerData: Omit<ClassOffer, 'id'>): ClassOffer => {
      const created: ClassOffer = {
        ...offerData,
        id: uid('offer'),
      };
      setState((prev) => ({
        ...prev,
        classOffers: [...prev.classOffers, created],
      }));
      pushToast({
        title: `${created.name} salva em ${created.courseCode}`,
        tone: 'success',
      });
      return created;
    },
    [pushToast]
  );

  const updateClassOffer = useCallback(
    (offer: ClassOffer) => {
      setState((prev) => ({
        ...prev,
        classOffers: prev.classOffers.map((o) => (o.id === offer.id ? offer : o)),
      }));
      pushToast({ title: `Turma ${offer.name} atualizada`, tone: 'success' });
    },
    [pushToast]
  );

  const deleteClassOffer = useCallback(
    (offerId: string) => {
      setState((prev) => ({
        ...prev,
        classOffers: prev.classOffers.filter((o) => o.id !== offerId),
        scenarios: prev.scenarios.map((sc) => ({
          ...sc,
          semesters: sc.semesters.map((sem) => ({
            ...sem,
            selectedCourses: sem.selectedCourses.map((s) =>
              s.classOfferId === offerId ? { ...s, classOfferId: null } : s
            ),
          })),
        })),
      }));
      pushToast({ title: 'Turma removida', tone: 'info' });
    },
    [pushToast]
  );

  const toggleClassOfferActive = useCallback((offerId: string) => {
    setState((prev) => ({
      ...prev,
      classOffers: prev.classOffers.map((o) =>
        o.id === offerId ? { ...o, active: !o.active } : o
      ),
    }));
  }, []);

  const setActiveScenario = useCallback((scenarioId: string) => {
    setLastPostponeImpact(null);
    setState((prev) => ({ ...prev, activeScenarioId: scenarioId }));
  }, []);

  const createScenario = useCallback(
    (name: string) => {
      const id = uid('scenario');
      setState((prev) => {
        const nextTerm = nextTermCode(prev.settings.currentSemesterLabel);
        const nextPeriod = prev.settings.currentPeriod + 1;
        const created: Scenario = {
          id,
          name: name.trim() || 'Novo Cenário',
          semesters: [
            {
              id: uid('sem'),
              termCode: nextTerm,
              periodNumber: nextPeriod,
              label: `${nextTerm} (${nextPeriod}º Período)`,
              selectedCourses: [],
              blockedSlots: [],
            },
          ],
        };
        return {
          ...prev,
          scenarios: [...prev.scenarios, created],
          activeScenarioId: id,
        };
      });
      setLastPostponeImpact(null);
      pushToast({ title: 'Novo cenário criado', tone: 'success' });
    },
    [pushToast]
  );

  const duplicateScenario = useCallback(
    (scenarioId: string) => {
      setState((prev) => {
        const source = prev.scenarios.find((s) => s.id === scenarioId);
        if (!source) return prev;
        const newId = uid('scenario');
        const copy: Scenario = {
          id: newId,
          name: `${source.name} (Cópia)`,
          semesters: source.semesters.map((sem) => ({
            ...sem,
            id: uid('sem'),
            selectedCourses: sem.selectedCourses.map((c) => ({ ...c })),
            blockedSlots: sem.blockedSlots.map((b) => ({ ...b, id: uid('blk') })),
          })),
        };
        return {
          ...prev,
          scenarios: [...prev.scenarios, copy],
          activeScenarioId: newId,
        };
      });
      setLastPostponeImpact(null);
      pushToast({ title: 'Cenário duplicado', tone: 'success' });
    },
    [pushToast]
  );

  const renameScenario = useCallback((scenarioId: string, newName: string) => {
    const clean = newName.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      scenarios: prev.scenarios.map((s) => (s.id === scenarioId ? { ...s, name: clean } : s)),
    }));
  }, []);

  const deleteScenario = useCallback(
    (scenarioId: string) => {
      setState((prev) => {
        if (prev.scenarios.length <= 1) return prev;
        const remaining = prev.scenarios.filter((s) => s.id !== scenarioId);
        return {
          ...prev,
          scenarios: remaining,
          activeScenarioId:
            prev.activeScenarioId === scenarioId ? remaining[0].id : prev.activeScenarioId,
        };
      });
      setLastPostponeImpact(null);
      pushToast({ title: 'Cenário excluído', tone: 'info' });
    },
    [pushToast]
  );

  const updateActiveScenario = useCallback(
    (updater: (sc: Scenario) => Scenario) => {
      setState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) =>
          sc.id === prev.activeScenarioId ? updater(sc) : sc
        ),
      }));
    },
    []
  );

  const addSemester = useCallback(() => {
    setState((prev) => {
      const sc =
        prev.scenarios.find((s) => s.id === prev.activeScenarioId) ?? prev.scenarios[0];
      const last = sc.semesters[sc.semesters.length - 1];
      const nextTerm = last
        ? nextTermCode(last.termCode)
        : nextTermCode(prev.settings.currentSemesterLabel);
      const nextPeriod = last ? last.periodNumber + 1 : prev.settings.currentPeriod + 1;
      const newSem = {
        id: uid('sem'),
        termCode: nextTerm,
        periodNumber: nextPeriod,
        label: `${nextTerm} (${nextPeriod}º Período)`,
        selectedCourses: [],
        blockedSlots: [],
      };
      return {
        ...prev,
        scenarios: prev.scenarios.map((s) =>
          s.id === sc.id ? { ...s, semesters: [...s.semesters, newSem] } : s
        ),
      };
    });
  }, []);

  const removeSemester = useCallback((semesterId: string) => {
    updateActiveScenario((sc) => {
      if (sc.semesters.length <= 1) return sc;
      return {
        ...sc,
        semesters: sc.semesters.filter((s) => s.id !== semesterId),
      };
    });
  }, [updateActiveScenario]);

  const addCourseToSemester = useCallback(
    (semesterId: string, courseCode: string, classOfferId: string | null = null) => {
      updateActiveScenario((sc) => ({
        ...sc,
        semesters: sc.semesters.map((sem) => {
          if (sem.id !== semesterId) return sem;
          if (sem.selectedCourses.some((c) => c.courseCode === courseCode)) return sem;
          return {
            ...sem,
            selectedCourses: [...sem.selectedCourses, { courseCode, classOfferId }],
          };
        }),
      }));
    },
    [updateActiveScenario]
  );

  const removeCourseFromSemester = useCallback(
    (semesterId: string, courseCode: string) => {
      updateActiveScenario((sc) => ({
        ...sc,
        semesters: sc.semesters.map((sem) =>
          sem.id === semesterId
            ? {
                ...sem,
                selectedCourses: sem.selectedCourses.filter((c) => c.courseCode !== courseCode),
              }
            : sem
        ),
      }));
    },
    [updateActiveScenario]
  );

  const moveCourseBetweenSemesters = useCallback(
    (fromSemesterId: string, toSemesterId: string, courseCode: string) => {
      if (fromSemesterId === toSemesterId) return;
      updateActiveScenario((sc) => {
        const fromSem = sc.semesters.find((s) => s.id === fromSemesterId);
        const existing = fromSem?.selectedCourses.find((c) => c.courseCode === courseCode);
        if (!existing) return sc;
        return {
          ...sc,
          semesters: sc.semesters.map((sem) => {
            if (sem.id === fromSemesterId) {
              return {
                ...sem,
                selectedCourses: sem.selectedCourses.filter((c) => c.courseCode !== courseCode),
              };
            }
            if (sem.id === toSemesterId) {
              if (sem.selectedCourses.some((c) => c.courseCode === courseCode)) return sem;
              return {
                ...sem,
                selectedCourses: [...sem.selectedCourses, { ...existing }],
              };
            }
            return sem;
          }),
        };
      });
    },
    [updateActiveScenario]
  );

  const setSemesterCourseOffer = useCallback(
    (semesterId: string, courseCode: string, classOfferId: string | null) => {
      updateActiveScenario((sc) => ({
        ...sc,
        semesters: sc.semesters.map((sem) => {
          if (sem.id !== semesterId) return sem;
          const exists = sem.selectedCourses.some((c) => c.courseCode === courseCode);
          if (!exists) {
            return {
              ...sem,
              selectedCourses: [...sem.selectedCourses, { courseCode, classOfferId }],
            };
          }
          return {
            ...sem,
            selectedCourses: sem.selectedCourses.map((c) =>
              c.courseCode === courseCode ? { ...c, classOfferId } : c
            ),
          };
        }),
      }));
    },
    [updateActiveScenario]
  );

  const applyScheduleToSemester = useCallback(
    (semesterId: string, assignments: { courseCode: string; classOfferId: string }[]) => {
      updateActiveScenario((sc) => ({
        ...sc,
        semesters: sc.semesters.map((sem) => {
          if (sem.id !== semesterId) return sem;
          const assignMap = new Map(assignments.map((a) => [a.courseCode, a.classOfferId]));
          const updatedExisting = sem.selectedCourses.map((c) => ({
            ...c,
            classOfferId: assignMap.has(c.courseCode)
              ? assignMap.get(c.courseCode)!
              : c.classOfferId,
          }));
          // Also add any candidate assigned by the optimizer that wasn't yet in the semester
          for (const a of assignments) {
            if (!updatedExisting.some((c) => c.courseCode === a.courseCode)) {
              updatedExisting.push({ courseCode: a.courseCode, classOfferId: a.classOfferId });
            }
          }
          return { ...sem, selectedCourses: updatedExisting };
        }),
      }));
      pushToast({
        title: 'Grade aplicada ao semestre',
        description: `${assignments.length} turmas atribuídas com sucesso.`,
        tone: 'success',
      });
    },
    [updateActiveScenario, pushToast]
  );

  const updateSemesterBlockedSlots = useCallback(
    (semesterId: string, blockedSlots: BlockedSlot[]) => {
      updateActiveScenario((sc) => ({
        ...sc,
        semesters: sc.semesters.map((sem) =>
          sem.id === semesterId ? { ...sem, blockedSlots } : sem
        ),
      }));
    },
    [updateActiveScenario]
  );

  const postponeCourseAndSimulate = useCallback(
    (fromSemesterIndex: number, courseCode: string) => {
      const snapshot: Scenario = {
        ...activeScenario,
        semesters: activeScenario.semesters.map((s) => ({
          ...s,
          selectedCourses: s.selectedCourses.map((c) => ({ ...c })),
          blockedSlots: s.blockedSlots.map((b) => ({ ...b })),
        })),
      };

      const result = simulatePostponeCourse(
        activeScenario,
        fromSemesterIndex,
        courseCode,
        state.courses,
        state.settings
      );

      setState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) =>
          sc.id === activeScenario.id ? result.nextScenario : sc
        ),
      }));

      setLastPostponeImpact({
        result,
        previousScenarioSnapshot: snapshot,
        courseCode,
      });
    },
    [activeScenario, state.courses, state.settings]
  );

  const undoLastPostpone = useCallback(() => {
    if (!lastPostponeImpact) return;
    const prevSnapshot = lastPostponeImpact.previousScenarioSnapshot;
    setState((prev) => ({
      ...prev,
      scenarios: prev.scenarios.map((sc) =>
        sc.id === prevSnapshot.id ? prevSnapshot : sc
      ),
    }));
    setLastPostponeImpact(null);
    pushToast({ title: 'Simulação desfeita', tone: 'info' });
  }, [lastPostponeImpact, pushToast]);

  const clearPostponeImpact = useCallback(() => {
    setLastPostponeImpact(null);
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const exportBackup = useCallback(() => {
    const payload = createBackupPayload(state);
    const json = JSON.stringify(payload, null, 2);
    const dateTag = new Date().toISOString().slice(0, 10);
    downloadFile(`gradepro-perfil-${dateTag}.json`, json, 'application/json');
    pushToast({
      title: 'Perfil e dados exportados (.json)',
      description: 'Inclui seu progresso, pesos em estrelas, turmas personalizadas e cenários.',
      tone: 'success',
    });
  }, [state, pushToast]);

  const importBackup = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText);
        const restored = parseBackupPayload(parsed);
        if (!restored) {
          pushToast({
            title: 'Arquivo inválido',
            description: 'O JSON selecionado não corresponde ao formato do GradePro.',
            tone: 'error',
          });
          return false;
        }
        setState(restored);
        setLastPostponeImpact(null);
        pushToast({ title: 'Perfil restaurado com sucesso', tone: 'success' });
        return true;
      } catch {
        pushToast({
          title: 'Erro ao ler JSON',
          description: 'Verifique se o arquivo não está corrompido.',
          tone: 'error',
        });
        return false;
      }
    },
    [pushToast]
  );

  const refreshCatalogKeepingUser = useCallback(() => {
    setState((prev) => clearCatalogOverridesKeepingUser(prev));
    pushToast({
      title: 'Catálogo padrão sincronizado',
      description: 'Progresso, estrelas e cenários do usuário foram preservados.',
      tone: 'success',
    });
  }, [pushToast]);

  const resetProgressOnly = useCallback(() => {
    setState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) => ({ ...c, status: 'pendente' })),
    }));
    pushToast({
      title: 'Progresso zerado',
      description: 'Todas as disciplinas voltaram para Pendente. Estrelas e cenários mantidos.',
      tone: 'info',
    });
  }, [pushToast]);

  const resetToDefault = useCallback(
    (startBlank = false) => {
      setState(createDefaultState(startBlank));
      setLastPostponeImpact(null);
      pushToast({
        title: startBlank ? 'Grade zerada para início limpo' : 'Grade restaurada para o padrão',
        tone: 'info',
      });
    },
    [pushToast]
  );

  const value: AppStateContextValue = {
    state,
    activeScenario,
    activeTab,
    setActiveTab,
    focusedCourseForClasses,
    setFocusedCourseForClasses,
    focusedSemesterForBuilder,
    setFocusedSemesterForBuilder,
    jumpToCourseClasses,
    jumpToSemesterBuilder,
    toasts,
    pushToast,
    dismissToast,
    cycleCourseStatus,
    setCourseStatus,
    setCourseDifficulty,
    addCourse,
    updateCourse,
    deleteCourse,
    addClassOffer,
    updateClassOffer,
    deleteClassOffer,
    toggleClassOfferActive,
    setActiveScenario,
    createScenario,
    duplicateScenario,
    renameScenario,
    deleteScenario,
    addSemester,
    removeSemester,
    addCourseToSemester,
    removeCourseFromSemester,
    moveCourseBetweenSemesters,
    setSemesterCourseOffer,
    applyScheduleToSemester,
    updateSemesterBlockedSlots,
    lastPostponeImpact,
    clearPostponeImpact,
    postponeCourseAndSimulate,
    undoLastPostpone,
    updateSettings,
    exportBackup,
    importBackup,
    refreshCatalogKeepingUser,
    resetProgressOnly,
    resetToDefault,
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
};

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used inside AppStateProvider');
  return ctx;
}
