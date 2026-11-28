# Institution Branding & Direct Portal Redirect — Step 0 Audit Notes

## 1. Current State (Observed in Codebase)

### Database & Backend (`apps/api`)
- `School` model (`apps/api/prisma/schema.prisma:115`): currently stores `id`, `code`, `name`, `city`, `planId`, `status`, `expiryDate`, `academicYear`, timestamps. Missing: `displayName`, `shortName`, `tagline`, `logoFileId`, `logoUrl`, `institutionType` (`SCHOOL | COLLEGE | COACHING`), `brandColor`.
- `session.ts` (`publicSchool`, `sessionFor`): returns `{ id, code, name, city, status }` without branding metadata, `labels` terminology map, or `landing` destination info.
- `public.routes.ts`:
  - Logins (`/auth/login/institution`, `/auth/login/teacher`, `/auth/login/student`, `/auth/google`) and `/auth/signup-institution` return `sessionFor(...)`.
  - `GET /auth/me` returns `{ user: { ..., school: { id, code, name, city, status } } }` (no branding/labels).
  - No public pre-login school branding lookup endpoint exists yet.
- `super.routes.ts`:
  - `createSchoolSchema` / `updateSchoolSchema` handle `name`, `city`, `planName`, `status`, `expiryDate`; no branding fields yet.
- `school.routes.ts`:
  - `GET /settings` and `PATCH /settings` handle `name`, `city`, `academicYear` for `PRINCIPAL`; no `PATCH /branding` endpoint yet.
- `files.routes.ts` & `lib/s3.ts`:
  - `POST /api/v1/files/presign-upload` currently supports `mimeType` (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`), max 5 MB, and categories `ASSIGNMENT`, `STUDENT_PHOTO`, `NOTICE`.
  - `buildSchoolObjectKey(schoolId, category, fileName)` places objects under `schools/${schoolId}/${safeCat}/${uuid}-${fileName}`. Notice `getPresignedDownload` serves downloads via signed URLs when S3 is configured, and returns 501 `STORAGE_NOT_CONFIGURED` in local/demo environments without S3 credentials.

### Web Apps (`apps/marketing`, `apps/school-admin`, `apps/teacher`, `apps/student`, `apps/super-admin`, `packages/ui`, `packages/store`)
- **Marketing login (`apps/marketing/src/pages/AuthPages.jsx`)**:
  - `mapRoleToPortal(role)` maps role -> portal URL, builds SSO launch hash (`#sso=...`) via `buildSsoLaunchUrl`, and stops on an intermediate "Launch workspace ->" card instead of redirecting directly.
  - Login form has no public school-code branding preview.
- **Portals (`school-admin`, `teacher`, `student`)**:
  - `PortalAuthInner` (`packages/store/src/ErpContext.jsx`) consumes `#sso=` hash on startup, reads session, and calls `GET /api/v1/public/auth/me` on mount to refresh `user` + `school`.
  - `AdminLayout` (`packages/ui/src/ui.jsx`) renders text-only `{brand}` with a red `.dot` instead of school logo/initials avatar + displayName + shortName + "Powered by Edunoxis" footer.
  - No post-login ~1.5s skippable branded splash screen (`sessionStorage` once per login session).
  - Static `<title>` tags in HTML (`document.title` does not show `<shortName> - <Portal>`).
  - `SchoolOpsPages.jsx` (`Settings`) only shows `name`, `city`, `academicYear` (no Branding tab/section).
  - `SuperPages.jsx` (`SuperSchools`) create/edit modals only manage `name`, `city`, `planName`, `status`.

### Mobile (`apps/mobile`)
- `ErpStore` (`apps/mobile/lib/state/erp_store.dart`) only persists `_schoolKey` (`_schoolName` string), without structured school branding (`displayName`, `shortName`, `tagline`, `logoUrl`, `institutionType`, `brandColor`, `labels`).
- `LoginScreen` (`apps/mobile/lib/screens/login_screen.dart`) shows static `EDUNOXIS CAMPUS / Welcome back`; does not look up school branding when typing school code.
- No post-login branded splash screen (`<displayName>` + `"Powered by Edunoxis"`, ~1.5s, skippable) in `main.dart`.
- `AppShellScreen`, `TeacherShellScreen`, `HomeTab`, and `ProfileScreen` show text `store.schoolName` without logo/initials avatar, institution terminology `labels`, or `"Powered by Edunoxis"` footer.
- `ErpApiClient` (`api_client.dart`) needs public branding endpoint call (`GET /public/school-branding/:code`) and logo image display with initials fallback (plus local caching via `flutter_secure_storage` or `shared_preferences`/local store without extra heavy dependencies if `http` + secure storage / memory cache works cleanly, or `cached_network_image`? Wait: let's check pub offline cache or Flutter `Image.network` + cached bytes / `flutter_secure_storage` / `shared_preferences`!).
- Student multi-child model check: in `schema.prisma` (`Student.schoolId`) and `student.routes.ts` (`POST /children/switch`), children under one login are scoped to `schoolId = req.tenantId!`. Switching child updates token/student and still carries/refreshes school branding cleanly.

---

## 2. Implementation Plan

1. **Prisma Schema & Seed (`apps/api/prisma/`)**
   - Add `enum InstitutionType { SCHOOL COLLEGE COACHING }` and optional fields on `School`: `displayName String?`, `shortName String?`, `tagline String?`, `logoFileId String?`, `logoUrl String?`, `institutionType InstitutionType @default(SCHOOL)`, `brandColor String?`.
   - Create non-breaking SQL migration backfilling `displayName` = `name` and deriving default `shortName` for existing rows.
   - Update `seed-demo.ts` so `SVM-01` has `displayName: 'Saraswati Vidya Mandir'`, `shortName: 'SVM'`, `tagline: 'Knowledge · Character · Excellence'`, `institutionType: 'SCHOOL'`, and also add or verify second school support cleanly in integration/E2E.

2. **Central Branding & Terminology Helper (`apps/api/src/lib/branding.ts`)**
   - `labelsForInstitution(type)` returning `{ unit: 'Class' | 'Course', unitPlural: 'Classes' | 'Courses', section: 'Section' | 'Semester', unitSection: 'Class & Section' | 'Course & Semester', unitTeacher: 'Class Teacher' | 'Faculty Advisor', learner: 'Student', guardian: 'Guardian' }`.
   - `sanitizeText`, `isValidHexColor`, `hasSufficientContrast(hex)` (WCAG contrast vs white `#ffffff >= 4.5:1` so white text on primary buttons/badges stays accessible; else fallback to `null` -> default Edunoxis red).
   - `deriveShortName(name)` fallback helper.
   - `publicSchoolBranding(school)` returning `{ id, code, name, displayName, shortName, tagline, logoUrl, logoFileId, institutionType, brandColor, city, status, labels }`.
   - `landingForRole(role)` returning `{ portal: 'school-admin' | 'teacher' | 'student' | 'super-admin', path: '/' }`.
   - Redis cache (`brand:id:${schoolId}` & `brand:code:${code}`, TTL 300s) + `invalidateSchoolBrandingCache(schoolId, code)`.

3. **Backend Routes & Tests (`apps/api/src/routes/`)**
   - `public.routes.ts`:
     - Add `GET /public/school-branding/:schoolCode` (rate-limited per IP, Redis-cached 5 min, 404 for unknown/SUSPENDED/EXPIRED codes, returns `{ branding }` with public fields + `labels` only).
     - Update `sessionFor` (`lib/session.ts`) & `GET /auth/me` (`public.routes.ts`) to return full `school` branding + `labels` and `landing` destination on login responses.
     - Include `school` branding in `POST /student/children/switch` & `GET /student/children` too.
   - `files.routes.ts`:
     - Allow `BRANDING` category for `PRINCIPAL` (PNG/JPG/WebP only — no SVG/PDF — max `1 * 1024 * 1024` bytes, stored under `schools/${schoolId}/branding/...`).
   - `school.routes.ts`:
     - Add `PATCH /api/v1/school/branding` (`can.principalOnly`, strict zod schema, rejects HTML tags/script chars, validates `brandColor` hex + contrast, validates `logoFileId` belongs to same `schoolId` & `BRANDING` category OR safe `https://` image URL without SVG extension, writes `UPDATE_BRANDING` audit log, invalidates branding cache + auth cache).
     - Expose branding fields in `GET /settings` and invalidate branding cache on `PATCH /settings` / Super Admin edits.
   - `super.routes.ts`:
     - Allow setting/updating `displayName`, `shortName`, `tagline`, `logoUrl`, `institutionType`, `brandColor` in `POST /schools` & `PATCH /schools/:id`.

4. **Shared UI & Web Portals (`packages/ui`, `packages/store`, `apps/*`)**
   - `packages/ui/src/branding.jsx`: `SchoolAvatar` (logo `<img>` with `onError` -> initials fallback), `BrandSplash` (1.5s max, `Skip` button, `sessionStorage` per login token/session), `useSchoolCodeLookup` (debounced public branding fetch as user types `schoolCode`), `applyBrandTheme(brandColor)` (sets `--brand-accent` only if contrast valid, restores default red otherwise), `PoweredByFooter`.
   - `AdminLayout`: accept `school` / `logoUrl` / `shortName` / `tagline` / `brandColor` + render school avatar + `displayName`, collapsible/small `shortName`, and subtle `"Powered by Edunoxis"` in sidebar bottom; keep existing `brand`/`sub` backward compatibility.
   - `apps/marketing`:
     - Live public school branding header above login form when `schoolCode` matches.
     - Immediate `window.location.assign(portalUrl)` redirect after login with `"Signing you in to <displayName>..."` state.
   - `apps/school-admin`, `apps/teacher`, `apps/student`:
     - Branded pre-login preview banner when typing school code.
     - 1.5s skippable `BrandSplash` on first portal load per session.
     - Persistent branding in `AdminLayout` + `<shortName> - <Portal>` document title + College/School terminology `labels` applied to main navigation & headers (`Classes & Timetable` -> `Courses & Timetable`, `Class Teacher` -> `Faculty Advisor`, etc.).
     - `Settings` in `school-admin`: Principal Branding editor (`displayName`, `shortName`, `tagline`, logo upload via S3 or HTTPS URL fallback + clear logo, brand color swatches/hex picker with live preview).
     - `SuperPages.jsx`: Create & Edit school modals include `displayName`, `shortName`, `institutionType`, `tagline`, `brandColor`, `logoUrl`.

5. **Flutter Mobile App (`apps/mobile`)**
   - Add `SchoolBranding` & `BrandLabels` models in `data/models.dart`.
   - Add `fetchPublicSchoolBranding(code)` in `api_client.dart` + local persistence in `ErpStore` (via `_storage` / JSON string so splash works offline, refreshed on login and `restoreSession()` / `switchChild()`).
   - `LoginScreen`: live school branding banner when school code >= 3 chars is typed.
   - `main.dart` / `BrandedSplashScreen`: 1.5s skippable branded splash (`"<displayName>"` + `"Powered by Edunoxis"`) shown once right after signing in (both Student/Parent and Teacher).
   - `SchoolBrandAvatar`, `AppShellScreen`, `TeacherShellScreen`, `HomeTab`, `ProfileScreen`, `MoreTab`: show school logo (cached via HTTP bytes/local cache or `Image.network` with initials fallback), `displayName`/`shortName`, terminology `labels`, and `"Powered by Edunoxis"`.
   - Analyze, widget tests, golden/screenshots, and Playwright E2E + report.
