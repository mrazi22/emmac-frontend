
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



export type PaymentGatewayField = {
    name: string;
    label: string;
    required: boolean;
    value?: string; // ✅ add this
};

export type PaymentGateway = {
    id: string;
    name: string;
    code: string;
    display_name: string;
    description?: string;
    required: boolean;
    enabled: boolean;
    fields: PaymentGatewayField[];
    created_at: string;
    updated_at: string;
};
