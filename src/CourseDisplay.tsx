// src/components/CourseDisplay.tsx
import { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase/client';

type Review = {
    id: string;
    course_code: string;
    review: string;
    created_at: string;
    program: string | null;
};

type VoteCounts = Record<string, { up: number; down: number }>;

function normalizeCode(s: string) {
    return s.trim().toUpperCase().replace(/\s+/g, '');
}

function getOrCreateClientId(): string {
    let v = localStorage.getItem('wtcg_client_id');
    if (!v) {
        v = crypto.randomUUID();
        localStorage.setItem('wtcg_client_id', v);
    }
    return v;
}

export default function CourseDisplay() {
    const [search, setSearch] = useState('');
    const normSearch = useMemo(() => normalizeCode(search), [search]);

    const [page, setPage] = useState(1);
    const pageSize = 10;

    const [reviews, setReviews] = useState<Review[]>([]);
    const [total, setTotal] = useState(0);
    const [votes, setVotes] = useState<VoteCounts>({});
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    async function fetchReviews() {
        setLoading(true);
        setErrorMsg(null);

        const from = (page - 1) * pageSize;
        const to = from + pageSize - 1;

        let query = supabase
            .from('reviews')
            .select('*', { count: 'exact' })
            .order('created_at', { ascending: false })
            .range(from, to);

        if (normSearch) {
            query = query.ilike('course_code', `%${normSearch}%`);
        }

        const { data, error, count } = await query;
        setLoading(false);

        if (error) {
            setErrorMsg(error.message);
            setReviews([]);
            setTotal(0);
            return;
        }
        setReviews((data ?? []) as Review[]);
        setTotal(count ?? 0);

        const ids = (data ?? []).map((r) => r.id);
        if (ids.length) await fetchVoteCounts(ids);
        else setVotes({});
    }

    async function fetchVoteCounts(ids: string[]) {
        const { data, error } = await supabase
            .from('review_votes')
            .select('review_id, vote')
            .in('review_id', ids);
        if (error) return;

        const map: VoteCounts = {};
        for (const row of data as any[]) {
            const id = row.review_id as string;
            const v = row.vote as number;
            map[id] ??= { up: 0, down: 0 };
            if (v === 1) map[id].up++;
            else if (v === -1) map[id].down++;
        }
        setVotes(map);
    }

    useEffect(() => {
        void fetchReviews();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, normSearch]);

    // Realtime refresh on any change
    useEffect(() => {
        const ch1 = supabase
            .channel('realtime-reviews')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'reviews' }, () =>
                fetchReviews()
            )
            .subscribe();

        const ch2 = supabase
            .channel('realtime-votes')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'review_votes' }, () =>
                fetchReviews()
            )
            .subscribe();

        return () => {
            supabase.removeChannel(ch1);
            supabase.removeChannel(ch2);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, normSearch]);

    async function handleVote(reviewId: string, dir: 1 | -1) {
        const clientId = getOrCreateClientId();

        // Optimistic UI
        setVotes((prev) => {
            const cur = prev[reviewId] ?? { up: 0, down: 0 };
            const next = { ...prev };
            if (dir === 1) next[reviewId] = { up: cur.up + 1, down: cur.down };
            else next[reviewId] = { up: cur.up, down: cur.down + 1 };
            return next;
        });

        // Upsert: one row per (review_id, client_id). Change vote by updating value.
        const { error } = await supabase.from('review_votes').upsert({
            review_id: reviewId,
            client_id: clientId,
            vote: dir,
        });
        if (error) {
            alert(error.message);
            // refresh counts to recover optimistic drift
            const ids = reviews.map((r) => r.id);
            await fetchVoteCounts(ids);
        }
    }

    async function handleReport(reviewId: string) {
        const clientId = getOrCreateClientId();
        const reason = prompt('Why are you reporting this review? (optional)');
        const { error } = await supabase.from('review_reports').insert({
            review_id: reviewId,
            reason: reason || null,
            client_id: clientId,
        });
        if (error) alert(error.message);
        else alert('Thanks — report submitted.');
    }

    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    return (
        <section>
            <h2 className="text-lg font-semibold">Course Reviews</h2>

            <div className="mt-3 mb-4">
                <label className="block text-sm font-medium">Filter by course code</label>
                <input
                    value={search}
                    onChange={(e) => {
                        setPage(1);
                        setSearch(e.target.value);
                    }}
                    placeholder="e.g. TDDE70 or TD"
                    className="w-full border rounded-md px-3 py-2"
                />
                {normSearch && (
                    <p className="text-xs text-gray-500 mt-1">Filtering for: {normSearch}</p>
                )}
            </div>

            {errorMsg && <p className="text-sm text-red-600 mt-2">Error: {errorMsg}</p>}

            {loading ? (
                <p className="text-sm text-gray-600 mt-2">Loading…</p>
            ) : reviews.length === 0 ? (
                <p className="text-sm text-gray-600 mt-2">No reviews found.</p>
            ) : (
                <ul className="space-y-3 mt-3">
                    {reviews.map((r) => (
                        <li key={r.id} className="border rounded-md p-3">
                            <div className="text-xs text-gray-500 flex items-center gap-2">
                                <span className="font-medium">{r.course_code}</span>
                                {r.program ? <span className="opacity-70">({r.program})</span> : null}
                                <span>•</span>
                                <span>{new Date(r.created_at).toLocaleString()}</span>
                            </div>

                            <p className="mt-1">{r.review}</p>

                            <div className="mt-2 flex items-center gap-4">
                                <button
                                    onClick={() => handleVote(r.id, 1)}
                                    className="text-sm border rounded px-2 py-1"
                                    aria-label="Thumbs up"
                                >
                                    👍 {votes[r.id]?.up ?? 0}
                                </button>
                                <button
                                    onClick={() => handleVote(r.id, -1)}
                                    className="text-sm border rounded px-2 py-1"
                                    aria-label="Thumbs down"
                                >
                                    👎 {votes[r.id]?.down ?? 0}
                                </button>
                                <button
                                    onClick={() => handleReport(r.id)}
                                    className="ml-auto text-sm text-red-700 hover:underline"
                                >
                                    Report
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {/* Pagination */}
            <div className="mt-6 flex items-center justify-between">
                <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="border rounded px-3 py-1 disabled:opacity-50"
                >
                    Prev
                </button>
                <p className="text-sm">
                    Page {page} / {totalPages} ({total} reviews)
                </p>
                <button
                    onClick={() => setPage((p) => (p < totalPages ? p + 1 : p))}
                    disabled={page >= totalPages}
                    className="border rounded px-3 py-1 disabled:opacity-50"
                >
                    Next
                </button>
            </div>
        </section>
    );
}
