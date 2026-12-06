# SkinGrad for iPhone and Android

The Expo app uses the native still-photo camera, the existing account database, and the same browser-based RGB analyser used by SkinGrad. It supports sign-in, photo quality checks, saved scan history, ingredient suggestions, and PDF export. The versioned analyser page runs in an isolated WebView on the device. It receives the camera JPEG locally and returns scores and a cropped face. The original camera file is deleted from the app's cache after processing. Only the report and cropped preview are synced; visibility of that preview in the CRM is set per scan.

## Run a device build

From this directory with Node.js 24 or newer:

```sh
npm ci
npm run typecheck
npm run build:js
npm run start
```

Open the development server on a physical iPhone or Android device with an Expo Go version for SDK 58 or use a native development build. For local native development, use `npm run ios` with Xcode and signing configured, or `npm run android` with the Android SDK, Java, and a device connected. To distribute an internal build, link this app to your Expo account and run `eas build --platform all --profile preview` after configuring signing. Bundling JavaScript alone does not produce installable apps.

The default analyser and public authentication settings come from `https://www.skingrad.com/mobile-analysis` and `https://www.skingrad.com/api/mobile-config`. Set public overrides in `.env.local` only for a different authorised backend. Never bundle a service-role key. Native email sign-in links use PKCE and require `skingrad://auth` in the project's allowed auth redirects. Existing accounts with a password can sign in without that redirect change. The website, app and CRM read the same account-owned scan rows.

## Capture and comparison

The camera requests a high-resolution still, turns off EXIF export, and preserves orientation. The app requests a supported 4:3 capture format when available, limits the copy submitted to the on-device analyser to 2,400 pixels on its longest edge, and uses the same quality checks and facial scoring as the website. The photo remains on the phone during analysis. Model assets are downloaded over HTTPS.

Run the controlled benchmark from the repository root with Python + Pillow and Node.js 24 or newer:

```sh
python3 apps/mobile/benchmark/fixtures.py /tmp/skingrad-mobile-rgb-benchmark
node apps/mobile/benchmark/compare.mjs /tmp/skingrad-mobile-rgb-benchmark
```

Six synthetic colour-pattern fixtures simulate a higher-detail still and a softer, lower-resolution video frame. Both are processed by the same RGB algorithm and compared with reference images. A lower score deviation measures repeatability on those fixtures. Zone hit rates measure localisation of injected patches. This experiment does not measure phone hardware performance or clinical accuracy.

| Input | Mean absolute score deviation | Redness zone | Darker-contrast zone |
| --- | ---: | ---: | ---: |
| Higher-detail still simulation | 0.54/100 | 5/6 | 6/6 |
| Video-frame simulation | 12.49/100 | 5/6 | 6/6 |

The paired experiment compares 72 score estimates across six fixtures and 12 signals. The localisation result was unchanged.

For the handset comparison, pair app and web captures on the same phone, camera position, light and subject. Alternate which comes first. Record accepted first-attempt rate, blur/glare and exposure outcomes, the within-pair score difference, and agreement with independently annotated visible zones. Report results by phone, lighting and skin-tone range, keeping photo sharing off unless separately authorised.
