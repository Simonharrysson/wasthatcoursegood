import { useState } from "react";
import { supabase } from "./supabase/client";

// Tweak this list as you like
const PROGRAM_OPTIONS = [
    "D (Datateknik)",
    "Y (Teknisk fysik)",
    "I (Industriell ekonomi)",
    "M (Maskinteknik)",
    "TBI (Teknisk biologi)",
    "Other",
] as const;

function normalizeCode(code: string) {
    return code.trim().toUpperCase().replace(/\s+/g, "");
}

export default function InputHandler() {
    const [courseCode, setCourseCode] = useState("");
    const [selectedProgram, setSelectedProgram] = useState<string>("");
    const [otherProgram, setOtherProgram] = useState("");
    const [review, setReview] = useState("");
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);

    const showOther = selectedProgram === "Other";

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setErrorMsg(null);
        setSuccessMsg(null);

        const c = normalizeCode(courseCode);
        const text = review.trim();
        const resolvedProgram =
            selectedProgram === "Other"
                ? otherProgram.trim() || null
                : selectedProgram || null;

        if (!c) return setErrorMsg("Skriv en giltig kurskod.");
        if (text.length < 1) return setErrorMsg("Recensionen måste vara minst 1 tecken.");

        setLoading(true);
        const { error } = await supabase.from("reviews").insert({
            course_code: c,
            review: text,
            program: resolvedProgram,
        });
        setLoading(false);

        if (error) {
            setErrorMsg(error.message || "Kunde inte spara recensionen.");
            return;
        }

        setSuccessMsg("Tack! Din recension är inskickad.");
        setCourseCode("");
        setReview("");
    }

    return (
        <div className="w-full sm:max-w-sm lg:max-w-md">

            {/* Content */}
            <main className="mx-auto mb-10 w-full sm:mx-0 sm:w-[26rem] lg:w-[30rem] sm:px-0">
                <h1 className="text-2xl mb-2 font-bold">Ange recension</h1>
                <div className="mx-auto rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">

                    <form onSubmit={handleSubmit} className="px-5 py-5 space-y-5">
                        {errorMsg && (
                            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                                {errorMsg}
                            </div>
                        )}
                        {successMsg && (
                            <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
                                {successMsg}
                            </div>
                        )}

                        <div>
                            <label className="block text-sm font-medium text-slate-700">
                                Kurskod
                            </label>
                            <input
                                value={courseCode}
                                onChange={(e) => setCourseCode(e.target.value)}
                                onBlur={() => setCourseCode((v) => normalizeCode(v))}
                                placeholder="t.ex. TDDE70"
                                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                                required
                            />

                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700">
                                Program
                            </label>
                            <select
                                value={selectedProgram}
                                onChange={(e) => setSelectedProgram(e.target.value)}
                                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                            >
                                <option value="">Välj program</option>
                                {PROGRAM_OPTIONS.map((opt) => (
                                    <option key={opt} value={opt}>
                                        {opt}
                                    </option>
                                ))}
                            </select>

                            {showOther && (
                                <input
                                    value={otherProgram}
                                    onChange={(e) => setOtherProgram(e.target.value)}
                                    placeholder="Skriv ditt program"
                                    className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                                />
                            )}
                        </div>

                        {/* Review */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700">
                                Kort recension
                            </label>
                            <textarea
                                value={review}
                                onChange={(e) => setReview(e.target.value)}
                                placeholder="Beskrivning av kursen, svårighetsgrad på tentan, vad som var bra/dåligt, tips till framtida studenter, etc."
                                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                                rows={5}
                                minLength={5}
                                maxLength={500}
                                required
                            />
                            <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                                <span>{review.length}/500</span>
                            </div>
                        </div>

                        <div className="pt-2">
                            <button
                                type="submit"
                                disabled={loading}

                                className="inline-flex items-center justify-center rounded-md border border-blue-600 bg-blue-600 text-white px-4 py-2 font-semibold shadow-sm transition hover:bg-blue-700 hover:shadow-md disabled:opacity-50"
                            >
                                {loading ? "Skickar…" : "Spara"}
                            </button>
                        </div>
                    </form>
                </div>
            </main>
        </div>
    );
}
