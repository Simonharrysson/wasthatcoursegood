import type { ProgramCourse } from "../types";

const CSV_HEADER = ["Kod", "Titel", "HP", "Nivå", "Termin", "Period", "Anteckningar"];

function formatValue(value: string | number | null | undefined) {
    if (value == null) {
        return "";
    }
    const stringValue = typeof value === "number" ? value.toString() : value;
    const escaped = stringValue.replace(/"/g, '""');
    return `"${escaped}"`;
}

export function exportPlannedCoursesToCsv(courses: ProgramCourse[], filename = "planerade-kurser.csv") {
    if (typeof window === "undefined") {
        return;
    }

    const rows = courses.map((course) => {
        const code = course.courseCodeRaw || course.courseCode;
        const title = course.englishName ?? course.swedishName ?? "Okänd titel";
        return [
            formatValue(code),
            formatValue(title),
            formatValue(course.credits),
            formatValue(course.level),
            formatValue(course.term),
            formatValue(course.period),
            formatValue(course.notes),
        ].join(",");
    });

    const csvBody = [CSV_HEADER.map((header) => formatValue(header)).join(","), ...rows].join("\r\n");
    const csvContent = `\ufeff${csvBody}`;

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
