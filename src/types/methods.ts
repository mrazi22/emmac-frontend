import type {PaymentGateway} from "./payment.ts";

export type PaymentMethodConfig = { key: string; value: string };

export type PaymentMethod = {
    id: string;
    gateway: PaymentGateway;
    name: string;
    is_enabled: boolean;
    configurations: PaymentMethodConfig[];
    created_at: string;
    updated_at: string;
};
