# Edunoxis Mobile UI Redesign Report

## 1. Summary & Goals Achieved
- Redesigned all **Auth**, **Student/Parent**, and **Teacher** screens across the Edunoxis Flutter app (`apps/mobile`) onto a single tokenized Material 3 design system while keeping all API calls, auth flows, Razorpay checkout logic, and `ErpStore` state management intact.
- Preserved the **Black + Crimson Red (`#E11D2E`)** brand identity across both **Light** (`#F8F6F7` warm paper surface) and **Dark** (`#0A090A` / `#141213` obsidian surface) themes.
- Bundled the **Inter** font family (`Regular 400`, `Medium 500`, `SemiBold 600`, `Bold 700`) offline in `assets/fonts/` and registered it in `pubspec.yaml`.
- Added Light / Dark / System theme persistence control (`ErpStore.setThemeMode`) alongside the AppBar `ThemeToggleIcon`.
- Enforced strict **zero fee amounts on Student Home** (fee balances, receipts, and payment actions live exclusively inside `FeesTab`).
- Achieved **0 `flutter analyze` issues**, **0 layout overflows at `320x640` with `1.3x` text scale**, and **9/9 passing Flutter tests** across `widget_test.dart`, `components_test.dart`, and `screenshots_test.dart`.

---

## 2. Design System & Tokens
All tokens live in [`lib/theme/tokens.dart`](lib/theme/tokens.dart) and [`lib/theme/app_theme.dart`](lib/theme/app_theme.dart):
- **`AppPalette` (`ThemeExtension`)**: `background`, `surface`, `surfaceAlt`, `surfaceElevated`, `border`, `textPrimary`, `textSecondary`, `brand`, `brandText`, `brandSoft`, `onBrand`, `heroStart`, `heroEnd`, `heroText`, `heroMuted`, and semantic `success` / `warning` / `danger` / `info` triples (`fg`, `bg`, `border`).
- **`AppSpacing`**: `4dp` grid (`xxs=2, xs=4, sm=8, md=12, lg=16, xl=20, xxl=24, xxxl=32`, `touchMin=48`, `maxContentWidth=600`, responsive `screenHorizontal`).
- **`AppRadius` & `AppSizes`**: `card=12`, `sheet=16`, `input=8`, `pill=999`, `buttonHeight=48`, `otpBoxHeight=52`, `progressRingLg=84`, `dateBlockSize=52`.
- **`AppTypography`**: Inter scale from `display` (`28/700`) down to `labelMedium` (`12/500`), enabling tabular figures across currency, percentages, marks, and dates.

### Shared Component Library
- [`lib/widgets/surfaces.dart`](lib/widgets/surfaces.dart): `AppScaffold`, `AppCard`, `HeroSurface`, `SectionHeader`, `InfoRow`, `StatTile`, `ProgressRing`, `LinearProgressMeter`, `AppListTile`.
- [`lib/widgets/feedback.dart`](lib/widgets/feedback.dart): `StatusChip`, `SubjectTag`, `EmptyState`, `ErrorState`, `SkeletonLoader`, `showAppBottomSheet`, `showConfirmDialog`, `showAppSnackBar`.
- [`lib/widgets/inputs.dart`](lib/widgets/inputs.dart): `PrimaryButton`, `SecondaryButton`, `AppTextField`, `OtpInput`, `Avatar`, `ChildSwitcher`, `DateStrip`, `MonthCalendarGrid`.
- [`lib/widgets/common.dart`](lib/widgets/common.dart): Barrel re-exports plus Indian currency formatting (`formatRupee`), Indian date formatting (`formatIndianDate`), and `ThemeToggleIcon`.
- [`lib/screens/component_gallery_screen.dart`](lib/screens/component_gallery_screen.dart): Debug-mode visual showcase accessible from Login AppBar.

Token audit across `lib/screens/*.dart` and `lib/widgets/*.dart` shows **0 hard-coded `Color(0x...)`**, **0 `fontSize:` literals**, and **0 legacy `ErpColors`/`HeroBanner`/`KeyValueRow`/`StatusBadge` references** (only `Colors.transparent` on `Material` inside `AppCard` in `surfaces.dart:158`).

---

## 3. Screen-by-Screen Before & After

| Area | Before | After |
| --- | --- | --- |
| **Auth (`login_screen.dart`)** | Dense card form with generic text inputs, basic OTP text box, and no role toggle polish | `HeroSurface` campus header, segmented Parent/Student vs Teacher switcher, `AppTextField` with validation/visibility toggle, 6-box `OtpInput` + countdown resend, Google Sign-In pill button, `ForcePasswordChangeScreen` with inline password rules |
| **Student Shell (`shell_screen.dart`)** | Basic `AppBar` + bottom bar without sibling selector sheet | `ChildSwitcher` bottom sheet for multi-child families, `ThemeToggleIcon`, `ProfileScreen` shortcut, bordered 5-tab Material 3 `NavigationBar` backed by `IndexedStack` |
| **Student Home (`tab_screens.dart`)** | Plain cards with cramped 3-tile KPI row and unstyled actions | Crimson-to-black `HeroSurface` greeting (zero fee totals), 2-up `StatTile`s (`Attendance`, `Homework`) + `Next Class` `AppListTile`, Timetable preview, Quick Services grid, Notices feed |
| **Student Attendance (`tab_screens.dart`)** | Flat list of attendance dates without monthly overview | `MonthCalendarGrid` with present/absent/late/holiday dot legend, `ProgressRing`, month switcher, and dedicated Absence & Late log |
| **Student Fees (`tab_screens.dart`)** | Inline list with minimal hierarchy | `Total Due` / `Total Paid` summary tiles, invoice cards with semantic `StatusChip`s, tap-for-receipt `showAppBottomSheet`, and Razorpay result dialog |
| **Student Homework (`tab_screens.dart`)** | Plain text rows | `SubjectTag`, submission `StatusChip`, navigation to full `HomeworkDetailScreen`, `PrimaryButton` with loading indicator & `SkeletonLoader` |
| **Student Detail Screens & Profile (`detail_screens.dart`)** | Unstyled lists, missing visual hierarchy, no theme settings screen | Redesigned `ResultsScreen` (`ProgressRing` + `LinearProgressMeter`), `TimetableScreen` (weekday chips), `DiaryScreen`, `LeaveScreen` (`showDateRangePicker`), `TransportScreen`, `LibraryScreen`, `EventsScreen` (date blocks), `HelpDeskScreen`, `NoticesScreen`, and new `ProfileScreen` (theme `ChoiceChip`s + confirm sign-out) |
| **Teacher Portal (`teacher_screens.dart`)** | Plain roster rows without Late state, missing Marks Entry/Diary/Leave console polish | Redesigned `TeacherShellScreen`, `_TeacherHomeTab` (workspace hero, KPIs, 2-col Quick Actions), `_TeacherAttendanceTab` (`Mark all present`, `P/A/L` 40dp+ pills, sticky `Save Attendance (N)` bar, unsaved-change prompt, history cards), `TeacherMarksScreen` (exam selector + inline mark validation), `_TeacherHomeworkTab`, `TeacherTimetableScreen`, `TeacherDiaryScreen`, `TeacherLeaveScreen` (staff leave + student approval buttons), `TeacherNoticesScreen`, `_TeacherMoreTab` |

---

## 4. Verification Results

### Emulator Availability
- Executed `flutter emulators`: returned **`No emulators available.`** on this host machine.
- Live device/emulator launch could not be run on this machine; all screen layouts, Dark/Light themes, Inter typography, Material icons, interaction flows, and `320x640` `1.3x` text scale overflow checks were verified via Flutter automated widget & golden screenshot tests.

### `flutter analyze`
```text
Analyzing mobile...
No issues found! (ran in 15.7s)
```

### `flutter test`
Ran across all test suites (`test/widget_test.dart`, `test/components_test.dart`, `test/screenshots_test.dart`):
- **`test/widget_test.dart` (2 tests)**: Student/Parent OTP sign-in, Home (no fee balance), Fees tab, Homework submission; Teacher login, attendance save, homework publish, sign-out confirmation dialog.
- **`test/components_test.dart` (5 tests)**: `StatusChip` light/dark labels, `PrimaryButton` idle tap + disabled loading state, `EmptyState`/`ErrorState` callbacks, 6-digit `OtpInput` completion, `ComponentGalleryScreen` at `320x640` (`1.3x` text scale, 0 overflows).
- **`test/screenshots_test.dart` (2 tests)**: Light/Dark golden screenshot verification (`360x800`) + full Student & Teacher portal traversal at `320x640` (`1.3x` text scale, 0 layout overflows).
- Final test result: **`+9: All tests passed!`** (0 failed, 0 skipped).

---

## 5. Generated Screenshots (`docs/screenshots/`)
1. `docs/screenshots/01_login_light.png` — Auth Login (Light, `360x800`)
2. `docs/screenshots/02_login_dark.png` — Auth Login (Dark, `360x800`)
3. `docs/screenshots/03_component_gallery_light.png` — Design System Gallery (Light, `360x800`)
4. `docs/screenshots/04_student_home_light.png` — Student Home (Light, `360x800`)
5. `docs/screenshots/05_student_attendance_light.png` — Student Attendance Calendar (Light, `360x800`)
6. `docs/screenshots/06_student_fees_light.png` — Student Fees (Light, `360x800`)
7. `docs/screenshots/07_student_homework_light.png` — Student Homework (Light, `360x800`)
8. `docs/screenshots/08_student_home_dark.png` — Student Home (Dark, `360x800`)
9. `docs/screenshots/09_student_results_light.png` — Exam Results (Light, `360x800`)
10. `docs/screenshots/10_student_profile_dark.png` — Profile & Settings (Dark, `360x800`)
11. `docs/screenshots/11_teacher_home_light.png` — Teacher Home (Light, `360x800`)
12. `docs/screenshots/12_teacher_attendance_light.png` — Teacher Attendance Register (Light, `360x800`)
13. `docs/screenshots/13_teacher_attendance_dark.png` — Teacher Attendance Register (Dark, `360x800`)

---

## 6. Known Limitations & Next Recommendations
- **Hardware / Emulator Verification**: Once an Android AVD or physical test device is attached, run `flutter run` in `apps/mobile/` to visually inspect live Razorpay checkout sheet overlays and soft-keyboard insets during long-form scrolling (`TeacherMarksScreen`, `LeaveScreen`).
- **Golden Test Strictness in CI**: Because Flutter golden PNG rendering varies slightly by host OS rasterizer, run `flutter test --update-goldens` on Linux/macOS CI or exclude `screenshots_test.dart` raster comparison when switching platforms.
