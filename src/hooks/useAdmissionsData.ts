// src/pages/app/admissions/hooks/useAdmissionsData.ts
import { useCallback, useEffect, useMemo, useState } from "react";
import { WardsAPI, type Ward } from "../services/wards.api";
import { BedsAPI, type Bed } from "../services/beds.api";
import { AdmissionsAPI, type Admission } from "../services/admissions.api";
import { NotesAPI, type ClinicalNote } from "../services/notes.api";
import { OrdersAPI, type Order } from "../services/orders.api"; // ✅ add
import { isDischarged } from "../utils/admissions.helpers";

export function useAdmissionsData(canView: boolean) {
    const [wards, setWards] = useState<Ward[]>([]);
    const [beds, setBeds] = useState<Bed[]>([]);
    const [admissions, setAdmissions] = useState<Admission[]>([]);
    const [notes, setNotes] = useState<ClinicalNote[]>([]);
    const [orders, setOrders] = useState<Order[]>([]); // ✅ add

    const [wardId, setWardId] = useState("");
    const [bedId, setBedId] = useState("");

    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    const load = useCallback(async () => {
        setErr(null);
        setSuccess(null);
        setLoading(true);

        try {
            const [w, b, a, n, o] = await Promise.all([
                WardsAPI.list(),
                BedsAPI.list(),
                AdmissionsAPI.list(),
                NotesAPI.list(),
                OrdersAPI.list().catch(() => [] as Order[]), // ✅ add
            ]);

            const wardsArr = (Array.isArray(w) ? w : []).filter((x: any) => x?.active);
            const bedsArr = Array.isArray(b) ? b : [];
            const admissionsArr = Array.isArray(a) ? a : [];
            const notesArr = Array.isArray(n) ? n : [];
            const ordersArr = Array.isArray(o) ? o : [];

            setWards(wardsArr);
            setBeds(bedsArr);
            setAdmissions(admissionsArr);
            setNotes(notesArr);
            setOrders(ordersArr);

            if (!wardId && wardsArr.length) setWardId(wardsArr[0].id);
        } catch (e: any) {
            setErr(e?.response?.data?.message || e?.message || "Failed to load admissions data");
        } finally {
            setLoading(false);
        }
    }, [wardId]);

    useEffect(() => {
        if (canView) load();
    }, [canView, load]);

    const availableBedsForWard = useMemo(() => {
        if (!wardId) return [];
        return beds.filter(
            (b: any) => b?.ward?.id === wardId && String(b?.status || "").toLowerCase() === "available"
        );
    }, [beds, wardId]);

    useEffect(() => {
        if (!bedId && availableBedsForWard.length) setBedId(availableBedsForWard[0].id);
        if (bedId && !availableBedsForWard.some((x: any) => x.id === bedId)) setBedId("");
    }, [availableBedsForWard, bedId]);

    const currentAdmissions = useMemo(() => admissions.filter((a: any) => !isDischarged(a)), [admissions]);
    const archivedAdmissions = useMemo(() => admissions.filter((a: any) => isDischarged(a)), [admissions]);

    return {
        wards,
        beds,
        admissions,
        notes,
        orders, // ✅ expose

        wardId,
        setWardId,
        bedId,
        setBedId,

        availableBedsForWard,
        currentAdmissions,
        archivedAdmissions,

        loading,
        err,
        success,
        setErr,
        setSuccess,
        load,
        setAdmissions,
    };
}
