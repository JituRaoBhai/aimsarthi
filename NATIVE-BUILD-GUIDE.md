# Tasky Upgrade & Native Android/iOS Build Guide (v38)

## 1. Upload to GitHub (Upgrade Engine + Native App Files)
Unzip `aimsarthi-upgrade-pack.zip` directly into the root of your `aimsarthi-main` repository (overwrite existing files when prompted), then commit and push to GitHub:

```bash
git add .
git commit -m "v38: Dual-layer self-learning exam engine + Native Android/iOS Capacitor app"
git push origin main
```

## 2. Deploy Self-Learning Backend to Firebase
Run these commands from your project root so Firestore accepts anonymized telemetry and runs the nightly Indian exam model aggregator:

```bash
firebase deploy --only firestore:rules,hosting
cd functions && npm install && cd ..
firebase deploy --only functions
```

> **Free Spark Plan Note:** Even if you do not deploy Cloud Functions (Blaze plan), Layer 1 (on-device personal pace calibration, 14-day completion adaptation, auto weak-topic detection, FSRS spaced repetition, cognitive interleaving, and 3-phase exam pacing) works 100% locally and offline for every user immediately.

## 3. Get Your Native Android APK (No Android Studio Needed!)
Because `.github/workflows/build-android.yml` is included:
1. Push these files to your GitHub repository.
2. Open your repo on GitHub → click the **Actions** tab → open **Build Native Android App (APK & AAB)**.
3. Once green (~3 minutes), scroll to **Artifacts** and download **`Tasky-Android-APK`**.
4. Install `app-debug.apk` directly on any Android phone — it opens as a true native app (bundled offline assets, no browser bar, native back button, native status bar, Focus Mode DND/Usage bridge).

## 4. Build a Signed Play Store Release (.aab) Locally
When you are ready to publish on Google Play Store (like YouTube, not a PWA/TWA):
```bash
npm install
npm run android:init
npm run android:open
```
In Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle (.aab)**.

## 5. Build for iOS (Mac + Xcode)
```bash
npm install
npm run ios:init
npx cap open ios
```
