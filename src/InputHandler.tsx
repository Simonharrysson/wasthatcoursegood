import { useState } from 'react';
import { supabase } from './supabase/client';

// Tweak this list as you like
const PROGRAM_OPTIONS = [
    'D (Datateknik)',
    'Y (Industriell ekonomi)',
    'I (Informationsteknologi)',
    'M (Maskinteknik)',
    'MedFak',
    'TekFak',
    'FilFak',
    'Other',
] as const;

function normalizeCode(code: string) {
    return code.trim().toUpperCase().replace(/\s+/g, '');
}

export default function InputHandler() {
    const [courseCode, setCourseCode] = useState('');
    const [selectedProgram, setSelectedProgram] = useState<string>(''); // dropdown value
    const [otherProgram, setOtherProgram] = useState('');               // shown when "Other"
    const [review, setReview] = useState('');
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        const c = normalizeCode(courseCode);
        const text = review.trim();

        // resolve program from dropdown
        const resolvedProgram =
            selectedProgram === 'Other'
                ? (otherProgram.trim() || null)
                : (selectedProgram || null);

        if (!c || text.length < 5) return;

        setLoading(true);
        const { error } = await supabase.from('reviews').insert({
            course_code: c,
            review: text,
            program: resolvedProgram, // saved as text or null
        });
        setLoading(false);

        if (error) {
            alert(error.message);
            return;
        }
        setReview('');
    }

    const showOther = selectedProgram === 'Other';

    return (
        <div className="max-w-xl mx-auto p-6 space-y-6">
            <h1 className="text-2xl font-bold">Was That Course Good?</h1>

            <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                    <label className="block text-sm font-medium">Course code</label>
                    <input
                        value={courseCode}
                        onChange={(e) => setCourseCode(e.target.value)}
                        placeholder="e.g. TDDE70"
                        className="w-full border rounded-md px-3 py-2"
                        required
                    />
                </div>

                <div>
                    <label className="block text-sm font-medium">Program</label>
                    <select
                        value={selectedProgram}
                        onChange={(e) => setSelectedProgram(e.target.value)}
                        className="w-full border rounded-md px-3 py-2"
                    >
                        <option value="">Select program</option>
                        {PROGRAM_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                                {opt}
                            </option>
                        ))}
                    </select>

                    {showOther && (
                        <input
                            value={otherProgram}
                            onChange={(e) => setOtherProgram(e.target.value)}
                            placeholder="Type your program"
                            className="mt-2 w-full border rounded-md px-3 py-2"
                        />
                    )}
                </div>

                <div>
                    <label className="block text-sm font-medium">Short review</label>
                    <textarea
                        value={review}
                        onChange={(e) => setReview(e.target.value)}
                        placeholder="Keep it short (5–500 chars)"
                        className="w-full border rounded-md px-3 py-2"
                        rows={4}
                        minLength={5}
                        maxLength={500}
                        required
                    />
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className="px-4 py-2 rounded-md border font-semibold disabled:opacity-50 hover:shadow-lg"
                >
                    {loading ? 'Submitting…' : 'Submit review'}
                </button>
            </form>
        </div>
    );
}
