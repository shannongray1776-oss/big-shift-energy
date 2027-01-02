# Big Shift Energy Android app (Trusted Web Activity)

This mirrors HP Staffing’s Play approach: a Trusted Web Activity around the live site, Digital Asset Links, and Play App Signing. HP’s Android project was not stored in the HP repo; HP publishes `/.well-known/assetlinks.json` for package `app.bigshiftenergy.hpstaffing`. BSE uses the same TWA + asset links pattern.

- Package: `app.bigshiftenergy.bse`
- Launch URL: `https://bigshiftenergy.app/app?android=1`
- Host: `bigshiftenergy.app`
- Minimum SDK: 24
- Target SDK: 36
- Current upload: versionCode 3, versionName 1.0.2

## Build

```bash
# from repo root, after creating a NEW BSE upload key (never reuse HP keys)
cd android
./gradlew bundleRelease
```

The release AAB is `android/app/build/outputs/bundle/release/app-release.aab`.

Signing reads `android/keystore.properties` (gitignored):

```
storeFile=upload.keystore
storePassword=...
keyAlias=bse-upload
keyPassword=...
```

Never commit the keystore or passwords.
