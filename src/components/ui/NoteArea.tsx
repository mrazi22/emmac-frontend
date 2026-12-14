
type NoteAreaProps = {
    label: string;
    value: string;
    onChange?: (v: string) => void;
    readOnly?: boolean;
    placeholder?: string;
};

export default function NoteArea({
                                     label,
                                     value,
                                     onChange,
                                     readOnly = false,
                                     placeholder,
                                 }: NoteAreaProps) {
    return (
        <div className="space-y-1">
            <div className="text-xs font-medium text-gray-600">{label}</div>
            <textarea
                className="w-full min-h-[90px] rounded-xl border border-gray-200 px-3 py-2 text-sm
                           focus:outline-none focus:ring-2 focus:ring-wa-green
                           disabled:bg-gray-50"
                value={value}
                onChange={(e) => onChange?.(e.target.value)}
                placeholder={placeholder}
                readOnly={readOnly}
                disabled={readOnly}
            />
        </div>
    );
}
