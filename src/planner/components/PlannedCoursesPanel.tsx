import type { ProgramCourse } from "../types";

type PlannedCoursesPanelProps = {
    courses: ProgramCourse[];
    onRemove: (code: string) => void;
};

export function PlannedCoursesPanel({ courses, onRemove }: PlannedCoursesPanelProps) {
    return (
        <section>
            <h3 className="text-sm font-semibold text-slate-600 uppercase tracking-wide">Planerade kurser</h3>

            {courses.length === 0 ? (
                <div className="mt-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
                    Inga kurser tillagda ännu. Klicka på en kurs i listan för att lägga till den.
                </div>
            ) : (
                <div className="mt-2 max-h-40 overflow-y-auto rounded-md border border-slate-200 bg-white p-3">
                    <ol className="space-y-1 text-sm">
                        {courses.map((course, index) => {
                            const code = course.courseCode;
                            const displayCode = course.courseCodeRaw || course.courseCode;
                            const title = course.englishName ?? course.swedishName ?? "Okänd titel";
                            const termInfo = [course.term, course.period].filter(Boolean).join(" • ");
                            return (
                                <li key={`${code}-${index}`} className="flex min-w-0 items-center gap-2">
                                    <span className="inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded bg-slate-100 px-2 text-xs text-slate-600">
                                        {index + 1}
                                    </span>
                                    <span className="font-mono">{displayCode}</span>
                                    <span className="text-slate-500">–</span>
                                    <span className="flex-1 truncate text-slate-700">{title}</span>
                                    {termInfo ? (
                                        <span className="ml-2 whitespace-nowrap text-[11px] text-slate-500">
                                            {termInfo}
                                        </span>
                                    ) : null}
                                    <button
                                        className="ml-auto shrink-0 text-xs text-red-600 hover:underline"
                                        onClick={() => onRemove(code)}
                                    >
                                        Ta bort
                                    </button>
                                </li>
                            );
                        })}
                    </ol>
                </div>
            )}
        </section>
    );
}

export default PlannedCoursesPanel;
