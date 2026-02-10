import { useMemo } from "react";

import type { ProgramCourse } from "../types";
import { exportPlannedCoursesToCsv, normalizeCourseTerm } from "../utils/export";

type PlannedCoursesPanelProps = {
    courses: ProgramCourse[];
    programCode?: string | null;
    programLabel?: string | null;
    masterProfile?: string | null;
};

type ScheduleColumn = {
    key: string;
    label: string;
    year: number;
    terms: ("HT" | "VT")[];
};

const SCHEDULE_GRID_CLASS = "grid-cols-5";

export function PlannedCoursesPanel({ courses, programCode, programLabel, masterProfile }: PlannedCoursesPanelProps) {
    const metadata = {
        programCode: programCode || undefined,
        programLabel: programLabel || undefined,
        masterProfile: masterProfile || undefined,
    };

    const normalizedCourses = useMemo(
        () =>
            courses.map((course) => ({
                course,
                normalized: normalizeCourseTerm(course.term),
            })),
        [courses]
    );

    const baseYear = useMemo(() => {
        const normalizedYears = normalizedCourses
            .map((item) => item.normalized?.year)
            .filter((year): year is number => typeof year === "number" && Number.isFinite(year));
        if (normalizedYears.length === 0) {
            return new Date().getFullYear();
        }
        return Math.min(...normalizedYears);
    }, [normalizedCourses]);

    const columns: ScheduleColumn[] = useMemo(
        () => [
            {
                key: "current",
                label: `Detta år (${baseYear})`,
                year: baseYear,
                terms: ["HT", "VT"],
            },
            {
                key: "next",
                label: `Nästa år (${baseYear + 1})`,
                year: baseYear + 1,
                terms: ["HT", "VT"],
            },
            {
                key: "future",
                label: `Året därpå (${baseYear + 2})`,
                year: baseYear + 2,
                terms: ["HT"],
            },
        ],
        [baseYear]
    );

    const { scheduleMap, unmatchedCourses } = useMemo(() => {
        const map = new Map<string, ProgramCourse[]>();
        const leftover: ProgramCourse[] = [];

        for (const { course, normalized } of normalizedCourses) {
            if (!normalized) {
                leftover.push(course);
                continue;
            }

            const column = columns.find(
                (group) => group.year === normalized.year && group.terms.includes(normalized.season)
            );

            if (!column) {
                leftover.push(course);
                continue;
            }

            const cellKey = `${column.year}-${normalized.season}`;
            if (!map.has(cellKey)) {
                map.set(cellKey, []);
            }
            map.get(cellKey)!.push(course);
        }

        return { scheduleMap: map, unmatchedCourses: leftover };
    }, [columns, normalizedCourses]);

    return (
        <section>
            <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-600">Schema</h3>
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
                    aria-label="Exportera schema till CSV"
                >
                    Exportera till CSV
                </button>
            </div>

            {courses.length === 0 ? (
                <div className="mt-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
                    Ingen kurs har valts ännu. Klicka på en kurs i listan för att lägga till den i schemat.
                </div>
            ) : (
                <div className="mt-3 overflow-x-auto">
                    <div className="min-w-[640px]">
                        <div className={`grid ${SCHEDULE_GRID_CLASS} gap-3 text-xs`}>
                            {columns.map((column) => {
                                const spanClass = column.terms.length === 2 ? "col-span-2" : "col-span-1";
                                return (
                                    <div
                                        key={`header-${column.key}`}
                                        className={`${spanClass} rounded-md bg-slate-800 px-3 py-2 text-center font-semibold text-white`}
                                    >
                                        {column.label}
                                    </div>
                                );
                            })}

                            {columns.flatMap((column) =>
                                column.terms.map((term) => (
                                    <div
                                        key={`subheader-${column.year}-${term}`}
                                        className="rounded-md border border-slate-200 bg-slate-100 px-2 py-1 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-600"
                                    >
                                        {term}
                                    </div>
                                ))
                            )}

                            {columns.flatMap((column) =>
                                column.terms.map((term) => {
                                    const cellKey = `${column.year}-${term}`;
                                    const cellCourses = scheduleMap.get(cellKey) ?? [];

                                    return (
                                        <div
                                            key={`cell-${cellKey}`}
                                            className="min-h-[6rem] rounded-md border border-slate-200 bg-white p-2"
                                        >
                                            {cellCourses.length === 0 ? (
                                                <p className="text-[11px] text-slate-400">Ingen kurs placerad</p>
                                            ) : (
                                                <ul className="space-y-2">
                                                    {cellCourses.map((course) => {
                                                        const displayCode = course.courseCodeRaw || course.courseCode;
                                                        const title =
                                                            course.englishName ?? course.swedishName ?? "Okänd titel";
                                                        return (
                                                            <li
                                                                key={`${cellKey}-${course.courseCode}`}
                                                                className="rounded border border-slate-200 bg-slate-50 p-2"
                                                            >
                                                                <div className="flex items-baseline justify-between gap-2">
                                                                    <span className="font-mono text-[11px] text-slate-500">
                                                                        {displayCode}
                                                                    </span>
                                                                    <span className="text-[11px] font-medium text-slate-600">
                                                                        {course.credits != null ? `${course.credits} hp` : "? hp"}
                                                                    </span>
                                                                </div>
                                                                <p className="mt-1 text-xs font-medium text-slate-700">
                                                                    {title}
                                                                </p>
                                                                <p className="mt-1 text-[11px] text-slate-500">
                                                                    Period {course.period ?? "?"}
                                                                    {course.notes ? ` • ${course.notes}` : ""}
                                                                </p>
                                                            </li>
                                                        );
                                                    })}
                                                </ul>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>
            )}

            {unmatchedCourses.length > 0 ? (
                <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                    Följande kurser har en termin som inte får plats i schemat: {unmatchedCourses
                        .map((course) => course.courseCodeRaw || course.courseCode)
                        .join(", ")}
                    .
                </div>
            ) : null}
        </section>
    );
}

export default PlannedCoursesPanel;
