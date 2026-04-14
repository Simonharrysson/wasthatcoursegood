import type { RequirementSummary } from "../types";

function formatHp(value: number) {
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1).replace(/\.0$/, "");
}

function renderHpProgress(label: string, current: number, target: number, met: boolean) {
    if (!target || target <= 0) return null;
    const safeCurrent = Number.isFinite(current) ? current : 0;
    const percent = Math.min(100, Math.round((safeCurrent / target) * 100));
    const remaining = Math.max(target - safeCurrent, 0);
    return (
        <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-600">
                <span>{label}</span>
                <span>
                    {formatHp(safeCurrent)}/{formatHp(target)} hp
                </span>
            </div>
            <div className="h-2 rounded bg-slate-100">
                <div
                    className={`h-2 rounded transition-all ${met ? "bg-emerald-500" : "bg-blue-500"}`}
                    style={{ width: `${percent}%` }}
                    aria-hidden
                />
            </div>
            <p className="text-[11px] text-slate-500">
                {met ? "Krav uppfyllt" : `${formatHp(remaining)} hp kvar`}
            </p>
        </div>
    );
}

type RequirementsPanelProps = {
    summaries: RequirementSummary[];
    loading: boolean;
    error: string | null;
};

export function RequirementsPanel({ summaries, loading, error }: RequirementsPanelProps) {
    return (
        <section>
            <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-wide">Krav</h2>
            <ul className="mt-2 grid gap-2">
                {loading ? (
                    <li className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-500">
                        Laddar krav…
                    </li>
                ) : error ? (
                    <li className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                        Kunde inte ladda krav: {error}
                    </li>
                ) : summaries.length === 0 ? (
                    <li className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-500">
                        Inga krav registrerade ännu.
                    </li>
                ) : (
                    summaries.map((summary) => {
                        const profileTarget = summary.reqProfileHp ?? 0;
                        const advancedTarget = summary.reqAdvancedHp ?? 0;
                        const profileMet = profileTarget > 0 ? summary.completedProfileHp >= profileTarget : true;
                        const advancedMet =
                            advancedTarget > 0 ? summary.completedAdvancedHp >= advancedTarget : true;
                        const codesMet = summary.reqCodes && summary.reqCodes.length > 0
                            ? summary.missingCodes.length === 0
                            : true;
                        const allMet = profileMet && advancedMet && codesMet;

                        return (
                            <li
                                key={summary.id}
                                className="rounded-md border border-slate-200 bg-white px-3 py-3 text-sm"
                            >
                                <div className="flex min-w-0 items-center justify-between gap-2">
                                    <p className="font-semibold text-slate-700">
                                        {summary.profileLabel || "Krav"}
                                    </p>
                                    {allMet ? (
                                        <span className="text-xs font-semibold text-emerald-600">Klar ✅</span>
                                    ) : null}
                                </div>

                                <div className="mt-3 space-y-3">
                                    {renderHpProgress("Hp inom profilen", summary.completedProfileHp, profileTarget, profileMet)}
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
                                                <span>{codesMet ? "✅" : ""}</span>
                                            </div>
                                            <div className="flex flex-wrap gap-1">
                                                {summary.reqCodes.map((code) => {
                                                    const normalized = code;
                                                    const met = !summary.missingCodes.includes(normalized);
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
                                        <p className="text-xs text-slate-600">Detaljer saknas för kravet.</p>
                                    ) : null}
                                    {summary.notes ? (
                                        <p className="text-xs text-slate-500">{summary.notes}</p>
                                    ) : null}
                                </div>
                            </li>
                        );
                    })
                )}
            </ul>
        </section>
    );
}

export default RequirementsPanel;
