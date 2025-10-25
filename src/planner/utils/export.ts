import type { ProgramCourse } from "../types";

const CSV_HEADER = ["Kod", "Titel", "HP", "Nivå", "Termin", "Period", "Anteckningar"];
const SUMMARY_HEADER = ["Termin", "Period", "Totala HP"];

type ExportMetadata = {
    programCode?: string | null;
    programLabel?: string | null;
    masterProfile?: string | null;
    filename?: string;
};

function formatValue(value: string | number | null | undefined) {
    if (value == null) {
        return "";
    }
    const stringValue = typeof value === "number" ? value.toString() : value;
    const escaped = stringValue.replace(/"/g, '""');
    return `"${escaped}"`;
}

function formatRow(values: Array<string | number | null | undefined>) {
    return values.map((value) => formatValue(value ?? "")).join(",");
}

function buildMetadataSection({ programCode, programLabel, masterProfile }: ExportMetadata) {
    const rows: string[][] = [];

    if (programLabel || programCode) {
        rows.push(["Program", programLabel || programCode || ""]);
    }

    if (programCode) {
        rows.push(["Programkod", programCode]);
    }

    if (masterProfile) {
        rows.push(["Masterprofil", masterProfile]);
    }

    if (rows.length === 0) {
        return "";
    }

    return rows.map((row) => formatRow(row)).join("\r\n");
}

function buildCoursesSection(courses: ProgramCourse[]) {
    const rows = courses.map((course) => {
        const code = course.courseCodeRaw || course.courseCode;
        const title = course.englishName ?? course.swedishName ?? "Okänd titel";
        return formatRow([
            code,
            title,
            course.credits,
            course.level,
            course.term,
            course.period,
            course.notes,
        ]);
    });

    return [formatRow(CSV_HEADER), ...rows].join("\r\n");
}

type SummaryRow = {
    term: string;
    period: string;
    credits: number;
};

function buildSummarySection(courses: ProgramCourse[]) {
    const summaryMap = new Map<string, SummaryRow>();

    for (const course of courses) {
        const term = course.term || "Okänd termin";
        const period = course.period || "Okänd period";
        const key = `${term}__${period}`;
        const credits = typeof course.credits === "number" ? course.credits : 0;

        if (!summaryMap.has(key)) {
            summaryMap.set(key, { term, period, credits: 0 });
        }

        const entry = summaryMap.get(key)!;
        entry.credits += credits;
    }

    if (summaryMap.size === 0) {
        return "";
    }

    const rows = Array.from(summaryMap.values())
        .sort((a, b) => {
            if (a.term === b.term) {
                return a.period.localeCompare(b.period, "sv");
            }
            return a.term.localeCompare(b.term, "sv");
        })
        .map((row) => formatRow([row.term, row.period, row.credits]));

    return [formatRow(SUMMARY_HEADER), ...rows].join("\r\n");
}

export function exportPlannedCoursesToCsv(
    courses: ProgramCourse[],
    { filename = "planerade-kurser.csv", ...metadata }: ExportMetadata = {}
) {
    if (typeof window === "undefined") {
        return;
    }

    const sections = [buildMetadataSection(metadata), buildCoursesSection(courses), buildSummarySection(courses)]
        .filter((section) => section.trim().length > 0)
        .join("\r\n\r\n");

    const csvContent = `\ufeff${sections}`;

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", filename);
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
}
