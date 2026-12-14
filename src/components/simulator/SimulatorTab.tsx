import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import {
  computeGraduationForecast,
  validateScenarioTimeline,
} from '../../utils/dependencyGraph';
import { CoursePickerModal } from './CoursePickerModal';
import { ScenarioManagerBar } from './ScenarioManagerBar';
import { SemesterColumn } from './SemesterColumn';

export const SimulatorTab: React.FC = () => {
  const { state, activeScenario, addSemester, moveCourseBetweenSemesters } = useAppState();

  const [pickerTarget, setPickerTarget] = useState<{
    semesterId: string;
    semesterIndex: number;
    label: string;
  } | null>(null);

  const [dragPayload, setDragPayload] = useState<{
    courseCode: string;
    fromSemesterId: string;
  } | null>(null);

  const coursesMap = useMemo(
    () => new Map(state.courses.map((c) => [c.code, c])),
    [state.courses]
  );

  const validation = useMemo(
    () => validateScenarioTimeline(state.courses, activeScenario),
    [state.courses, activeScenario]
  );

  const forecast = useMemo(
    () => computeGraduationForecast(state.courses, activeScenario, state.settings),
    [state.courses, activeScenario, state.settings]
  );

  return (
    <div>
      <ScenarioManagerBar forecast={forecast} totalIssues={validation.totalIssues} />

      <div className="overflow-x-auto pb-4">
        <div className="inline-flex items-stretch gap-3 min-w-full">
          {activeScenario.semesters.map((semester, idx) => (
            <SemesterColumn
              key={semester.id}
              semester={semester}
              semesterIndex={idx}
              totalSemesters={activeScenario.semesters.length}
              coursesMap={coursesMap}
              issuesMap={
                validation.issuesBySemesterAndCourse.get(semester.id) ?? new Map()
              }
              onOpenPicker={() =>
                setPickerTarget({
                  semesterId: semester.id,
                  semesterIndex: idx,
                  label: semester.label,
                })
              }
              onDragStartCourse={(courseCode, fromSemesterId) =>
                setDragPayload({ courseCode, fromSemesterId })
              }
              onDropOnSemester={(toSemesterId) => {
                if (dragPayload) {
                  moveCourseBetweenSemesters(
                    dragPayload.fromSemesterId,
                    toSemesterId,
                    dragPayload.courseCode
                  );
                  setDragPayload(null);
                }
              }}
            />
          ))}

          {/* Add Semester Column Button */}
          <button
            type="button"
            onClick={addSemester}
            className="w-52 shrink-0 min-h-[320px] rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-800 hover:border-indigo-500/60 hover:bg-indigo-500/5 flex flex-col items-center justify-center gap-2 text-zinc-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-zinc-200/70 dark:bg-zinc-800 flex items-center justify-center">
              <Plus className="w-4 h-4" />
            </div>
            <span className="text-xs font-medium">Adicionar Semestre</span>
          </button>
        </div>
      </div>

      {pickerTarget && (
        <CoursePickerModal
          semesterId={pickerTarget.semesterId}
          semesterIndex={pickerTarget.semesterIndex}
          semesterLabel={pickerTarget.label}
          onClose={() => setPickerTarget(null)}
        />
      )}
    </div>
  );
};
