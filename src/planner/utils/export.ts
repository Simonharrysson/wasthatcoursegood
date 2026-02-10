import type { ProgramCourse } from "../types";

const TERM_YEAR_OFFSET = 3;
const TERM_PATTERN = /\b(HT|VT)\s*(\d{2,4})\b/i;

export const COURSE_CSV_HEADER = ["Kod", "Titel", "HP", "Nivå", "Termin", "Period", "Anteckningar"] as const;
export const SUMMARY_CSV_HEADER = ["Termin", "Period", "Totala HP"] as const;

export type ExportMetadata = {
    programCode?: string | null;
    programLabel?: string | null;
    masterProfile?: string | null;
    filename?: string;
};

export type MetadataRow = {
    label: string;
    value: string;
};

export type CourseRow = {
    code: string;
    title: string;
    credits: string;
    level: string;
    term: string;
    period: string;
    notes: string;
};

export type SummaryRow = {
    term: string;
    period: string;
    credits: number;
};

export type NormalizedCourseTerm = {
    season: "HT" | "VT";
    year: number;
    originalYear: number;
    formatted: string;
};

function parseYear(raw: string) {
    if (raw.length === 2) {
        return 2000 + Number.parseInt(raw, 10);
    }
    return Number.parseInt(raw, 10);
}

export function normalizeCourseTerm(term: string | null | undefined): NormalizedCourseTerm | null {
    if (!term) {
        return null;
    }

    const match = term.match(TERM_PATTERN);
    if (!match) {
        return null;
    }

    const season = match[1].toUpperCase() as "HT" | "VT";
    const originalYear = parseYear(match[2]);
    if (Number.isNaN(originalYear)) {
        return null;
    }

    const normalizedYear = originalYear - TERM_YEAR_OFFSET;
    return {
        season,
        year: normalizedYear,
        originalYear,
        formatted: `${season}${normalizedYear}`,
    };
}

function formatValue(value: string | number | null | undefined) {
    if (value == null) {
        return "";
    }
    const stringValue = typeof value === "number" ? value.toString() : value;
    const escaped = stringValue.replace(/"/g, '""');
    return `"${escaped}"`;
}

function formatRow(values: ReadonlyArray<string | number | null | undefined>) {
    return values.map((value) => formatValue(value ?? "")).join(",");
}

export function getMetadataRows({ programCode, programLabel, masterProfile }: ExportMetadata): MetadataRow[] {
    const rows: MetadataRow[] = [];

    if (programLabel || programCode) {
        rows.push({ label: "Program", value: programLabel || programCode || "" });
    }

    if (programCode) {
        rows.push({ label: "Programkod", value: programCode });
    }

    if (masterProfile) {
        rows.push({ label: "Masterprofil", value: masterProfile });
    }

    return rows;
}

export function getCourseRows(courses: ProgramCourse[]): CourseRow[] {
    return courses.map((course) => {
        const code = course.courseCodeRaw || course.courseCode;
        const title = course.englishName ?? course.swedishName ?? "Okänd titel";
        const normalizedTerm = normalizeCourseTerm(course.term);
        const term = normalizedTerm?.formatted ?? course.term ?? "";

        return {
            code,
            title,
            credits: course.credits != null ? String(course.credits) : "",
            level: course.level ?? "",
            term,
            period: course.period ?? "",
            notes: course.notes ?? "",
        };
    });
}

export function getSummaryRows(courses: ProgramCourse[]): SummaryRow[] {
    const summaryMap = new Map<string, SummaryRow>();

    for (const course of courses) {
        const normalizedTerm = normalizeCourseTerm(course.term);
        const term = normalizedTerm?.formatted || course.term || "Okänd termin";
        const period = course.period || "Okänd period";
        const key = `${term}__${period}`;
        const credits = typeof course.credits === "number" ? course.credits : 0;

        if (!summaryMap.has(key)) {
            summaryMap.set(key, { term, period, credits: 0 });
        }

        const entry = summaryMap.get(key)!;
        entry.credits += credits;
    }

    return Array.from(summaryMap.values())
        .sort((a, b) => {
            if (a.term === b.term) {
                return a.period.localeCompare(b.period, "sv");
            }
            return a.term.localeCompare(b.term, "sv");
        });
}

export function exportPlannedCoursesToCsv(
    courses: ProgramCourse[],
    { filename = "planerade-kurser.csv", ...metadata }: ExportMetadata = {}
) {
    if (typeof window === "undefined") {
        return;
    }

    const metadataSection = getMetadataRows(metadata)
        .map((row) => formatRow([row.label, row.value]))
        .join("\r\n");

    const courseSection = [
        formatRow(COURSE_CSV_HEADER),
        ...getCourseRows(courses).map((row) =>
            formatRow([row.code, row.title, row.credits, row.level, row.term, row.period, row.notes])
        ),
    ]
        .filter((row) => row.trim().length > 0)
        .join("\r\n");

    const summaryRows = getSummaryRows(courses).map((row) => formatRow([row.term, row.period, row.credits]));
    const summarySection = summaryRows.length
        ? [formatRow(SUMMARY_CSV_HEADER), ...summaryRows]
              .filter((row) => row.trim().length > 0)
              .join("\r\n")
        : "";

    const sections = [metadataSection, courseSection, summarySection]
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
