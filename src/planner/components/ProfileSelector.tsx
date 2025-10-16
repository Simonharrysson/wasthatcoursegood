type ProfileSelectorProps = {
    value: string;
    options: string[];
    loading: boolean;
    disabled: boolean;
    onChange: (value: string) => void;
};

export function ProfileSelector({ value, options, loading, disabled, onChange }: ProfileSelectorProps) {
    const isDisabled = disabled || options.length === 0;
    const placeholder = loading ? "Laddar..." : disabled ? "Välj program först" : "Välj masterprofil";

    return (
        <label className="flex w-full min-w-0 flex-col gap-2 text-sm text-slate-700">
            <span className="font-medium">Vilken masterprofil vill du läsa?</span>
            <select
                value={value}
                onChange={(event) => onChange(event.target.value)}
                disabled={isDisabled}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
            >
                <option value="">{placeholder}</option>
                {options.map((name) => (
                    <option key={name} value={name}>
                        {name}
                    </option>
                ))}
            </select>
            {!loading && !disabled && options.length === 0 ? (
                <span className="text-xs text-slate-500">
                    Inga masterprofiler registrerade för detta program ännu.
                </span>
            ) : null}
        </label>
    );
}

export default ProfileSelector;
