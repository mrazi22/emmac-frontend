// src/pages/app/admissions/hooks/useAdmissionDetails.ts
import {useCallback, useState} from "react";
import { OrdersAPI, type Order } from "../services/orders.api";
import { type ClinicalNote } from "../services/notes.api";
import { NursingNotesAPI, type NursingNote } from "../services/nursing-notes.api";
import { AdmissionDaysAPI, type AdmissionDay } from "../services/admission-days.api";
import type { Admission } from "../services/admissions.api";

export function useAdmissionDetails(allNotes: ClinicalNote[]) {
    const [orders, setOrders] = useState<Order[]>([]);
    const [doctorNotes, setDoctorNotes] = useState<ClinicalNote[]>([]);
    const [nursingNotes, setNursingNotes] = useState<NursingNote[]>([]);
    const [admissionDays, setAdmissionDays] = useState<AdmissionDay[]>([]);

    const [ordersLoading, setOrdersLoading] = useState(false);
    const [loadingNotes, setLoadingNotes] = useState(false);

    const clear = useCallback(() => {
        setOrders([]);
        setDoctorNotes([]);
        setNursingNotes([]);
        setAdmissionDays([]);
    }, []);

    // ✅ NEW: uses backend endpoint /orders/visit/:visitId
    const loadOrdersByVisit = useCallback(async (visitId: string) => {
        if (!visitId) return;
        setOrdersLoading(true);
        try {
            const list = await OrdersAPI.listByVisit(visitId);
            setOrders(Array.isArray(list) ? list : []);
        } catch {
            setOrders([]);
        } finally {
            setOrdersLoading(false);
        }
    }, []);

    const loadAllNotesForVisit = useCallback(
        async (visitId: string, admission?: Admission | null) => {
            setLoadingNotes(true);
            try {
                const allDoc = (allNotes as any[]).filter((n: any) => n?.triage?.visit?.id === visitId);
                allDoc.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
                setDoctorNotes(allDoc as ClinicalNote[]);

                const admissionId = (admission as any)?.id;
                if (!admissionId) {
                    setAdmissionDays([]);
                    setNursingNotes([]);
                    return;
                }

                const [days, today] = await Promise.all([
                    AdmissionDaysAPI.listByAdmission(admissionId).catch(() => [] as AdmissionDay[]),
                    AdmissionDaysAPI.getOrCreateToday(admissionId).catch(() => null as any),
                ]);

                const merged: AdmissionDay[] = Array.isArray(days) ? [...days] : [];
                if (today && !merged.some((d) => d.id === today.id)) merged.push(today);
                merged.sort((x, y) => (x.day_date > y.day_date ? 1 : -1));
                setAdmissionDays(merged);

                const dayIds = merged.map((d) => d.id).filter(Boolean);
                if (!dayIds.length) {
                    setNursingNotes([]);
                    return;
                }

                const perDay = await Promise.all(dayIds.map((id) => NursingNotesAPI.listByDay(id)));
                const flat = perDay.flat();
                flat.sort((x, y) => (x.created_at < y.created_at ? 1 : -1));
                setNursingNotes(flat);
            } finally {
                setLoadingNotes(false);
            }
        },
        [allNotes]
    );

    return {
        // ✅ renamed for clarity
        orders,
        doctorNotes,
        nursingNotes,
        admissionDays,

        ordersLoading,
        loadingNotes,

        clear,
        loadOrdersByVisit,
        loadAllNotesForVisit,
    };
}