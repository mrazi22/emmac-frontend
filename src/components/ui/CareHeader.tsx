import Card from "./Card";
import Button from "./Button";
import InsuranceBadge from "./InsuranceBadge";
import { fullName } from "../../utils/admissions.helpers";

export default function CareHeader({
                                       admission,
                                       canDischarge,
                                       onAddVital,
                                       onAddNote,
                                       onAddCharge,
                                       onDischarge,
                                   }: {
    admission: any;
    canDischarge: boolean;
    onAddVital: () => void;
    onAddNote: () => void;
    onAddCharge: () => void;
    onDischarge: () => void;
}) {
    const note: any = admission?.note;
    const visit: any = note?.triage?.visit || admission?.order?.visit;
    const patient: any = visit?.patient;

    return (
        <Card>
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                <div>
                    <div className="text-lg font-semibold text-gray-800">
                        {fullName(patient)}{" "}
                        <span className="text-sm text-gray-500">({patient?.patient_no || "-"})</span>
                    </div>

                    <div className="mt-1 text-xs text-gray-600">
                        Ward/Bed:{" "}
                        <span className="font-semibold">{admission?.ward?.name || "-"}</span>{" "}
                        • <span className="font-semibold">{admission?.bed?.number || "-"}</span>
                    </div>

                    <div className="mt-1 text-xs text-gray-600">
                        Admitted at:{" "}
                        <span className="font-semibold">
              {admission?.admitted_at ? new Date(admission.admitted_at).toLocaleString() : "-"}
            </span>
                    </div>

                    <div className="mt-2">
                        <InsuranceBadge insurance={admission?.insurance} />
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button onClick={onAddVital}>Add Vital</Button>
                    <Button onClick={onAddNote} variant="ghost">Add Note</Button>
                    <Button onClick={onAddCharge} variant="ghost">Add Charge</Button>

                    {canDischarge && (
                        <Button onClick={onDischarge} variant="danger">
                            Discharge
                        </Button>
                    )}
                </div>
            </div>
        </Card>
    );
}
