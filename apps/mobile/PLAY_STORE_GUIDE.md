# Google Play Store Release Guide (`apps/mobile`)

This Flutter project is configured for Google Play Store distribution (`applicationId: com.schoolerp.parent`).

## 1. Prerequisites
Ensure Android Studio's **Android SDK Command-line Tools (latest)** is installed in SDK Manager (`cmdline-tools`), then run:

```bash
flutter doctor --android-licenses
```

## 2. Create Your Upload Keystore (One-Time)
Run inside `apps/mobile/android/`:

```bash
keytool -genkey -v -keystore upload-keystore.jks -storetype JKS -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```

Copy `android/key.properties.example` to `android/key.properties` and fill in your passwords. (`key.properties` and `*.jks` are gitignored.)

## 3. Build Play Store App Bundle (`.aab`)
Run inside `apps/mobile/`:

```bash
flutter build appbundle --release
```

Output file for Play Console:
`apps/mobile/build/app/outputs/bundle/release/app-release.aab`

For direct sideload APK testing:

```bash
flutter build apk --release
```
