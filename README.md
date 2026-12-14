# EMMAC frontend

React 19 + TypeScript (Vite, Tailwind) web client for EMMAC, a hospital management information system. It talks to the API in `emmac-server`.

- Role- and permission-aware screens: patient registration, visits, triage, doctors' notes, lab, pharmacy, billing, insurance desk, wards and beds, admissions and nursing care.
- Admin area for users and permissions, catalogue, wards, beds and payment methods.
- Token-based sign-in with email OTP; live updates over Socket.IO.

## Run locally

```
npm install
cp .env.example .env
npm run dev
```

Snapshot of the working code, published as a portfolio sample.
