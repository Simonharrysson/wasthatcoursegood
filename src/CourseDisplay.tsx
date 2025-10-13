import { useEffect, useMemo, useState } from 'react';
import { useCourseReviews } from './hooks/useCourseReviews';

export default function CourseDisplay() {
    const {
        state: {
            courseCodes,
            selectedCode,
            reviews,
            votes,
            loadingCodes,
            loadingReviews,
            errorMsg,
        },
        actions: { setActiveCourse, refreshSelected, vote, report },
    } = useCourseReviews();

    const [query, setQuery] = useState('');

    const filteredCodes = useMemo(() => {
        const q = query.trim().toUpperCase();
        if (!q) return courseCodes;
        return courseCodes.filter((c) => c.toUpperCase().includes(q));
    }, [courseCodes, query]);

    // Press Enter to select first filtered code
    useEffect(() => {
        function onKey(e: KeyboardEvent) {
            if (e.key === 'Enter' && filteredCodes.length > 0) {
                setActiveCourse(filteredCodes[0]);
            }
        }
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [filteredCodes, setActiveCourse]);

    return (
        <section className="space-y-6 mt-6">
            <div>
                <p className="text-xs text-gray-500 mt-1">
                    {query ? `Showing ${filteredCodes.length} of ${courseCodes.length}` : 'Choose a course:'}
                </p>

                <input
                    id="courseFilter"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Type to filter"
                    className="full-w border rounded-md px-3 py-1 my-2"
                    autoComplete="off"
                />

                {errorMsg && <p className="text-sm text-red-600 mt-2">Error: {errorMsg}</p>}

                {loadingCodes ? (
                    <p className="text-sm text-gray-600">Loading courses…</p>
                ) : courseCodes.length === 0 ? (
                    <p className="text-sm text-gray-600">No courses found.</p>
                ) : filteredCodes.length === 0 ? (
                    <p className="text-sm text-gray-600 mt-2">No matches for “{query}”.</p>
                ) : (
                    <div className="flex overflow-x-auto gap-2 mt-2 pb-1">
                        {filteredCodes.map((code) => {
                            const active = selectedCode === code;
                            return (
                                <button
                                    key={code}
                                    onClick={() => setActiveCourse(code)}
                                    className={[
                                        'px-4 py-2 rounded-full border text-sm min-w-[90px]',
                                        'flex items-center justify-center shrink-0',
                                        active ? 'bg-black text-white border-black' : 'bg-white text-black',
                                    ].join(' ')}
                                    aria-pressed={active}
                                >
                                    {code}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Reviews */}
            <div>
                <div className="flex items-baseline gap-2">
                    <h3 className="text-base font-semibold">
                        {selectedCode ? `Reviews for ${selectedCode}` : 'Reviews'}
                    </h3>
                    {selectedCode && (
                        <button onClick={refreshSelected} className="ml-auto text-xs underline">
                            Refresh
                        </button>
                    )}
                </div>

                {loadingReviews ? (
                    <p className="text-sm text-gray-600 mt-2">Loading reviews…</p>
                ) : !selectedCode ? (
                    <p className="text-sm text-gray-600 mt-2">Pick a course above.</p>
                ) : reviews.length === 0 ? (
                    <p className="text-sm text-gray-600 mt-2">No reviews yet for {selectedCode}.</p>
                ) : (
                    <ul className="space-y-3 mt-3">
                        {reviews.map((r) => (
                            <li key={r.id} className="border rounded-md p-3">
                                <div className="text-xs text-gray-500 flex items-center gap-2">
                                    <span className="font-medium">{r.course_code}</span>
                                    {r.program ? <span className="opacity-70">{r.program}</span> : null}
                                    <span>•</span>
                                    <span>{new Date(r.created_at).getFullYear()}</span>
                                </div>

                                <p className="mt-1">{r.review}</p>

                                <div className="mt-2 flex items-center gap-4">
                                    <button
                                        onClick={() => vote(r.id, 1)}
                                        className="text-sm border rounded px-2 py-1"
                                        aria-label="Thumbs up"
                                    >
                                        👍 {(votes[r.id]?.up ?? 0)}
                                    </button>
                                    <button
                                        onClick={() => vote(r.id, -1)}
                                        className="text-sm border rounded px-2 py-1"
                                        aria-label="Thumbs down"
                                    >
                                        👎 {(votes[r.id]?.down ?? 0)}
                                    </button>

                                    <button
                                        onClick={() => report(r.id)}
                                        className="ml-auto text-sm text-red-700 hover:underline"
                                    >
                                        Report
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </section>
    );
}
