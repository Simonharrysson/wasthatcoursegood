import { useEffect, useMemo, useState } from "react";
import { useCourseReviews } from "./hooks/useCourseReviews";

export default function CourseDisplay() {
    const {
        state: {
            courseCodes,
            selectedCode,
            reviews,
            votes,
            loadingCodes,
            loadingReviews,
            errorMsg,
        },
        actions: { setActiveCourse, refreshSelected, vote, report },
    } = useCourseReviews();

    const [query, setQuery] = useState("");

    const filteredCodes = useMemo(() => {
        const q = query.trim().toUpperCase();
        if (!q) return courseCodes;
        return courseCodes.filter((c) => c.toUpperCase().includes(q));
    }, [courseCodes, query]);

    // Press Enter to select first filtered code
    useEffect(() => {
        function onKey(e: KeyboardEvent) {
            if (e.key === "Enter" && filteredCodes.length > 0) {
                setActiveCourse(filteredCodes[0]);
            }
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [filteredCodes, setActiveCourse]);

    return (
        <section className="mx-auto mb-10 w-full sm:mx-0 sm:w-[36rem] lg:w-[46rem] sm:px-0">
            {/* Filter + Pills */}
            <h1 className="text-2xl mb-2 font-bold">Kursrecensioner</h1>
            <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="border-b border-slate-200 px-5 py-4">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                        <div className="space-y-1">
                            <h2 className="text-lg font-semibold text-slate-900">Välj kurs</h2>
                            <p className="text-xs text-slate-500">
                                {query
                                    ? `Visar ${filteredCodes.length} av ${courseCodes.length}`
                                    : "Filtrera och klicka på en kurskod för att se recensioner."}
                            </p>
                        </div>

                        <div className="w-full sm:w-64">
                            <label htmlFor="courseFilter" className="sr-only">
                                Filtrera kurser
                            </label>
                            <input
                                id="courseFilter"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Filtrera (t.ex. TDDE)"
                                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                                autoComplete="off"
                            />
                        </div>
                    </div>

                    {errorMsg && (
                        <p className="mt-2 text-sm text-red-600">Error: {errorMsg}</p>
                    )}
                    {loadingCodes && (
                        <p className="mt-2 text-sm text-slate-600">Laddar kurser…</p>
                    )}
                    {!loadingCodes && courseCodes.length === 0 && (
                        <p className="mt-2 text-sm text-slate-600">Inga kurser hittades.</p>
                    )}
                    {!loadingCodes && filteredCodes.length === 0 && courseCodes.length > 0 && (
                        <p className="mt-2 text-sm text-slate-600">
                            Inga träffar för “{query}”.
                        </p>
                    )}
                </div>

                {filteredCodes.length > 0 && (
                    <div className="px-5 py-4">
                        <div className="flex gap-2 overflow-x-auto pb-1">
                            {filteredCodes.map((code) => {
                                const active = selectedCode === code;
                                return (
                                    <button
                                        key={code}
                                        onClick={() => setActiveCourse(code)}
                                        className={[
                                            "px-4 py-2 rounded-full border text-sm min-w-[90px]",
                                            "flex items-center justify-center shrink-0 transition",
                                            active
                                                ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                                                : "bg-white text-slate-900 border-slate-300 hover:bg-slate-50",
                                        ].join(" ")}
                                        aria-pressed={active}
                                    >
                                        <span className="font-mono">{code}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            {/* Reviews */}
            <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="border-b border-slate-200 px-5 py-4">
                    <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-lg font-semibold text-slate-900">
                            {selectedCode ? `Recensioner för ${selectedCode}` : "Recensioner"}
                        </h3>
                        {selectedCode && (
                            <button
                                onClick={refreshSelected}
                                className="inline-flex items-center justify-center rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:ml-auto"
                            >
                                Uppdatera
                            </button>
                        )}
                    </div>
                </div>

                <div className="px-5 py-5">
                    {loadingReviews ? (
                        <p className="text-sm text-slate-600">Laddar recensioner…</p>
                    ) : !selectedCode ? (
                        <p className="text-sm text-slate-600">Välj en kurs ovan.</p>
                    ) : reviews.length === 0 ? (
                        <p className="text-sm text-slate-600">
                            Inga recensioner ännu för {selectedCode}.
                        </p>
                    ) : (
                        <ul className="space-y-4">
                            {reviews.map((r) => (
                                <li
                                    key={r.id}
                                    className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs"
                                >
                                    <div className="text-xs text-slate-500 flex items-center gap-2">
                                        <span className="font-mono font-medium text-slate-700">
                                            {r.course_code}
                                        </span>
                                        {r.program ? (
                                            <>
                                                <span>•</span>
                                                <span className="opacity-80">{r.program}</span>
                                            </>
                                        ) : null}
                                        <span>•</span>
                                        <span>{new Date(r.created_at).getFullYear()}</span>
                                    </div>

                                    <p className="mt-2 text-slate-900">{r.review}</p>

                                    <div className="mt-3 flex flex-wrap items-center gap-3">
                                        <button
                                            onClick={() => vote(r.id, 1)}
                                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-800 hover:bg-slate-50"
                                            aria-label="Thumbs up"
                                        >
                                            <span>👍</span>
                                            <span className="tabular-nums">
                                                {(votes[r.id]?.up ?? 0)}
                                            </span>
                                        </button>
                                        <button
                                            onClick={() => vote(r.id, -1)}
                                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-800 hover:bg-slate-50"
                                            aria-label="Thumbs down"
                                        >
                                            <span>👎</span>
                                            <span className="tabular-nums">
                                                {(votes[r.id]?.down ?? 0)}
                                            </span>
                                        </button>

                                        <button
                                            onClick={() => report(r.id)}
                                            className="text-sm text-red-700 hover:underline sm:ml-auto"
                                        >
                                            Rapportera
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </section>
    );
}
