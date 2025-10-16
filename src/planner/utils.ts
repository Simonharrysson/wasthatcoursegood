import type {
    ProgramCourse,
    ProgramOption,
    ProgramProfileRow,
    RequirementProfile,
    RequirementSummary,
} from "./types";
import { PROGRAM_LABELS, DEFAULT_PROGRAM_LABEL_FALLBACK } from "./types";

export function normalizeCode(value: string) {
    return value.trim().toUpperCase().replace(/\s+/g, "");
}

export function toNumber(value: number | string | null | undefined) {
    if (value == null) return 0;
    if (typeof value === "number") return Number.isFinite(value) ? value : 0;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
}

export function isAdvancedLevel(level: string | null | undefined) {
    if (!level) return false;
    const upper = level.toUpperCase();
    return /^A/.test(upper) || upper.includes("ADV");
}

export function isAdvancedCourse(course: ProgramCourse) {
    const level = course.level ?? "";
    if (!level) return false;
    const upper = level.toUpperCase();
    return /^A/.test(upper) || upper.includes("ADV");
}

export function isThesisCourse(course: ProgramCourse) {
    const code = course.courseCode?.toUpperCase() ?? "";
    if (code.startsWith("TQ")) return true;
    const text = `${course.swedishName ?? ""} ${course.englishName ?? ""}`.toLowerCase();
    return text.includes("examensarbete") || text.includes("thesis");
}

export function getProgramLabel(code: string | null | undefined) {
    if (!code) return DEFAULT_PROGRAM_LABEL_FALLBACK;
    return PROGRAM_LABELS[code] ?? code;
}

export function buildProgramOptions(masterProfiles: ProgramProfileRow[]): ProgramOption[] {
    const seen = new Set<string>();
    const options: ProgramOption[] = [];
    for (const row of masterProfiles) {
        if (!row.program_code || seen.has(row.program_code)) continue;
        seen.add(row.program_code);
        options.push({ code: row.program_code, label: getProgramLabel(row.program_code) });
    }
    return options.sort((a, b) => a.label.localeCompare(b.label, "sv"));
}

export function buildProfileOptions(masterProfiles: ProgramProfileRow[], programCode: string | null | undefined) {
    if (!programCode) return [];
    const seen = new Set<string>();
    return masterProfiles
        .filter((row) => row.program_code === programCode)
        .map((row) => row.profile_name)
        .filter((name): name is string => {
            if (!name || seen.has(name)) return false;
            seen.add(name);
            return true;
        })
        .sort((a, b) => a.localeCompare(b, "sv"));
}

export function mapProfileRowToRequirement(row: ProgramProfileRow): RequirementProfile {
    return {
        id: row.id,
        profileLabel: row.profile_name,
        reqProfileHp: row.req_profile_hp,
        reqAdvancedHp: row.req_advanced_hp,
        reqCodes: row.required_courses,
        notes: row.notes,
    };
}

export function summarizeRequirements(
    requirements: RequirementProfile[],
    plannedCourses: ProgramCourse[]
): RequirementSummary[] {
    if (requirements.length === 0) return [];

    const completedProfileHp = plannedCourses.reduce((sum, course) => {
        if (isThesisCourse(course)) {
            return sum;
        }
        return sum + toNumber(course.credits);
    }, 0);
    const completedAdvancedHp = plannedCourses.reduce(
        (sum, course) => {
            if (isThesisCourse(course)) {
                return sum;
            }
            return sum + (isAdvancedCourse(course) ? toNumber(course.credits) : 0);
        },
        0
    );
    const plannedCodeSet = new Set(plannedCourses.map((course) => course.courseCode));

    return requirements.map((profile) => {
        const requiredCodes = profile.reqCodes?.map((code) => normalizeCode(code)) ?? [];
        const missingCodes = requiredCodes.filter((code) => !plannedCodeSet.has(code));
        return {
            ...profile,
            completedProfileHp,
            completedAdvancedHp,
            missingCodes,
        };
    });
}
