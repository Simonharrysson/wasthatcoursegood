// src/components/MasterPlanner.tsx
import { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase/client';

type Row = {
    id: number;
    term_no: number;
    semester: string;
    period: number;
    course_code: string;
    title: string;
    credits: number;
    star_mark: boolean;
    level: string;
    block: string | null;
    ecv: 'O' | 'V';
    prelim: boolean;
    specialization: string | null;
    is_advanced: boolean;
    is_obligatory: boolean;
    in_profile: boolean;
};

function hp(sum: number) {
    return `${sum} hp`;
}

export default function MasterPlanner() {
    const [loading, setLoading] = useState(true);
    const [rows, setRows] = useState<Row[]>([]);
    const [specializationFilter, setSpecializationFilter] = useState<'ALL' | 'AI'>('AI'); // default to AI profile
    const [selected, setSelected] = useState<Set<string>>(() => new Set());

    // Load master-year courses
    useEffect(() => {
        let alive = true;
        (async () => {
            setLoading(true);
            const { data, error } = await supabase
                .from('v_master_courses')
                .select('*')
                .order('term_no', { ascending: true })
                .order('period', { ascending: true })
                .order('course_code', { ascending: true });

            if (!alive) return;
            setLoading(false);
            if (error) {
                console.error(error);
                setRows([]);
                return;
            }
            setRows((data ?? []) as Row[]);
        })();
        return () => { alive = false; };
    }, []);

    const filtered = useMemo(() => {
        if (specializationFilter === 'AI') {
            // Show all master courses but visually mark “in profile”,
            // OR show only in-profile? Choose one. Here: show ALL but sort in-profile first.
            const sorted = [...rows].sort((a, b) => Number(b.in_profile) - Number(a.in_profile));
            return sorted;
        }
        return rows;
    }, [rows, specializationFilter]);

    // Metrics for validation
    const metrics = useMemo(() => {
        let totalAdvanced = 0;
        let totalProfile = 0;
        const obligatory = filtered.filter(r => r.is_obligatory);
        const missingOblig = new Set<string>();

        // gather selected set for quick check
        const sel = selected;

        // sum hp
        for (const r of rows) {
            if (sel.has(r.course_code)) {
                if (r.is_advanced) totalAdvanced += r.credits;
                if (r.in_profile) totalProfile += r.credits;
            }
        }

        // obligatory check (only master terms)
        for (const r of obligatory) {
            if (!sel.has(r.course_code)) missingOblig.add(r.course_code);
        }

        return {
            totalAdvanced,
            totalProfile,
            missingOblig: Array.from(missingOblig),
            passAdvanced: totalAdvanced >= 30,
            passProfile: totalProfile >= 36,
            passObligatory: missingOblig.size === 0,
        };
    }, [rows, filtered, selected]);

    function toggle(code: string) {
        setSelected(prev => {
            const next = new Set(prev);
            if (next.has(code)) next.delete(code);
            else next.add(code);
            return next;
        });
    }

    return (
        <section className="max-w-5xl mx-auto p-6 space-y-6">
            <h1 className="text-2xl font-bold">Master Planner — Datateknik</h1>

            {/* Controls */}
            <div className="flex flex-wrap gap-3 items-center">
                <label className="text-sm font-medium">Specialisering:</label>
                <select
                    value={specializationFilter}
                    onChange={(e) => setSpecializationFilter(e.target.value as 'ALL' | 'AI')}
                    className="border rounded-md px-3 py-2"
                >
                    <option value="AI">AI och maskininlärning</option>
                    <option value="ALL">Visa alla masterkurser</option>
                </select>

                <button
                    onClick={() => setSelected(new Set())}
                    className="ml-auto text-sm border rounded-md px-3 py-1"
                >
                    Rensa val
                </button>
            </div>

            {/* Validation summary */}
            <div className="grid sm:grid-cols-3 gap-3">
                <RuleCard
                    ok={metrics.passProfile}
                    title="Hp inom profilen (minst 36 hp)"
                    value={hp(metrics.totalProfile)}
                />
                <RuleCard
                    ok={metrics.passAdvanced}
                    title="Avancerad nivå (minst 30 hp)"
                    value={hp(metrics.totalAdvanced)}
                />
                <RuleCard
                    ok={metrics.passObligatory}
                    title="Alla obligatoriska"
                    value={
                        metrics.passObligatory
                            ? 'OK'
                            : `Saknar: ${metrics.missingOblig.join(', ')}`
                    }
                />
            </div>

            {/* Courses list */}
            {loading ? (
                <p>Laddar…</p>
            ) : (
                <div className="space-y-5">
                    {[...new Set(filtered.map(r => r.term_no))].map(term => {
                        const byTerm = filtered.filter(r => r.term_no === term);
                        return (
                            <div key={term} className="space-y-2">
                                <h2 className="text-lg font-semibold">Termin {term}</h2>
                                <div className="grid md:grid-cols-2 gap-3">
                                    {byTerm.map(r => {
                                        const selectedFlag = selected.has(r.course_code);
                                        return (
                                            <button
                                                type="button"
                                                key={`${r.course_code}-${r.period}`}
                                                onClick={() => toggle(r.course_code)}
                                                className={`text-left border rounded-lg p-3 hover:shadow-sm transition
                          ${selectedFlag ? 'ring-2 ring-blue-500 bg-blue-50' : ''}`}
                                            >
                                                <div className="flex items-center justify-between gap-3">
                                                    <div className="font-mono font-semibold">{r.course_code}</div>
                                                    <div className="text-sm">{r.credits} hp</div>
                                                </div>
                                                <div className="text-sm">{r.title}</div>
                                                <div className="mt-1 flex flex-wrap gap-2 text-xs">
                                                    {r.is_obligatory && <Badge color="red">Obligatorisk</Badge>}
                                                    {r.in_profile && <Badge color="green">Profil: AI/ML</Badge>}
                                                    {r.is_advanced && <Badge color="indigo">Avancerad (A*)</Badge>}
                                                    {r.block && <Badge color="gray">Block {r.block}</Badge>}
                                                    <Badge color="gray">P{r.period}</Badge>
                                                    <Badge color="gray">{r.semester}</Badge>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}

function RuleCard({ ok, title, value }: { ok: boolean; title: string; value: string; }) {
    return (
        <div className={`border rounded-lg p-3 ${ok ? 'border-green-400' : 'border-amber-400'}`}>
            <div className="text-sm">{title}</div>
            <div className="text-lg font-semibold">{value}</div>
            <div className={`text-xs ${ok ? 'text-green-700' : 'text-amber-700'}`}>
                {ok ? '✅ Uppfyllt' : '❌ Inte uppfyllt'}
            </div>
        </div>
    );
}

function Badge({ children, color }: { children: React.ReactNode; color: 'red' | 'green' | 'indigo' | 'gray' }) {
    const c = {
        red: 'bg-red-100 text-red-800',
        green: 'bg-green-100 text-green-800',
        indigo: 'bg-indigo-100 text-indigo-800',
        gray: 'bg-gray-100 text-gray-800',
    }[color];
    return <span className={`px-2 py-0.5 rounded-full ${c}`}>{children}</span>;
}
