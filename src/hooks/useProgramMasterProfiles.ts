import { useEffect, useState } from "react";
import { supabase } from "../supabase/client";
import type { DataState, ProgramProfileRow } from "../planner/types";
import { normalizeCode } from "../planner/utils";

export function useProgramMasterProfiles() {
    const [state, setState] = useState<DataState<ProgramProfileRow>>({
        items: [],
        loading: true,
        error: null,
    });

    useEffect(() => {
        let alive = true;
        (async () => {
            setState((prev) => ({ ...prev, loading: true }));
            const { data, error } = await supabase
                .from("program_master_profiles")
                .select(
                    "id, program_code, profile_code, profile_name, req_profile_hp, req_advanced_hp, required_courses, notes"
                )
                .order("program_code", { ascending: true })
                .order("profile_name", { ascending: true });

            if (!alive) return;
            if (error) {
                console.error(error);
                setState({ items: [], loading: false, error: error.message });
            } else {
                const normalized = (data ?? []).map((row: any) => ({
                    id: String(row.id),
                    program_code: row.program_code,
                    profile_code: row.profile_code ?? null,
                    profile_name: row.profile_name ?? "Profil saknas",
                    req_profile_hp: row.req_profile_hp ?? null,
                    req_advanced_hp: row.req_advanced_hp ?? null,
                    required_courses: Array.isArray(row.required_courses)
                        ? row.required_courses.map((code: string) => normalizeCode(code))
                        : null,
                    notes: row.notes ?? null,
                }));
                setState({ items: normalized, loading: false, error: null });
            }
        })();

        return () => {
            alive = false;
        };
    }, []);

    return state;
}
