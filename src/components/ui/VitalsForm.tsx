import { useState } from "react";
import Card from "./Card";
import Button from "./Button";
import Input from "./Input";

export default function VitalsForm({
                                       onSubmit,
                                       busy,
                                   }: {
    busy: boolean;
    onSubmit: (payload: {
        temperature?: string;
        bp_systolic?: number | null;
        bp_diastolic?: number | null;
        pulse?: number | null;
        resp_rate?: number | null;
        spo2?: string;
        weight_kg?: string;
        notes?: string;
    }) => void;
}) {
    const [temperature, setTemperature] = useState("");
    const [bpSys, setBpSys] = useState<string>("");
    const [bpDia, setBpDia] = useState<string>("");
    const [pulse, setPulse] = useState<string>("");
    const [resp, setResp] = useState<string>("");
    const [spo2, setSpo2] = useState("");
    const [weight, setWeight] = useState("");
    const [notes, setNotes] = useState("");

    const toNum = (v: string) => (v === "" ? null : Number(v));

    const submit = () => {
        onSubmit({
            temperature: temperature || undefined,
            bp_systolic: toNum(bpSys),
            bp_diastolic: toNum(bpDia),
            pulse: toNum(pulse),
            resp_rate: toNum(resp),
            spo2: spo2 || undefined,
            weight_kg: weight || undefined,
            notes: notes || undefined,
        });

        // clear
        setTemperature("");
        setBpSys("");
        setBpDia("");
        setPulse("");
        setResp("");
        setSpo2("");
        setWeight("");
        setNotes("");
    };

    return (
        <Card>
            <div className="text-sm font-semibold text-gray-800">Add vitals</div>

            <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2">
                <div>
                    <div className="text-xs text-gray-600">Temp</div>
                    <Input value={temperature} onChange={(e) => setTemperature(e.target.value)} placeholder="e.g. 38.2" />
                </div>

                <div>
                    <div className="text-xs text-gray-600">BP Sys</div>
                    <Input value={bpSys} onChange={(e) => setBpSys(e.target.value)} type="number" placeholder="e.g. 135" />
                </div>

                <div>
                    <div className="text-xs text-gray-600">BP Dia</div>
                    <Input value={bpDia} onChange={(e) => setBpDia(e.target.value)} type="number" placeholder="e.g. 87" />
                </div>

                <div>
                    <div className="text-xs text-gray-600">Pulse</div>
                    <Input value={pulse} onChange={(e) => setPulse(e.target.value)} type="number" placeholder="e.g. 88" />
                </div>

                <div>
                    <div className="text-xs text-gray-600">Resp</div>
                    <Input value={resp} onChange={(e) => setResp(e.target.value)} type="number" placeholder="e.g. 20" />
                </div>

                <div>
                    <div className="text-xs text-gray-600">SpO₂</div>
                    <Input value={spo2} onChange={(e) => setSpo2(e.target.value)} placeholder="e.g. 96" />
                </div>

                <div>
                    <div className="text-xs text-gray-600">Weight (kg)</div>
                    <Input value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="e.g. 72" />
                </div>

                <div className="col-span-2 md:col-span-4">
                    <div className="text-xs text-gray-600">Notes (optional)</div>
                    <textarea
                        className="w-full min-h-[90px] rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Any observation..."
                    />
                </div>
            </div>

            <div className="mt-3">
                <Button onClick={submit} disabled={busy}>
                    {busy ? "Saving..." : "Save vitals"}
                </Button>
            </div>

            <div className="mt-2 text-xs text-gray-500">
                These vitals are stored as <b>admission vitals entries</b> and do not overwrite triage vitals.
            </div>
        </Card>
    );
}
