import { PERMISSIONS, type PermissionKey } from "../../constants/permissions";

type PermissionsMap = Partial<Record<PermissionKey, boolean>>;

export default function PermissionsPicker({
                                              value,
                                              onChange,
                                          }: {
    value: PermissionsMap;
    onChange: (next: PermissionsMap) => void;
}) {
    // ✅ include missing keys as unchecked so they appear even if value is empty
    const allKeys = PERMISSIONS.map((p) => p.key);
    const valueWithDefaults = allKeys.reduce<PermissionsMap>((acc, k) => {
        acc[k] = !!value[k];
        return acc;
    }, { ...value });

    const groups = PERMISSIONS.reduce<Record<string, typeof PERMISSIONS>>((acc, p) => {
        (acc[p.group] ||= []).push(p);
        return acc;
    }, {} as Record<string, typeof PERMISSIONS>);

    const setAllInGroup = (group: string, enabled: boolean) => {
        const next: PermissionsMap = { ...valueWithDefaults };
        groups[group].forEach((p) => (next[p.key] = enabled));
        onChange(next);
    };

    const toggle = (key: PermissionKey) => {
        onChange({ ...valueWithDefaults, [key]: !valueWithDefaults[key] });
    };

    return (
        <div className="space-y-4">
            {Object.entries(groups).map(([group, perms]) => (
                <div key={group} className="rounded-xl border border-gray-200 p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <div className="font-semibold text-wa-dark">{group}</div>
                            <div className="text-xs text-gray-500">Select what this user can do.</div>
                        </div>

                        <div className="flex gap-2">
                            <button
                                type="button"
                                className="text-xs text-wa-green underline"
                                onClick={() => setAllInGroup(group, true)}
                            >
                                Select all
                            </button>
                            <button
                                type="button"
                                className="text-xs text-wa-red underline"
                                onClick={() => setAllInGroup(group, false)}
                            >
                                Clear
                            </button>
                        </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                        {perms.map((p) => (
                            <label
                                key={p.key}
                                className="flex items-start gap-3 rounded-lg border border-gray-100 p-3 hover:bg-gray-50 cursor-pointer"
                            >
                                <input
                                    type="checkbox"
                                    className="mt-1 h-4 w-4 accent-wa-green"
                                    checked={!!valueWithDefaults[p.key]}
                                    onChange={() => toggle(p.key)}
                                />
                                <span>
                                    <div className="text-sm font-medium text-gray-800">{p.label}</div>
                                    {p.description && (
                                        <div className="text-xs text-gray-500">{p.description}</div>
                                    )}
                                    <div className="text-[11px] text-gray-400 mt-1">{p.key}</div>
                                </span>
                            </label>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}
