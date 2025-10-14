import { useEffect, useState } from "react";
import { supabase } from "../supabase/client";
import type { Course, DataState } from "../planner/types";

export function useMasterCourses() {
    const [state, setState] = useState<DataState<Course>>({
        items: [],
        loading: true,
        error: null,
    });

    useEffect(() => {
        let alive = true;
        (async () => {
            setState((prev) => ({ ...prev, loading: true }));
            const { data, error } = await supabase
                .from("v_master_courses")
                .select("*")
                .order("term_no", { ascending: true })
                .order("period", { ascending: true })
                .order("course_code", { ascending: true });

            if (!alive) return;
            if (error) {
                console.error(error);
                setState({ items: [], loading: false, error: error.message });
            } else {
                setState({ items: (data ?? []) as Course[], loading: false, error: null });
            }
        })();

        return () => {
            alive = false;
        };
    }, []);

    return state;
}
