import { useEffect, useState } from "react";
import Card from "../../components/ui/Card";
import { AdmissionsAPI } from "../../services/admissions.api";

export default function AdmissionArchivePage() {
    const [archived, setArchived] = useState<any[]>([]);

    useEffect(() => {
        AdmissionsAPI.listArchived().then(setArchived);
    }, []);

    return (
        <Card>
            <div className="text-lg font-semibold mb-4">Archived Admissions</div>
            {archived.length === 0 ? (
                <div className="text-sm text-gray-500">No archived admissions.</div>
            ) : (
                archived.map(a => (
                    <div key={a.id} className="border-b py-2 text-sm">
                        {(a.visit?.patient ?? a.note?.triage?.visit?.patient)?.first}{" "}
                        {(a.visit?.patient ?? a.note?.triage?.visit?.patient)?.last}
                        <div className="text-xs text-gray-500">
                            Discharged: {new Date(a.discharged_at).toLocaleDateString()}
                        </div>
                    </div>
                ))
            )}
        </Card>
    );
}
