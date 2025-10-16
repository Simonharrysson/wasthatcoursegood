import type { ProgramOption } from "../types";

type ProgramSelectorProps = {
    value: string;
    options: ProgramOption[];
    loading: boolean;
    error: string | null;
    onChange: (value: string) => void;
};

export function ProgramSelector({ value, options, loading, error, onChange }: ProgramSelectorProps) {
    return (
        <label className="flex w-full min-w-0 flex-col gap-2 text-sm text-slate-700">
            <span className="font-medium">Vilket program läser du?</span>
            <select
                value={value}
                onChange={(event) => onChange(event.target.value)}
                disabled={loading}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
            >
                <option value="">{loading ? "Laddar..." : "Välj program"}</option>
                {options.map((option) => (
                    <option key={option.code} value={option.code}>
                        {option.label}
                    </option>
                ))}
            </select>
            {error ? (
                <span className="text-xs text-red-600">Kunde inte ladda program: {error}</span>
            ) : null}
        </label>
    );
}

export default ProgramSelector;
