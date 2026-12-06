# AI Job Finder Afghanistan (Cloudflare Worker + D1)
1. npm i -g wrangler && wrangler login
2. wrangler d1 create ai-job-finder   -> put database_id in wrangler.toml
3. wrangler d1 execute ai-job-finder --remote --file=schema.sql
4. wrangler d1 execute ai-job-finder --remote --file=migrations_002.sql   (ONCE)
5. wrangler d1 execute ai-job-finder --remote --file=migrations_003.sql   (ONCE - employer system)
6. wrangler d1 execute ai-job-finder --remote --file=seed.sql             (optional DEMO data)
7. wrangler secret put ADMIN_TOKEN
8. wrangler deploy
Optional var: AUTO_PUBLISH_EMPLOYER_JOBS=1 (employer vacancies publish without admin review; default = admin review required)

Admin page: https://<your-site>/admin.html  (enter ADMIN_TOKEN) -> employer requests, pending vacancies, dashboard, scans.
Employer flow: sign up with "I am an employer" -> Employers tab -> register/claim organization -> admin approves -> post vacancies -> admin approves each vacancy.
Admin API (Bearer ADMIN_TOKEN): /api/admin/{scan,logos/scan,dashboard,logs,claims,claims/:id,jobs,jobs/:id,organizations,organizations/:id}
Cron: every 6h = vacancy scan (10 orgs) + logo discovery (5 orgs). Demo orgs are never scanned.
