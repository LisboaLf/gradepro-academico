import { describe, expect, it } from 'vitest';
import { createDefaultCourses, createDefaultScenarios } from '../../data/defaultCurriculum';
import {
  computeCriticalPath,
  getAncestors,
  getDescendants,
  getUnlockCounts,
  simulatePostponeCourse,
  validateScenarioTimeline,
} from '../dependencyGraph';
import type { AppSettings } from '../../types';

const settings: AppSettings = {
  currentPeriod: 4,
  currentSemesterLabel: '2026.2',
  maxCreditsWarning: 26,
  theme: 'dark',
  showSaturday: false,
};

describe('dependencyGraph', () => {
  it('computes direct and transitive ancestors and descendants', () => {
    const courses = createDefaultCourses(true);
    // EEL710 <- EEL615 <- EEL515 <- EEL410 <- [EEL315, EEL420 <- EEL350 <- [MAC128 <- MAC118, MAE125]]
    const anc = getAncestors('EEL710', courses);
    expect(anc.directPrereqs).toEqual(['EEL615']);
    expect(anc.allAncestors.has('EEL410')).toBe(true);
    expect(anc.allAncestors.has('MAC118')).toBe(true);
    expect(anc.allAncestors.has('EEL350')).toBe(true);

    const desc = getDescendants('MAC118', courses);
    expect(desc.directDependents).toContain('MAC128');
    expect(desc.directDependents).toContain('FIT122');
    expect(desc.allDependents.has('EEL710')).toBe(true);
    expect(desc.allDependents.has('EEL740')).toBe(true);

    const unlock = getUnlockCounts(courses);
    expect(unlock.get('MAC118')).toBeGreaterThan(15);
  });

  it('calculates critical path without adding semester depth for corequisites', () => {
    const courses = createDefaultCourses(false); // 1-3 concluida, 4 cursando, 5-10 pendente
    const crit = computeCriticalPath(courses);
    // Longest remaining chain from non-concluded courses:
    // EEL420 (cursando, 4th) -> EEL410 (5th) -> EEL515 (6th) -> EEL615 (7th) -> EEL710 (8th) = length 5
    expect(crit.length).toBe(5);
    expect(crit.criticalSet.has('EEL420')).toBe(true);
    expect(crit.criticalSet.has('EEL410')).toBe(true);
    expect(crit.criticalSet.has('EEL515')).toBe(true);
    expect(crit.criticalSet.has('EEL615')).toBe(true);
    expect(crit.criticalSet.has('EEL710')).toBe(true);

    // Verify corequisite does not add depth: EEL640 has coreq EEL630, prereq EEL555; EEL740 has prereq EEL640
    // EEL630 -> (coreq EEL640) -> EEL740 has depth 2, not 3!
    expect(crit.depthByCode.get('EEL630')).toBe(2);
  });

  it('validates corequisites in the same semester and flags missing corequisite', () => {
    const courses = createDefaultCourses(false);
    const scenarios = createDefaultScenarios(courses, false);
    const main = scenarios[0];

    // Default main scenario has EEL630 & EEL640 together in 2027.2 (index 1) -> 0 issues
    const validRes = validateScenarioTimeline(courses, main);
    expect(validRes.totalIssues).toBe(0);

    // Remove EEL630 from 2027.2 -> EEL640 should flag missing_coreq
    const withoutCoreq = {
      ...main,
      semesters: main.semesters.map((s, idx) =>
        idx === 1
          ? { ...s, selectedCourses: s.selectedCourses.filter((c) => c.courseCode !== 'EEL630') }
          : s
      ),
    };
    const invalidRes = validateScenarioTimeline(courses, withoutCoreq);
    const sem2Issues = invalidRes.issuesBySemesterAndCourse.get(withoutCoreq.semesters[1].id);
    const eel640Issues = sem2Issues?.get('EEL640') ?? [];
    expect(eel640Issues.some((i) => i.type === 'missing_coreq' && i.relatedCode === 'EEL630')).toBe(
      true
    );
  });

  it('simulates postponing a course and detects broken downstream prereqs', () => {
    const courses = createDefaultCourses(false);
    const scenarios = createDefaultScenarios(courses, false);
    const main = scenarios[0];

    // Postpone EEL410 from 2027.1 (index 0) to 2027.2 (index 1) where EEL515 is planned
    const impact = simulatePostponeCourse(main, 0, 'EEL410', courses, settings);
    expect(impact.newlyBroken.some((b) => b.courseCode === 'EEL515')).toBe(true);
  });

  it('handles cycles safely without infinite recursion', () => {
    const courses = createDefaultCourses(true).slice(0, 3);
    courses[0].prerequisites = [courses[1].code];
    courses[1].prerequisites = [courses[0].code];
    const crit = computeCriticalPath(courses);
    expect(crit.length).toBeGreaterThanOrEqual(1);
    const anc = getAncestors(courses[0].code, courses);
    expect(anc.allAncestors.has(courses[1].code)).toBe(true);
  });
});
