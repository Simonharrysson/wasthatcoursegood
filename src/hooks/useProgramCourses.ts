import { useEffect, useState } from "react";
import { supabase } from "../supabase/client";
import type { DataState, ProgramCourse } from "../planner/types";
import { normalizeCode } from "../planner/utils";

const emptyState: DataState<ProgramCourse> = {
    items: [],
    loading: false,
    error: null,
};

export function useProgramCourses(programCode: string) {
    const [state, setState] = useState<DataState<ProgramCourse>>(emptyState);

    useEffect(() => {
        if (!programCode) {
            setState(emptyState);
            return;
        }
        let alive = true;
        (async () => {
            setState((prev) => ({ ...prev, loading: true }));
            const { data, error } = await supabase
                .from("program_master_courses")
                .select(
                    "id, program_code, course_code, swedish_name, english_name, credits, level, term, period, ecv, notes"
                )
                .eq("program_code", programCode)
                .order("term", { ascending: true })
                .order("period", { ascending: true })
                .order("course_code", { ascending: true });

            if (!alive) return;
            if (error) {
                console.error(error);
                setState({ items: [], loading: false, error: error.message });
            } else {
                const items: ProgramCourse[] = (data ?? []).map((row: any) => {
                    const rawCode = row.course_code ?? "";
                    return {
                        id: String(row.id ?? `${row.program_code}-${rawCode}`),
                        programCode: row.program_code,
                        courseCode: normalizeCode(String(rawCode)),
                        courseCodeRaw: String(rawCode ?? ""),
                        swedishName: row.swedish_name ?? null,
                        englishName: row.english_name ?? null,
                        credits: row.credits ?? null,
                        level: row.level ?? null,
                        term: row.term ?? null,
                        period: row.period ?? null,
                        ecv: row.ecv ?? null,
                        notes: row.notes ?? null,
                    };
                });
                setState({ items, loading: false, error: null });
            }
        })();

        return () => {
            alive = false;
        };
    }, [programCode]);

    return state;
}

export default useProgramCourses;
