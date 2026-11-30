# Ari Billing Architecture

## Status and approval boundary

This describes a future provider-neutral billing boundary. Stripe is the preferred initial candidate for corporate web billing, not an activated integration or final decision. No checkout, recurring payment, live webhook, payment credential, purchase, or charge is authorized by this document. Review Google Play and Apple App Store rules for any mobile-distributed digital services before choosing transaction flows.

## Provider boundary

Define backend interfaces for checkout/session creation, invoice and purchase-order records, subscription changes, seat changes, cancellation, payment status, refunds/adjustments where applicable, and signed event verification. Keep provider customer/subscription IDs in backend-only records. Domain services consume normalized verified billing events; business logic does not depend on Stripe SDK types.

## Entitlement changes

Only a verified, signature-checked, time-bounded and idempotently processed provider event, or an explicitly authorized audited owner action, may change billing-derived entitlement state. A mobile checkout return URL is informational, never proof of payment. Reconcile event order, duplicate deliveries, delayed events, cancellation, grace periods and disputes. Keep billing state separate from trial eligibility and from usage measurement.

## Security and accounting

Verify webhook signatures over the raw body, enforce provider timestamp/replay rules, persist event IDs with unique constraints, process in durable transactions/outbox, and audit every entitlement transition. Avoid logging payment secrets or unnecessary personal payment data. Store minimum necessary billing identifiers and delegate card handling to a compliant provider. Separate development, staging and production credentials.

## Future acceptance gates

Before live billing: legal/commercial review of plans and taxes; app-store policy review; idempotent webhook and replay tests; reconciliation and refund/cancellation tests; seat and entitlement consistency tests; secret-management review; operational monitoring; approved payment account; explicit operator authorization. No payment integration or purchase is part of current v0.7.0 work.
