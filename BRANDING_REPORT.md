# Institution Branding & Direct Portal Login Report

## 1. Summary

Implemented end-to-end multi-tenant institution branding (`"<DisplayName>"` + `"Powered by Edunoxis"`), direct role-based portal redirection from marketing login, pre-login school code lookup, dynamic SCHOOL vs COLLEGE terminology, and mobile app branding across web and Flutter.

---

## 2. Changes Implemented

### Database & Backend (`apps/api`)
- **Schema & Migration**:
  - `apps/api/prisma/schema.prisma` & `apps/api/prisma/migrations/20261128120000_school_branding/migration.sql` — added `InstitutionType` (`SCHOOL | COLLEGE | COACHING`) and optional `School` branding columns (`displayName`, `shortName`, `tagline`, `logoFileId`, `logoUrl`, `institutionType`, `brandColor`) with non-breaking backfill for existing tenants.
  - `apps/api/prisma/seed-demo.ts` — updated demo school `SVM-01` with `displayName: "Saraswati Vidya Mandir"`, `shortName: "SVM"`, and `tagline: "Knowledge · Character · Excellence"`.
- **Central Branding, Contrast & Terminology (`apps/api/src/lib/branding.ts`)**:
  - Added `labelsForInstitution`, `deriveShortName`, `contrastRatioWithWhite` (`>= 4.5:1` WCAG AA check), `isSafeHttpsImageUrl` (blocks `.svg`/`.svgz` and non-HTTPS), `hasNoHtmlMarkup`, `landingForRole`, Redis cache (`brand:code:*`, `brand:id:*`, TTL 300s), and `invalidateSchoolBrandingCache`.
- **Auth, Public Lookup & Admin Endpoints**:
  - `apps/api/src/routes/public.routes.ts` — added rate-limited, Redis-cached `GET /api/v1/public/school-branding/:schoolCode` (returns public fields + `labels` only; `404` for unknown/suspended/expired schools), updated `GET /api/v1/public/auth/me` to return full resolved `school` branding + `labels`, and wired `sessionFor` (`apps/api/src/lib/session.ts`) so every login/signup response includes `school` branding + `landing: { portal, path }`.
  - `apps/api/src/routes/files.routes.ts` — extended `POST /api/v1/files/presign-upload` with `category: 'BRANDING'` restricted to `PRINCIPAL`, PNG/JPEG/WebP only (SVG rejected), max 1 MB, stored under `schools/{schoolId}/branding/`.
  - `apps/api/src/routes/school.routes.ts` — added `PATCH /api/v1/school/branding` (`PRINCIPAL` only) with strict validation, `UPDATE_BRANDING` audit logging, and branding/auth cache invalidation; expanded `GET /api/v1/school/settings`.
  - `apps/api/src/routes/super.routes.ts` — added branding fields (`displayName`, `shortName`, `tagline`, `logoUrl`, `institutionType`, `brandColor`) to `POST /api/v1/super/schools` and `PATCH /api/v1/super/schools/:id`, plus cache invalidation.
  - `apps/api/src/routes/student.routes.ts` — included refreshed `school` branding payload in `GET /api/v1/student/children` and `POST /api/v1/student/children/switch`.

### Web Portals & Shared UI (`packages/ui`, `apps/marketing`, `apps/school-admin`, `apps/teacher`, `apps/student`, `apps/super-admin`)
- `packages/ui/src/branding.jsx`, `packages/ui/src/index.js`, `packages/ui/src/ui.jsx`, `packages/ui/src/styles.css` — added `SchoolLogoAvatar` (with `onError` -> initials fallback), `PreloginBrandHeader`, `useSchoolCodeLookup`, `useBrandTheme`, `useBrandDocumentTitle`, skippable ~1.4s `BrandSplash` (`sessionStorage` once per login token), and persistent header/sidebar branding with `"Powered by Edunoxis"` footer.
- `apps/marketing/src/pages/AuthPages.jsx` & `apps/marketing/src/config.js` — added live school branding preview on login and direct SSO redirect (`#sso=...` hash) based on `landing.portal` showing `"Signing you in to <displayName>..."`.
- `apps/school-admin/src/App.jsx`, `SchoolOpsPages.jsx`, `SchoolStore.jsx`, `SchoolCorePages.jsx`, `AttendanceOverviewPage.jsx` — wired branding splash, header/sidebar/title, `updateBranding`, Settings -> Branding editor, and `getSchoolLabels(school)` terminology on main navigation and classes/attendance views.
- `apps/teacher/src/App.jsx`, `TeacherPortal.jsx` and `apps/student/src/App.jsx`, `StudentPortal.jsx` — wired pre-login preview, branded splash, persistent header/sidebar branding, document titles, and `labels` terminology.
- `apps/super-admin/src/SuperPages.jsx` — added institution branding fields and live avatar preview in Super Admin onboarding/edit modals and institution table.

### Mobile App (`apps/mobile`)
- `apps/mobile/lib/data/models.dart`, `api_client.dart`, `state/erp_store.dart`, `theme/tokens.dart`, `theme/app_theme.dart` — added `SchoolBranding` & `BrandLabels` models, public branding lookup, local storage caching (works offline), child-switch branding refresh hook, and contrast-safe optional `brandColor` theme tinting.
- `apps/mobile/lib/widgets/branding.dart`, `common.dart`, `main.dart`, `screens/login_screen.dart`, `shell_screen.dart`, `tab_screens.dart`, `teacher_screens.dart`, `detail_screens.dart` — added `SchoolBrandAvatar` (HTTPS PNG/JPG/WebP byte-cached with initials fallback), ~1.4s skippable `BrandedSplashScreen` after login, live login branding preview, branded AppBars/Hero cards, `labels` terminology, and `"Powered by Edunoxis"` footers (keeping fee amounts hidden on Student Home).

---

## 3. Verification Results

| Check | Scope / Command | Result |
|---|---|---|
| Prisma migration status | `npx prisma migrate status` (`school_erp_test`) | 8 migrations applied, schema up to date (0 drift) |
| API typecheck & build | `npm run typecheck -w @school/api && npm run build -w @school/api` | Passed (0 errors) |
| API security unit tests | `npm run test -w @school/api` | Passed (`6/6` passed, `0` failed, `0` skipped in `448ms`) |
| API PostgreSQL + Redis integration tests | `npm run test:integration -w @school/api` | Passed (`36/36` passed, `0` failed, `0` skipped in `6425.5ms`) |
| Web production builds | `npm run build` (`marketing`, `student`, `school-admin`, `teacher`, `super-admin`, `web`) | Passed (`6/6` apps built cleanly) |
| Playwright E2E suite | `npx playwright test` (`attendance.spec.ts`, `branding.spec.ts`, `smoke.spec.ts`) | Passed (`7/7` passed in `44.1s`) |
| Flutter static analysis & widget tests | `flutter analyze && flutter test` (`branding_test.dart`, `components_test.dart`, `screenshots_test.dart`, `widget_test.dart`) | Passed (`No issues found`, `12/12` tests passed) |

### Screenshots Captured
- Marketing login with school code typed: `docs/screenshots/branding-mkt-login.png`
- Branded splash (`SVM` + `"Powered by Edunoxis"`): `docs/screenshots/branding-splash.png`
- School Admin branded dashboard: `docs/screenshots/branding-school-dashboard.png`
- Principal Settings -> Branding page: `docs/screenshots/branding-settings.png`
- Teacher portal branded dashboard: `docs/screenshots/branding-teacher-dashboard.png`
- Student portal branded dashboard: `docs/screenshots/branding-student-dashboard.png`
- Second tenant (`COLLEGE`, `#1d4ed8`, crest logo, `"Courses & Timetable"`): `docs/screenshots/branding-college-dashboard.png`
- Mobile light & dark prelogin branding: `apps/mobile/docs/screenshots/branding_login_light.png`, `apps/mobile/docs/screenshots/branding_login_dark.png`, plus updated golden `04_student_home_light.png` & `12_teacher_home_light.png`.

---

## 4. Known Gaps, Data Model Notes & Remaining Terminology Spots

- **Multi-child cross-school behavior**: The schema scopes `Student` and `User` strictly by `schoolId` (`Student.schoolId`, `@@unique([schoolId, admNo])`), and both `/api/v1/public/auth/login/student` and `/api/v1/student/children/switch` restrict sibling lookups to the active `schoolId`. As a result, all siblings under one guardian login belong to the same institution; both backend (`/student/children/switch`) and mobile (`ErpStore.switchChild`) also refresh branding from the switch response so cross-school switching is supported automatically if multi-school guardian linking is introduced later.
- **S3 logo uploads in local/demo mode**: Without S3 environment variables (`S3_BUCKET`, credentials), `POST /api/v1/files/presign-upload` returns HTTP `501 STORAGE_NOT_CONFIGURED`. The Branding settings UI handles this gracefully by informing the user and supporting validated `https://` non-SVG URLs or the generated initials avatar (`"SVM"`).
- **Remaining terminology spots**: Main navigation items (`Classes & Timetable` -> `Courses & Timetable`), School Admin Class/Attendance headings, Teacher Workspace stats/cards/More card, and Student Home/Profile labels use `labels`. Secondary inner pages such as Homework/Results/Fees filter modals, exam marksheets, helpdesk table headers, and CSV export headers still use `"Class"` literals intentionally to keep reports/exports uniform and minimize diff surface in this phase.
- **Decisions needed**: Whether mobile release APKs should point at a specific production `API_URL` (`--dart-define=API_URL=...`) for testing live devices outside local emulator/test suites, and whether all remaining CSV headers/secondary filter labels should adopt `labels.unit` in a follow-up.
