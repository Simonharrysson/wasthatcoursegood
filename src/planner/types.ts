export type Course = {
    id: number | string;
    course_code: string;
    title: string;
    credits?: number | null;
    ai_hp?: number | null;
    method_hp?: number | null;
    is_project?: boolean | null;
    category?: string | null;
    level?: string | null;
};

export type ProgramProfileRow = {
    id: string;
    program_code: string;
    profile_code: string | null;
    profile_name: string;
    req_profile_hp: number | null;
    req_advanced_hp: number | null;
    required_courses: string[] | null;
    notes: string | null;
};

export type ProgramCourse = {
    id: string;
    programCode: string;
    courseCode: string;
    courseCodeRaw: string;
    swedishName: string | null;
    englishName: string | null;
    credits: number | null;
    level: string | null;
    term: string | null;
    period: string | null;
    ecv: string | null;
    notes: string | null;
};

export type RequirementProfile = {
    id: string;
    profileLabel: string;
    reqProfileHp: number | null;
    reqAdvancedHp: number | null;
    reqCodes: string[] | null;
    notes: string | null;
};

export type RequirementSummary = RequirementProfile & {
    completedProfileHp: number;
    completedAdvancedHp: number;
    missingCodes: string[];
};

export type DataState<T> = {
    items: T[];
    loading: boolean;
    error: string | null;
};

export type ProgramOption = {
    code: string;
    label: string;
};

export const LOCAL_STORAGE_KEYS = {
    programCode: "planner_program_code",
    profileName: "planner_profile_name",
    plannedCodes: "planner_codes",
    stickyHeader: "planner_sticky_header",
} as const;

export const PROGRAM_LABELS: Record<string, string> = {
    "6CITE": "Civilingenjör i informationsteknologi",
    "6CIII": "Civilingenjör i industriell ekonomi",
    "6CEMM": "Civilingenjör i energi – miljö – management",
    "6CMMM": "Civilingenjör i maskinteknik",
    "6CDDD": "Civilingenjör i datateknik",
    "6CMJU": "Civilingenjör i mjukvaruteknik",
    "6CMEN": "Civilingenjör i medieteknik",
    "6CDPU": "Civilingenjör i design- och produktutveckling",
    "6CTBI": "Civilingenjör i teknisk biologi",
    "6CYYY": "Civilingenjör i teknisk fysik och elektroteknik",
    "6CKEB": "Civilingenjör i kemisk biologi",
    "6CTMA": "Civilingenjör i teknisk matematik",
    "6CMED": "Civilingenjör i medicinsk teknik",
    "6CIEN": "Civilingenjör i elektronikdesign",
    "6CIEI": "Civilingenjör i industriell ekonomi – internationell",
    "6CYYI": "Civilingenjör i internationell teknisk fysik och elektroteknik",
};

export const DEFAULT_PROGRAM_LABEL_FALLBACK = "Program saknas";
