import type { ProgramCourse } from "../types";
import { exportPlannedCoursesToCsv } from "../utils/export";

type PlannedCoursesPanelProps = {
    courses: ProgramCourse[];
    onRemove: (code: string) => void;
    programCode?: string | null;
    programLabel?: string | null;
    masterProfile?: string | null;
};

export function PlannedCoursesPanel({
    courses,
    onRemove,
    programCode,
    programLabel,
    masterProfile,
}: PlannedCoursesPanelProps) {
    const metadata = {
        programCode: programCode || undefined,
        programLabel: programLabel || undefined,
        masterProfile: masterProfile || undefined,
    };

    return (
        <section>
            <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-600 uppercase tracking-wide">Planerade kurser</h3>
                <button
                    type="button"
                    className="inline-flex items-center justify-center rounded-md bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-1 focus:ring-offset-white disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                    onClick={() =>
                        exportPlannedCoursesToCsv(courses, {
                            filename: "planerade-kurser.csv",
                            ...metadata,
                        })
                    }
                    disabled={courses.length === 0}
                    aria-label="Exportera planerade kurser till CSV"
                >
                    Exportera till CSV
                </button>
            </div>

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
