#!/usr/bin/env node
'use strict';
/**
 * 1) Default mode: bundles all runtime web assets into ./www/ for Capacitor native builds
 *    (excluding server functions, git files, markdown/txt guides, and build scripts).
 * 2) --apply-android mode: copies native-android/*.kt and AndroidManifest.xml into the
 *    generated android/app/src/main/ project automatically so GitHub Actions & local builds
 *    include FocusBridge, FocusService, and MainActivity with zero manual editing.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WWW = path.join(ROOT, 'www');
const APPLY_ANDROID = process.argv.includes('--apply-android');

const EXCLUDE_DIRS = new Set([
  '.git', '.github', '.firebase', 'node_modules', 'functions',
  'server-extras', 'android', 'native-android', 'ios', 'www',
  'scripts', 'tools', 'store', 'worker', 'screenshots'
]);
const EXCLUDE_EXT = new Set(['.md', '.txt', '.csv', '.zip', '.apk', '.aab']);
const EXCLUDE_FILES = new Set([
  'firebase.json', 'firestore.rules', 'capacitor.config.json',
  'package.json', 'package-lock.json', 'index.js', 'qbank-build.js', 'ai-worker.js'
]);

function copyRecursive(src, dst) {
  if (!fs.existsSync(dst)) fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const name = entry.name;
    if (name.startsWith('.') && name !== '.well-known') continue;
    const sPath = path.join(src, name);
    const dPath = path.join(dst, name);
    if (entry.isDirectory()) {
      if (EXCLUDE_DIRS.has(name)) continue;
      copyRecursive(sPath, dPath);
    } else {
      if (EXCLUDE_FILES.has(name)) continue;
      if (EXCLUDE_EXT.has(path.extname(name).toLowerCase())) continue;
      fs.copyFileSync(sPath, dPath);
    }
  }
}

function applyAndroidNative() {
  const pkgPath = path.join(ROOT, 'android', 'app', 'src', 'main', 'java', 'com', 'aimsarthi', 'tasky');
  const manifestDst = path.join(ROOT, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
  const srcDir = path.join(ROOT, 'native-android');
  if (!fs.existsSync(path.join(ROOT, 'android', 'app'))) {
    console.log('android/ folder not generated yet. Run `npm run android:init` first.');
    return;
  }
  fs.mkdirSync(pkgPath, { recursive: true });
  ['MainActivity.kt', 'FocusBridge.kt', 'FocusService.kt'].forEach(f => {
    const s = path.join(srcDir, f);
    if (fs.existsSync(s)) {
      fs.copyFileSync(s, path.join(pkgPath, f));
      console.log('Installed native Kotlin file:', f);
    }
  });
  const mSrc = path.join(srcDir, 'AndroidManifest.xml');
  if (fs.existsSync(mSrc)) {
    fs.copyFileSync(mSrc, manifestDst);
    console.log('Installed native AndroidManifest.xml');
  }
  // Remove default Java MainActivity.java if Capacitor created one alongside MainActivity.kt
  const oldJava = path.join(pkgPath, 'MainActivity.java');
  if (fs.existsSync(oldJava)) fs.unlinkSync(oldJava);
}

if (APPLY_ANDROID) {
  applyAndroidNative();
} else {
  fs.rmSync(WWW, { recursive: true, force: true });
  copyRecursive(ROOT, WWW);
  console.log('Prepared native web bundle in ./www/');
}
