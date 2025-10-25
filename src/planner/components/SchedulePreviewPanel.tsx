import type { ProgramCourse } from "../types";
import {
    COURSE_CSV_HEADER,
    SUMMARY_CSV_HEADER,
    getCourseRows,
    getMetadataRows,
    getSummaryRows,
} from "../utils/export";

type SchedulePreviewPanelProps = {
    course: ProgramCourse | null;
    programCode?: string | null;
    programLabel?: string | null;
    masterProfile?: string | null;
};

export function SchedulePreviewPanel({
    course,
    programCode,
    programLabel,
    masterProfile,
}: SchedulePreviewPanelProps) {
    const metadataRows = getMetadataRows({ programCode, programLabel, masterProfile });
    const courseRow = course ? getCourseRows([course])[0] : undefined;
    const summaryRows = course ? getSummaryRows([course]) : [];

    return (
        <aside className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-700">Schemaförhandsvisning</h3>

            {metadataRows.length > 0 ? (
                <dl className="mt-3 space-y-1 text-xs text-slate-500">
                    {metadataRows.map((row) => (
                        <div key={row.label} className="flex items-baseline justify-between gap-2">
                            <dt className="font-medium text-slate-600">{row.label}</dt>
                            <dd className="text-right text-slate-700">{row.value}</dd>
                        </div>
                    ))}
                </dl>
            ) : null}

            {courseRow ? (
                <>
                    <div className="mt-4 overflow-x-auto">
                        <table className="min-w-full divide-y divide-slate-200 text-xs">
                            <thead>
                                <tr className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                                    {COURSE_CSV_HEADER.map((header) => (
                                        <th key={header} scope="col" className="px-2 py-2 text-left font-semibold">
                                            {header}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                <tr className="bg-white text-slate-700">
                                    <td className="px-2 py-2 font-mono text-[11px]">{courseRow.code}</td>
                                    <td className="px-2 py-2">{courseRow.title}</td>
                                    <td className="px-2 py-2">{courseRow.credits || "–"}</td>
                                    <td className="px-2 py-2 uppercase">{courseRow.level || "–"}</td>
                                    <td className="px-2 py-2">{courseRow.term || "–"}</td>
                                    <td className="px-2 py-2">{courseRow.period || "–"}</td>
                                    <td className="px-2 py-2 whitespace-pre-wrap text-slate-500">
                                        {courseRow.notes || "–"}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    {summaryRows.length > 0 ? (
                        <div className="mt-4 overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-200 text-xs">
                                <thead>
                                    <tr className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                                        {SUMMARY_CSV_HEADER.map((header) => (
                                            <th key={header} scope="col" className="px-2 py-2 text-left font-semibold">
                                                {header}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {summaryRows.map((row) => (
                                        <tr key={`${row.term}-${row.period}`} className="bg-white text-slate-700">
                                            <td className="px-2 py-2">{row.term}</td>
                                            <td className="px-2 py-2">{row.period}</td>
                                            <td className="px-2 py-2">{row.credits}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : null}
                </>
            ) : (
                <p className="mt-4 text-xs text-slate-500">
                    Lägg till en kurs för att se hur den kommer presenteras i exportfilen.
                </p>
            )}
        </aside>
    );
}

export default SchedulePreviewPanel;
