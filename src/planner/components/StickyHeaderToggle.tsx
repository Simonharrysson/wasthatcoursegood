type StickyHeaderToggleProps = {
    checked: boolean;
    onChange: (value: boolean) => void;
};

export function StickyHeaderToggle({ checked, onChange }: StickyHeaderToggleProps) {
    return (
        <label className="inline-flex items-center gap-2 text-xs text-slate-600">
            <input
                type="checkbox"
                checked={checked}
                onChange={(event) => onChange(event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Fäst rubriken vid scroll</span>
        </label>
    );
}

export default StickyHeaderToggle;
