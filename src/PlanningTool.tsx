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
};

type Requirement = { id: string; label: string };

function normalizeCode(s: string) {
    return s.trim().toUpperCase().replace(/\s+/g, "");
}

// Heuristics only used if explicit fields are missing
function inferIsProject(c: Course) {
    if (c.is_project != null) return !!c.is_project;
    const t = `${c.title ?? ""} ${c.category ?? ""}`.toLowerCase();
    return /project|fördjupning|examens|thesis|projekt/.test(t);
}
function inferMethodHp(c: Course) {
    if (typeof c.method_hp === "number") return c.method_hp || 0;
    const t = `${c.title ?? ""} ${c.category ?? ""}`.toLowerCase();
    const maybeMethod = /method|metod|research|statistik|statistical|experiment/.test(t);
    return maybeMethod ? (c.credits ?? 0) : 0;
}
function inferAiHp(c: Course) {
    if (typeof c.ai_hp === "number") return c.ai_hp || 0;
    const t = `${c.title ?? ""} ${c.category ?? ""}`.toLowerCase();
    const maybeAI = /ai|machine learning|deep learning|neural|reinforcement|vision|nlp|språkteknologi|sensor fusion|pattern recognition/.test(
        t
    );
    return maybeAI ? (c.credits ?? 0) : 0;
}

const AI_TARGET = 24;
const METHOD_TARGET = 6;
const PROJECT_TARGET = 1;

export default function Planner() {
    const requirements: Requirement[] = useMemo(
        () => [
            { id: "req1", label: "Minst 24 hp avancerade AI-kurser" },
            { id: "req2", label: "Minst 6 hp metodik" },
            { id: "req3", label: "Projekt-/fördjupningskurs" },
        ],
        []
    );

    const [courses, setCourses] = useState<Course[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
        if (plannedCodes.includes(code)) return;
        setPlannedCodes((prev) => [...prev, code]);
    }

    function removePlanned(code: string) {
        setPlannedCodes((prev) => prev.filter((x) => x !== code));
    }

    const plannedCourses = useMemo(() => {
        const byCode = new Map(
            courses.map((c) => [normalizeCode(String(c.course_code)), c])
        );
        return plannedCodes
            .map((code) => byCode.get(code))
            .filter(Boolean) as Course[];
    }, [courses, plannedCodes]);

    // Compute progress
    const progress = useMemo(() => {
        const ai = Math.min(
            AI_TARGET,
            plannedCourses.reduce((sum, c) => sum + inferAiHp(c), 0)
        );
        const method = Math.min(
            METHOD_TARGET,
            plannedCourses.reduce((sum, c) => sum + inferMethodHp(c), 0)
        );
        const hasProject = plannedCourses.some((c) => inferIsProject(c));
        const project = hasProject ? 1 : 0;

        return {
            ai,
            method,
            project,
            aiLeft: Math.max(0, AI_TARGET - ai),
            methodLeft: Math.max(0, METHOD_TARGET - method),
            projectLeft: Math.max(0, PROJECT_TARGET - project),
            aiPct: Math.round((ai / AI_TARGET) * 100),
            methodPct: Math.round((method / METHOD_TARGET) * 100),
            projectPct: hasProject ? 100 : 0,
        };
    }, [plannedCourses]);

    return (
        <div className="bg-slate-50">
            {/* Sticky header with requirements + progress */}
            <div className="sticky top-0 z-10 border-b bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60">
                <div className="mx-auto max-w-6xl px-4 py-4">
                    <h1 className="text-2xl font-bold">Planner</h1>

                    {/* Krav */}
                    <section className="mt-3">
                        <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-wide">
                            Krav
                        </h2>
                        <ul className="mt-2 grid gap-2 sm:grid-cols-3">
                            {requirements.map((r) => (
                                <li
                                    key={r.id}
                                    className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                                >
                                    {r.label}
                                </li>
                            ))}
                        </ul>
                    </section>

                    {/* Live feedback / progress */}
                    <section className="mt-3">
                        <div className="grid gap-3 sm:grid-cols-3">
                            {/* AI */}
                            <div className="rounded-md border border-slate-200 bg-white p-3">
                                <div className="flex items-baseline justify-between">
                                    <span className="text-sm font-medium text-slate-700">
                                        AI-hp
                                    </span>
                                    <span className="text-xs text-slate-500">
                                        {progress.ai}/{AI_TARGET} hp
                                    </span>
                                </div>
                                <div className="mt-2 h-2 rounded bg-slate-100">
                                    <div
                                        className="h-2 rounded bg-blue-600 transition-all"
                                        style={{ width: `${progress.aiPct}%` }}
                                        aria-label={`AI progress ${progress.aiPct}%`}
                                    />
                                </div>
                                <p className="mt-1 text-xs text-slate-600">
                                    {progress.aiLeft > 0
                                        ? `${progress.aiLeft} hp kvar`
                                        : "Målet är uppnått ✅"}
                                </p>
                            </div>

                            {/* Method */}
                            <div className="rounded-md border border-slate-200 bg-white p-3">
                                <div className="flex items-baseline justify-between">
                                    <span className="text-sm font-medium text-slate-700">
                                        Metodik-hp
                                    </span>
                                    <span className="text-xs text-slate-500">
                                        {progress.method}/{METHOD_TARGET} hp
                                    </span>
                                </div>
                                <div className="mt-2 h-2 rounded bg-slate-100">
                                    <div
                                        className="h-2 rounded bg-blue-600 transition-all"
                                        style={{ width: `${progress.methodPct}%` }}
                                        aria-label={`Method progress ${progress.methodPct}%`}
                                    />
                                </div>
                                <p className="mt-1 text-xs text-slate-600">
                                    {progress.methodLeft > 0
                                        ? `${progress.methodLeft} hp kvar`
                                        : "Målet är uppnått ✅"}
                                </p>
                            </div>

                            {/* Project */}
                            <div className="rounded-md border border-slate-200 bg-white p-3">
                                <div className="flex items-baseline justify-between">
                                    <span className="text-sm font-medium text-slate-700">
                                        Projektkurs
                                    </span>
                                    <span className="text-xs text-slate-500">
                                        {progress.project}/{PROJECT_TARGET}
                                    </span>
                                </div>
                                <div className="mt-2 h-2 rounded bg-slate-100">
                                    <div
                                        className={`h-2 rounded transition-all ${progress.projectPct === 100 ? "bg-blue-600" : "bg-slate-300"
                                            }`}
                                        style={{ width: `${progress.projectPct}%` }}
                                        aria-label={`Project progress ${progress.projectPct}%`}
                                    />
                                </div>
                                <p className="mt-1 text-xs text-slate-600">
                                    {progress.projectLeft > 0 ? "Inte vald ännu" : "Krav uppfyllt ✅"}
                                </p>
                            </div>
                        </div>


                    </section>

                    {/* Planerade kurser */}
                    {plannedCodes.length !== 0 ? (
                        <section className="mt-4">
                            <h3 className="text-sm font-semibold text-slate-600 uppercase tracking-wide">
                                Planerade kurser
                            </h3>

                            <div className="mt-2 max-h-40 overflow-y-auto rounded-md border border-slate-200 bg-white p-3">
                                <ol className="space-y-1 text-sm">
                                    {plannedCourses.map((c, i) => {
                                        const code = normalizeCode(String(c.course_code));
                                        return (
                                            <li key={`${code}-${i}`} className="flex items-center gap-2">
                                                <span className="inline-flex min-w-8 shrink-0 items-center justify-center rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                                                    {i + 1}
                                                </span>
                                                <span className="font-mono">{code}</span>
                                                <span className="text-slate-500">–</span>
                                                <span className="truncate">{c.title ?? "Okänd titel"}</span>
                                                <button
                                                    className="ml-auto text-xs text-red-600 hover:underline"
                                                    onClick={() => setPlannedCodes((prev) => prev.filter((x) => x !== code))}
                                                >
                                                    Ta bort
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ol>

                            </div>
                        </section>
                    ) : null}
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

                                        {/* Tiny per-course contribution preview */}
                                        <div className="mt-2 text-[11px] text-slate-500">
                                            <span className="mr-2">
                                                AI: {inferAiHp(c) || 0} hp
                                            </span>
                                            <span className="mr-2">
                                                Metod: {inferMethodHp(c) || 0} hp
                                            </span>
                                            <span>
                                                Projekt: {inferIsProject(c) ? "Ja" : "Nej"}
                                            </span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}
