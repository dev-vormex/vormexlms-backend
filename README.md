# Vormex LMS Backend

Starter backend for the LMS API.

## Stack

- Node.js
- Express
- TypeScript
- Supabase
- Zod

## Scripts

```bash
npm install
npm run dev
```

The API starts on `http://localhost:4000` by default.

## Database Bootstrap

Phase 1 database assets now live in:

- `../supabase/migrations/20260413104500_phase_1_lms_schema.sql`
- `../supabase/seed.sql`
- `../docs/phase-1-verification.md`

Apply the migration first, then optionally run the seed file and verify the schema before moving on to LMS API implementation.

## Recommended Next Steps

1. Verify the Phase 1 schema and seed data in Supabase.
2. Build LMS backend routes on top of the new tables and policies.
3. Move all server-only secrets to this backend and never expose service-role keys to the frontend.
