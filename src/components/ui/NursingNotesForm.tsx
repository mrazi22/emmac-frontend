import Card from "../ui/Card";
import Button from "../ui/Button";
import NoteArea from "../ui/NoteArea";

type Props = {
    note: any;
    onChange: (k: string, v: string) => void;
    onSave: () => void;
    readOnly?: boolean;
};

export default function NursingNotesForm({ note, onChange, onSave, readOnly }: Props) {
    return (
        <Card className="space-y-4">
            <div className="text-sm font-semibold text-gray-700">Nursing Notes</div>

            <NoteArea
                label="Observation"
                value={note.observation || ""}
                onChange={(v) => onChange("observation", v)}
                readOnly={readOnly}
            />

            <NoteArea
                label="Intervention"
                value={note.intervention || ""}
                onChange={(v) => onChange("intervention", v)}
                readOnly={readOnly}
            />

            <NoteArea
                label="Progress"
                value={note.progress || ""}
                onChange={(v) => onChange("progress", v)}
                readOnly={readOnly}
            />

            {!readOnly && (
                <Button onClick={onSave}>Save Note</Button>
            )}
        </Card>
    );
}
