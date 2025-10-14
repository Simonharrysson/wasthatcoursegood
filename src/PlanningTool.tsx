import { useEffect, useMemo, useState } from "react";

import { useMasterCourses } from "./hooks/useMasterCourses";
import { useProgramMasterProfiles } from "./hooks/useProgramMasterProfiles";
import PlannedCoursesPanel from "./planner/components/PlannedCoursesPanel";
import ProfileSelector from "./planner/components/ProfileSelector";
import ProgramSelector from "./planner/components/ProgramSelector";
import RequirementsPanel from "./planner/components/RequirementsPanel";
import StickyHeaderToggle from "./planner/components/StickyHeaderToggle";
import type { Course, RequirementProfile } from "./planner/types";
import { LOCAL_STORAGE_KEYS } from "./planner/types";
import {
    buildProfileOptions,
    buildProgramOptions,
    getProgramLabel,
    mapProfileRowToRequirement,
    normalizeCode,
    summarizeRequirements,
} from "./planner/utils";

export default function PlanningTool() {
    const { items: courses, loading: coursesLoading, error: coursesError } = useMasterCourses();
    const {
        items: masterProfiles,
        loading: masterProfilesLoading,
        error: masterProfilesError,
    } = useProgramMasterProfiles();

    const [programCode, setProgramCode] = useState<string>(() => {
        try {
            return localStorage.getItem(LOCAL_STORAGE_KEYS.programCode) ?? "";
        } catch {
            return "";
        }
    });
    const [profileName, setProfileName] = useState<string>(() => {
        try {
            return localStorage.getItem(LOCAL_STORAGE_KEYS.profileName) ?? "";
        } catch {
            return "";
        }
    });
    const [stickyHeader, setStickyHeader] = useState<boolean>(() => {
        try {
            const raw = localStorage.getItem(LOCAL_STORAGE_KEYS.stickyHeader);
            if (raw == null) return true;
            return JSON.parse(raw);
        } catch {
            return true;
        }
    });

    const [plannedCodes, setPlannedCodes] = useState<string[]>(() => {
        try {
            const raw = localStorage.getItem(LOCAL_STORAGE_KEYS.plannedCodes);
            return raw ? JSON.parse(raw) : [];
        } catch {
            return [];
        }
    });

    useEffect(() => {
        localStorage.setItem(LOCAL_STORAGE_KEYS.programCode, programCode);
    }, [programCode]);

    useEffect(() => {
        localStorage.setItem(LOCAL_STORAGE_KEYS.profileName, profileName);
    }, [profileName]);

    useEffect(() => {
        localStorage.setItem(LOCAL_STORAGE_KEYS.stickyHeader, JSON.stringify(stickyHeader));
    }, [stickyHeader]);

    useEffect(() => {
        localStorage.setItem(LOCAL_STORAGE_KEYS.plannedCodes, JSON.stringify(plannedCodes));
    }, [plannedCodes]);

    const programOptions = useMemo(() => buildProgramOptions(masterProfiles), [masterProfiles]);

    useEffect(() => {
        if (masterProfilesLoading) return;
        if (programOptions.length === 0) {
            if (programCode) setProgramCode("");
            return;
        }
        const hasProgram = programOptions.some((option) => option.code === programCode);
        if (!hasProgram) {
            setProgramCode(programOptions[0].code);
        }
    }, [masterProfilesLoading, programOptions, programCode]);

    const profileOptions = useMemo(
        () => buildProfileOptions(masterProfiles, programCode),
        [masterProfiles, programCode]
    );

    useEffect(() => {
        if (masterProfilesLoading) return;
        if (!programCode) {
            if (profileName) setProfileName("");
            return;
        }
        if (profileOptions.length === 0) {
            if (profileName) setProfileName("");
            return;
        }
        if (!profileName || !profileOptions.includes(profileName)) {
            setProfileName(profileOptions[0]);
        }
    }, [masterProfilesLoading, programCode, profileOptions, profileName]);

    const requirementProfiles: RequirementProfile[] = useMemo(
        () =>
            masterProfiles
                .filter(
                    (row) =>
                        row.program_code === programCode &&
                        (!profileName || row.profile_name === profileName)
                )
                .map(mapProfileRowToRequirement),
        [masterProfiles, programCode, profileName]
    );

    const plannedCourses = useMemo(() => {
        const byCode = new Map<string, Course>(
            courses.map((course) => [normalizeCode(String(course.course_code)), course])
        );
        return plannedCodes.map((code) => byCode.get(code)).filter(Boolean) as Course[];
    }, [courses, plannedCodes]);

    const requirementSummaries = useMemo(
        () => summarizeRequirements(requirementProfiles, plannedCourses),
        [requirementProfiles, plannedCourses]
    );

    const requirementsLoading = masterProfilesLoading;
    const requirementsError = masterProfilesError;

    const canShowPlanner = Boolean(programCode) && Boolean(profileName);
    const programLabel = getProgramLabel(programCode);
    const stickyHeaderClass = [
        stickyHeader ? "sticky top-0 z-10" : "",
        "border-b bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60",
    ]
        .join(" ")
        .trim();

    function togglePlannedCourse(course: Course) {
        const code = normalizeCode(String(course.course_code));
        setPlannedCodes((prev) =>
            prev.includes(code) ? prev.filter((existing) => existing !== code) : [...prev, code]
        );
    }

    return (
        <div className="bg-slate-50 min-h-screen">
            <section className="mx-auto max-w-6xl px-4 py-8">
                <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
                    <h2 className="text-xl font-semibold text-slate-800">Börja med att berätta om din väg</h2>
                    <p className="mt-2 text-sm text-slate-600">
                        Välj ditt program och masterprofil för att få rätt krav och kursförslag.
                    </p>
                    <div className="mt-6 grid gap-4 sm:grid-cols-2">
                        <ProgramSelector
                            value={programCode}
                            options={programOptions}
                            loading={masterProfilesLoading}
                            error={masterProfilesError}
                            onChange={setProgramCode}
                        />
                        <ProfileSelector
                            value={profileName}
                            options={profileOptions}
                            loading={masterProfilesLoading}
                            disabled={!programCode}
                            onChange={setProfileName}
                        />
                    </div>
                </div>
            </section>

            {!canShowPlanner ? (
                <div className="mx-auto max-w-6xl px-4 pb-16 text-slate-600">
                    <div className="rounded-md border border-dashed border-slate-300 bg-white/60 p-6 text-sm">
                        Välj både program och masterprofil för att låsa upp planeringsverktyget.
                    </div>
                </div>
            ) : (
                <>
                    <div className={stickyHeaderClass}>
                        <div className="mx-auto max-w-6xl px-4 py-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h1 className="text-2xl font-bold">
                                    Planner för {profileName || "Masterprofil saknas"} ({programLabel})
                                </h1>
                                <StickyHeaderToggle checked={stickyHeader} onChange={setStickyHeader} />
                            </div>

                            <div className="mt-3 flex flex-row gap-4">
                                <div className="flex-1">
                                    <RequirementsPanel
                                        summaries={requirementSummaries}
                                        loading={requirementsLoading}
                                        error={requirementsError}
                                    />
                                </div>
                                <div className="flex-1">

                                    <PlannedCoursesPanel
                                        courses={plannedCourses}
                                        onRemove={(code) =>
                                            setPlannedCodes((prev) => prev.filter((existing) => existing !== code))
                                        }
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <main className="mx-auto max-w-6xl px-4 py-8">
                        <section>
                            <div className="mb-4 flex items-center justify-between">
                                <h3 className="text-lg font-semibold text-slate-700">Kurser</h3>
                                {coursesLoading ? (
                                    <span className="text-sm text-slate-500">Laddar kurser…</span>
                                ) : (
                                    <span className="text-sm text-slate-500">{courses.length} hittade</span>
                                )}
                            </div>

                            {coursesError ? (
                                <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                                    Kunde inte ladda kurser: {coursesError}
                                </div>
                            ) : courses.length === 0 && !coursesLoading ? (
                                <div className="rounded-md border border-slate-200 bg-white p-4 text-sm text-slate-600">
                                    Inga kurser hittades.
                                </div>
                            ) : (
                                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                                    {courses.map((course) => {
                                        const code = normalizeCode(String(course.course_code));
                                        const selected = plannedCodes.includes(code);
                                        return (
                                            <button
                                                key={course.id}
                                                onClick={() => togglePlannedCourse(course)}
                                                className={[
                                                    "group rounded-lg border p-4 text-left shadow-sm transition hover:shadow-md",
                                                    selected
                                                        ? "border-blue-600 bg-blue-50"
                                                        : "border-slate-200 bg-white",
                                                ].join(" ")}
                                            >
                                                <div className="flex items-baseline justify-between">
                                                    <span className="font-mono text-sm text-slate-500">{code}</span>
                                                    <span className="text-xs text-slate-400 group-hover:text-slate-500">
                                                        {selected ? "Tillagd" : "Klicka för att lägga till"}
                                                    </span>
                                                </div>
                                                <h4 className="mt-1 font-semibold">
                                                    {course.title ?? "Okänd titel"}
                                                </h4>
                                                <div className="mt-2 text-[11px] text-slate-500">
                                                    <span className="mr-2">Hp: {course.credits ?? "?"}</span>
                                                    <span className="mr-2">
                                                        Avancerad: {course.level ? course.level.toUpperCase() : "?"}
                                                    </span>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </section>
                    </main>
                </>
            )}
        </div>
    );
}
