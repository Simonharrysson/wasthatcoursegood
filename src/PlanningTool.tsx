import { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase/client";

type Course = {
    id: number | string;
    course_code: string;
    title: string;

    // Optional fields from v_master_courses (use what you have)
    credits?: number | null;
    ai_hp?: number | null;       // direct AI credit contribution if provided
    method_hp?: number | null;   // direct methodology credit contribution if provided
    is_project?: boolean | null; // true if counts as project
    category?: string | null;    // e.g. 'AI', 'Method', 'Project', etc.
    level?: string | null;
};

type RequirementProfile = {
    id: string;
    profileLabel: string;
    reqProfileHp: number | null;
    reqAdvancedHp: number | null;
    reqCodes: string[] | null;
};

type RequirementSummary = RequirementProfile & {
    completedProfileHp: number;
    completedAdvancedHp: number;
    missingCodes: string[];
};

type Huvudomrade = {
    code: string;
    display_name: string;
};

type Inriktning = {
    code: string;
    display_name: string;
};

type DataState<T> = {
    items: T[];
    loading: boolean;
    error: string | null;
};

function normalizeCode(s: string) {
    return s.trim().toUpperCase().replace(/\s+/g, "");
}

function toNumber(value: number | string | null | undefined) {
    if (value == null) return 0;
    if (typeof value === "number") return Number.isFinite(value) ? value : 0;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
}

function isAdvancedCourse(course: Course) {
    const level = (course.level ?? "").toUpperCase();
    if (!level) return false;
    return /^A/.test(level) || level.includes("ADV");
}


export default function Planner() {
    const [courses, setCourses] = useState<Course[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [huvudomradeState, setHuvudomradeState] = useState<DataState<Huvudomrade>>({
        items: [],
        loading: true,
        error: null,
    });
    const [inriktningState, setInriktningState] = useState<DataState<Inriktning>>({
        items: [],
        loading: true,
        error: null,
    });
    const [requirementState, setRequirementState] = useState<DataState<RequirementProfile>>({
        items: [],
        loading: false,
        error: null,
    });

    const [huvudomrade, setHuvudomrade] = useState<string>(() => {
        try {
            return localStorage.getItem("planner_huvudomrade") ?? "";
        } catch {
            return "";
        }
    });
    const [inriktning, setInriktning] = useState<string>(() => {
        try {
            return localStorage.getItem("planner_inriktning") ?? "";
        } catch {
            return "";
        }
    });
    const [stickyHeader, setStickyHeader] = useState<boolean>(() => {
        try {
            const raw = localStorage.getItem("planner_sticky_header");
            if (raw == null) return true;
            return JSON.parse(raw);
        } catch {
            return true;
        }
    });

    const {
        items: huvudomraden,
        loading: huvudomradenLoading,
        error: huvudomradenError,
    } = huvudomradeState;
    const {
        items: inriktningar,
        loading: inriktningarLoading,
        error: inriktningarError,
    } = inriktningState;
    const {
        items: requirementProfiles,
        loading: requirementsLoading,
        error: requirementsError,
    } = requirementState;
    useEffect(() => {
        let alive = true;
        (async () => {
            setLoading(true);
            const { data, error } = await supabase
                .from("v_master_courses")
                .select("*")
                .order("term_no", { ascending: true })
                .order("period", { ascending: true })
                .order("course_code", { ascending: true });

            if (!alive) return;
            setLoading(false);
            if (error) {
                console.error(error);
                setErrorMsg(error.message);
                setCourses([]);
                return;
            }
            setCourses((data ?? []) as Course[]);
        })();
        return () => {
            alive = false;
        };
    }, []);

    useEffect(() => {
        try {
            localStorage.setItem("planner_huvudomrade", huvudomrade);
        } catch {
            // no-op
        }
    }, [huvudomrade]);

    useEffect(() => {
        try {
            localStorage.setItem("planner_inriktning", inriktning);
        } catch {
            // no-op
        }
    }, [inriktning]);
    useEffect(() => {
        try {
            localStorage.setItem("planner_sticky_header", JSON.stringify(stickyHeader));
        } catch {
            // no-op
        }
    }, [stickyHeader]);

    useEffect(() => {
        let alive = true;
        (async () => {
            setHuvudomradeState((prev) => ({ ...prev, loading: true }));
            const { data, error } = await supabase
                .from("huvudomraden")
                .select("code, display_name")
                .order("display_name", { ascending: true });

            if (!alive) return;
            if (error) {
                console.error(error);
                setHuvudomradeState({
                    items: [],
                    loading: false,
                    error: error.message,
                });
            } else {
                setHuvudomradeState({
                    items: (data ?? []) as Huvudomrade[],
                    loading: false,
                    error: null,
                });
            }
        })();
        return () => {
            alive = false;
        };
    }, []);

    useEffect(() => {
        if (huvudomradenLoading) return;
        if (!huvudomrade) return;
        const exists = huvudomraden.some((item) => item.code === huvudomrade);
        if (!exists) {
            setHuvudomrade("");
        }
    }, [huvudomrade, huvudomraden, huvudomradenLoading]);

    useEffect(() => {
        let alive = true;
        (async () => {
            setInriktningState((prev) => ({ ...prev, loading: true }));
            const { data, error } = await supabase
                .from("inriktningar")
                .select("code, display_name")
                .order("display_name", { ascending: true });

            if (!alive) return;
            if (error) {
                console.error(error);
                setInriktningState({
                    items: [],
                    loading: false,
                    error: error.message,
                });
            } else {
                setInriktningState({
                    items: (data ?? []) as Inriktning[],
                    loading: false,
                    error: null,
                });
            }
        })();
        return () => {
            alive = false;
        };
    }, []);

    useEffect(() => {
        if (inriktningarLoading) return;
        if (!inriktning) return;
        const exists = inriktningar.some((item) => item.code === inriktning);
        if (!exists) {
            setInriktning("");
        }
    }, [inriktning, inriktningar, inriktningarLoading]);

    useEffect(() => {
        if (!huvudomrade) {
            setRequirementState({
                items: [],
                loading: false,
                error: null,
            });
            return;
        }

        let alive = true;
        (async () => {
            setRequirementState((prev) => ({ ...prev, loading: true }));
            let builder = supabase
                .from("program_requirement_profiles")
                .select(
                    "id, profile_label, req_profile_hp, req_advanced_hp, req_codes, inriktning_code"
                )
                .eq("huvudomrade_code", huvudomrade)
                .order("created_at", { ascending: true });

            builder = inriktning
                ? builder.or(`inriktning_code.eq.${inriktning},inriktning_code.is.null`)
                : builder.is("inriktning_code", null);

            const { data, error } = await builder;

            if (!alive) return;
            if (error) {
                console.error(error);
                setRequirementState({
                    items: [],
                    loading: false,
                    error: error.message,
                });
            } else {
                const normalized: RequirementProfile[] =
                    data?.map(
                        (row: {
                            id: string | number;
                            profile_label: string | null;
                            req_profile_hp?: number | null;
                            req_advanced_hp?: number | null;
                            req_codes?: string[] | null;
                        }) => ({
                            id: String(row.id ?? `${huvudomrade}-${row.profile_label ?? ""}`),
                            profileLabel: row.profile_label ?? "",
                            reqProfileHp: row.req_profile_hp ?? null,
                            reqAdvancedHp: row.req_advanced_hp ?? null,
                            reqCodes: row.req_codes ?? null,
                        })
                    ) ?? [];
                setRequirementState({
                    items: normalized,
                    loading: false,
                    error: null,
                });
            }
        })();

        return () => {
            alive = false;
        };
    }, [huvudomrade, inriktning]);

    const [plannedCodes, setPlannedCodes] = useState<string[]>(() => {
        try {
            const raw = localStorage.getItem("planner_codes");
            return raw ? JSON.parse(raw) : [];
        } catch {
            return [];
        }
    });
    useEffect(() => {
        localStorage.setItem("planner_codes", JSON.stringify(plannedCodes));
    }, [plannedCodes]);

    function onPickCourse(c: Course) {
        const code = normalizeCode(c.course_code);
        if (plannedCodes.includes(code)) {
            setPlannedCodes((prev) => prev.filter((x) => x !== code));
            return;
        }
        setPlannedCodes((prev) => [...prev, code]);
    }

    const plannedCourses = useMemo(() => {
        const byCode = new Map(
            courses.map((c) => [normalizeCode(String(c.course_code)), c])
        );
        return plannedCodes
            .map((code) => byCode.get(code))
            .filter(Boolean) as Course[];
    }, [courses, plannedCodes]);

    const requirementSummaries = useMemo(() => {
        if (requirementProfiles.length === 0) return [];
        const completedProfileHp = plannedCourses.reduce((sum, course) => sum + toNumber(course.credits), 0);
        const completedAdvancedHp = plannedCourses.reduce(
            (sum, course) => sum + (isAdvancedCourse(course) ? toNumber(course.credits) : 0),
            0
        );
        const plannedCodeSet = new Set(
            plannedCourses.map((course) => normalizeCode(String(course.course_code ?? "")))
        );

        return requirementProfiles.map((profile): RequirementSummary => {
            const requiredCodes = profile.reqCodes?.map((code) => normalizeCode(code)) ?? [];
            const missingCodes = requiredCodes.filter((code) => !plannedCodeSet.has(code));
            return {
                ...profile,
                completedProfileHp,
                completedAdvancedHp,
                missingCodes,
            };
        });
    }, [requirementProfiles, plannedCourses]);

    const canShowPlanner =
        huvudomrade.trim().length > 0 && inriktning.trim().length > 0;

    const huvudomradeLabel = useMemo(() => {
        if (!huvudomrade) return "";
        return (
            huvudomraden.find((option) => option.code === huvudomrade)?.display_name ??
            huvudomrade
        );
    }, [huvudomrade, huvudomraden]);
    const inriktningLabel = useMemo(() => {
        if (!inriktning) return "";
        return (
            inriktningar.find((option) => option.code === inriktning)?.display_name ??
            inriktning
        );
    }, [inriktning, inriktningar]);
    const stickyHeaderClass = [
        stickyHeader ? "sticky top-0 z-10" : "",
        "border-b bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60",
    ]
        .join(" ")
        .trim();

    return (
        <div className="bg-slate-50 min-h-screen">
            <section className="mx-auto max-w-6xl px-4 py-8">
                <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
                    <h2 className="text-xl font-semibold text-slate-800">
                        Börja med att berätta om din väg
                    </h2>
                    <p className="mt-2 text-sm text-slate-600">
                        Vi använder ditt huvudområde och vald inriktning för att visa rätt krav och kursförslag.
                    </p>
                    <div className="mt-6 grid gap-4 sm:grid-cols-2">
                        <label className="flex flex-col gap-2 text-sm text-slate-700">
                            <span className="font-medium">Vilket huvudområde läser du?</span>
                            <select
                                value={huvudomrade}
                                onChange={(event) => setHuvudomrade(event.target.value)}
                                disabled={huvudomradenLoading}
                                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                            >
                                <option value="">{huvudomradenLoading ? "Laddar..." : "Välj huvudområde"}</option>
                                {huvudomraden.map((option) => (
                                    <option key={option.code} value={option.code}>
                                        {option.display_name}
                                    </option>
                                ))}
                            </select>
                            {huvudomradenError ? (
                                <span className="text-xs text-red-600">
                                    Kunde inte ladda huvudområden: {huvudomradenError}
                                </span>
                            ) : null}
                        </label>
                        <label className="flex flex-col gap-2 text-sm text-slate-700">
                            <span className="font-medium">Vilken inriktning vill du läsa?</span>
                            <select
                                value={inriktning}
                                onChange={(event) => setInriktning(event.target.value)}
                                disabled={inriktningarLoading}
                                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                            >
                                <option value="">{inriktningarLoading ? "Laddar..." : "Välj inriktning"}</option>
                                {inriktningar.map((option) => (
                                    <option key={option.code} value={option.code}>
                                        {option.display_name}
                                    </option>
                                ))}
                            </select>
                            {inriktningarError ? (
                                <span className="text-xs text-red-600">
                                    Kunde inte ladda inriktningar: {inriktningarError}
                                </span>
                            ) : null}
                        </label>
                    </div>
                </div>
            </section>

            {!canShowPlanner ? (
                <div className="mx-auto max-w-6xl px-4 pb-16 text-slate-600">
                    <div className="rounded-md border border-dashed border-slate-300 bg-white/60 p-6 text-sm">
                        Fyll i både huvudområde och inriktning för att låsa upp planeringsverktyget.
                    </div>
                </div>
            ) : (
                <>
                    {/* Sticky header with requirements */}
                    <div className={stickyHeaderClass}>
                        <div className="mx-auto max-w-6xl px-4 py-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h1 className="text-2xl font-bold">
                                    Planner för {inriktningLabel} ({huvudomradeLabel})
                                </h1>
                                <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                                    <input
                                        type="checkbox"
                                        checked={stickyHeader}
                                        onChange={(event) => setStickyHeader(event.target.checked)}
                                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                    />
                                    <span>Fäst rubriken vid scroll</span>
                                </label>
                            </div>

                            <div className="mt-3 flex flex-col gap-4 items-start md:flex-row">
                                {/* Krav */}
                                <section className="flex-1 w-[100%] sm:w-unset">
                                    <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-wide">
                                        Krav
                                    </h2>
                                    <ul className="mt-2 grid gap-2">
                                        {requirementsLoading ? (
                                            <li className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-500">
                                                Laddar krav…
                                            </li>
                                        ) : requirementsError ? (
                                            <li className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                                                Kunde inte ladda krav: {requirementsError}
                                            </li>
                                        ) : requirementSummaries.length === 0 ? (
                                            <li className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-500">
                                                Inga krav registrerade ännu.
                                            </li>
                                        ) : (
                                            requirementSummaries.map((summary) => {
                                                const profileTarget = summary.reqProfileHp ?? 0;
                                                const advancedTarget = summary.reqAdvancedHp ?? 0;
                                                const profileMet =
                                                    profileTarget > 0
                                                        ? summary.completedProfileHp >= profileTarget
                                                        : true;
                                                const advancedMet =
                                                    advancedTarget > 0
                                                        ? summary.completedAdvancedHp >= advancedTarget
                                                        : true;
                                                const codesMet =
                                                    summary.reqCodes && summary.reqCodes.length > 0
                                                        ? summary.missingCodes.length === 0
                                                        : true;
                                                const allMet = profileMet && advancedMet && codesMet;

                                                const renderHpProgress = (
                                                    label: string,
                                                    current: number,
                                                    target: number,
                                                    met: boolean
                                                ) => {
                                                    if (!target || target <= 0) return null;
                                                    const percent = Math.min(
                                                        100,
                                                        Math.round((current / target) * 100)
                                                    );
                                                    const clampedCurrent = Math.min(current, target);
                                                    const remaining = Math.max(target - clampedCurrent, 0);
                                                    return (
                                                        <div className="space-y-1">
                                                            <div className="flex items-center justify-between text-xs text-slate-600">
                                                                <span>{label}</span>
                                                                <span>
                                                                    {clampedCurrent}/{target} hp
                                                                </span>
                                                            </div>
                                                            <div className="h-2 rounded bg-slate-100">
                                                                <div
                                                                    className={`h-2 rounded transition-all ${met ? "bg-emerald-500" : "bg-blue-500"
                                                                        }`}
                                                                    style={{ width: `${percent}%` }}
                                                                    aria-hidden
                                                                />
                                                            </div>
                                                            <p className="text-[11px] text-slate-500">
                                                                {met
                                                                    ? "Krav uppfyllt"
                                                                    : `${remaining} hp kvar`}
                                                            </p>
                                                        </div>
                                                    );
                                                };

                                                return (
                                                    <li
                                                        key={summary.id}
                                                        className="rounded-md border border-slate-200 bg-white px-3 py-3 text-sm"
                                                    >
                                                        <div className="flex items-center justify-between">
                                                            <p className="font-semibold text-slate-700">
                                                                {summary.profileLabel || "Krav"}
                                                            </p>
                                                            {allMet ? (
                                                                <span className="text-xs font-semibold text-emerald-600">
                                                                    Klar ✅
                                                                </span>
                                                            ) : null}
                                                        </div>

                                                        <div className="mt-3 space-y-3">
                                                            {renderHpProgress(
                                                                "Hp inom profilen",
                                                                summary.completedProfileHp,
                                                                profileTarget,
                                                                profileMet
                                                            )}
                                                            {renderHpProgress(
                                                                "På avancerad nivå",
                                                                summary.completedAdvancedHp,
                                                                advancedTarget,
                                                                advancedMet
                                                            )}

                                                            {summary.reqCodes && summary.reqCodes.length > 0 ? (
                                                                <div className="space-y-1">
                                                                    <div className="flex items-center justify-between text-xs text-slate-600">
                                                                        <span>Obligatoriska kurser</span>
                                                                        <span>{codesMet ? "✅" : "⬜️"}</span>
                                                                    </div>
                                                                    <div className="flex flex-wrap gap-1">
                                                                        {summary.reqCodes.map((code) => {
                                                                            const normalized = normalizeCode(code);
                                                                            const met = !summary.missingCodes.includes(
                                                                                normalized
                                                                            );
                                                                            return (
                                                                                <span
                                                                                    key={normalized}
                                                                                    className={[
                                                                                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px]",
                                                                                        met
                                                                                            ? "bg-emerald-100 text-emerald-700"
                                                                                            : "bg-slate-100 text-slate-600",
                                                                                    ].join(" ")}
                                                                                >
                                                                                    {met ? "✔︎" : "•"} {normalized}
                                                                                </span>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                    {!codesMet ? (
                                                                        <p className="text-[11px] text-slate-500">
                                                                            Lägg till: {summary.missingCodes.join(", ")}
                                                                        </p>
                                                                    ) : null}
                                                                </div>
                                                            ) : null}

                                                            {!summary.reqProfileHp &&
                                                                !summary.reqAdvancedHp &&
                                                                !(summary.reqCodes && summary.reqCodes.length > 0) ? (
                                                                <p className="text-xs text-slate-600">
                                                                    Detaljer saknas för kravet.
                                                                </p>
                                                            ) : null}
                                                        </div>
                                                    </li>
                                                );
                                            })
                                        )}
                                    </ul>
                                </section>
                                {/* Planerade kurser */}
                                <section className="flex-1 w-[100%] sm:w-unset">
                                    <h3 className="text-sm font-semibold text-slate-600 uppercase tracking-wide">
                                        Planerade kurser
                                    </h3>

                                    {plannedCodes.length === 0 ? (
                                        <div className="mt-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
                                            Inga kurser tillagda ännu. Klicka på en kurs i listan för att lägga till den.
                                        </div>
                                    ) : (
                                        <div className="mt-2 overflow-y-auto rounded-md border border-slate-200 bg-white p-3">
                                            <ol className="space-y-1 text-sm">
                                                {plannedCourses.map((c, i) => {
                                                    const code = normalizeCode(String(c.course_code));
                                                    return (
                                                        <li key={`${code}-${i}`} className="flex items-center gap-2">
                                                            <span className="inline-flex min-w-8 shrink-0 items-center justify-center rounded bg-slate-100 px-2 py-2 text-xs text-slate-600">
                                                                {i + 1}
                                                            </span>
                                                            <span className="font-mono">{code}</span>
                                                            <span className="text-slate-500">–</span>
                                                            <span className="truncate">{c.title ?? "Okänd titel"}</span>
                                                            <button
                                                                className="ml-auto text-xs text-red-600 hover:underline"
                                                                onClick={() =>
                                                                    setPlannedCodes((prev) => prev.filter((x) => x !== code))
                                                                }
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
                            </div>
                        </div>
                    </div>

                    {/* Course list */}
                    <main className="mx-auto max-w-6xl px-4 py-8">
                        <section>
                            <div className="mb-4 flex items-center justify-between">
                                <h3 className="text-lg font-semibold text-slate-700">Kurser</h3>
                                {loading ? (
                                    <span className="text-sm text-slate-500">Laddar kurser…</span>
                                ) : (
                                    <span className="text-sm text-slate-500">{courses.length} hittade</span>
                                )}
                            </div>

                            {errorMsg ? (
                                <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                                    Kunde inte ladda kurser: {errorMsg}
                                </div>
                            ) : courses.length === 0 && !loading ? (
                                <div className="rounded-md border border-slate-200 bg-white p-4 text-sm text-slate-600">
                                    Inga kurser hittades.
                                </div>
                            ) : (
                                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                                    {courses.map((c) => {
                                        const code = normalizeCode(String(c.course_code));
                                        const selected = plannedCodes.includes(code);
                                        return (
                                            <button
                                                key={c.id}
                                                onClick={() => onPickCourse(c)}
                                                className={[
                                                    "group rounded-lg border p-4 text-left shadow-sm transition hover:shadow-md",
                                                    selected
                                                        ? "border-blue-600 bg-blue-50"
                                                        : "border-slate-200 bg-white",
                                                ].join(" ")}
                                            >
                                                <div className="flex items-baseline justify-between">
                                                    <span className="font-mono text-sm text-slate-500">
                                                        {code}
                                                    </span>
                                                    <span className="text-xs text-slate-400 group-hover:text-slate-500">
                                                        {selected ? "Tillagd" : "Klicka för att lägga till"}
                                                    </span>
                                                </div>
                                                <h4 className="mt-1 font-semibold">{c.title}</h4>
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
