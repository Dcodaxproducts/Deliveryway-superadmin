# EN/DE localization audit

Run `npm run test:localization` before every UI change.

The check parses TypeScript/TSX with the TypeScript AST and fails on:

- missing EN/DE keys;
- ICU argument mismatches;
- untranslated JSX text, placeholders, titles, alt text, and ARIA labels;
- untranslated toast literals and raw API-message rendering;
- untranslated static labels in user-facing configuration objects.

The exact-string allowlist is `scripts/localization-allowlist.json`. It is intentionally limited to brands, standards, machine identifiers, sample URLs/addresses, font names, and other language-neutral values. Every entry requires a reason. UI prose, API statuses, and DTO labels must not be allowlisted.

## Audited route surface

- `/`, `/analytics`, `/auth/login`, `/branch/[id]`
- `/business-owners`, `/business-owners/create`, `/business-owners/[id]`, `/business-owners/[id]/edit`
- `/change-password`, `/customers`, `/employee-settings`, `/global-settings`
- `/invoicing`, `/invoicing/generated-history`, `/invoicing/monthly-subscription`, `/invoicing/subscriptions`, `/invoicing/weekly-payout`
- `/landing-content`, `/menu/cuisines`, `/monitoring`, `/notification-settings`, `/notifications`, `/orders`, `/products`, `/rbac`
- `/pricing-model/create-new-plan`, `/pricing-model/plans-listing`, `/pricing-model/subscriptions`
- `/restaurants`, `/restaurants/add`, `/restaurants/[id]`, `/restaurants/[id]/edit`, `/restaurants/[id]/items`
- `/theme-settings`

Coverage includes route pages and layouts plus shared tables, forms, dialogs, filters, loading/empty/error states, buttons, toasts, validation output, metadata/document language, and accessibility labels under `app/`, `components/`, and `hooks/`.
