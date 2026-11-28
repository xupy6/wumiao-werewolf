#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"
SDK="${ANDROID_BUILD_TOOLS:-/usr/lib/android-sdk/build-tools/debian}"
JAR="${ANDROID_JAR:-/root/android-tools/android-10/android.jar}"
R8="${R8_JAR:-/root/android-tools/r8.jar}"
AAPT="$SDK/aapt2"
ZIPALIGN="$SDK/zipalign"
APKSIGNER="$SDK/apksigner"
KEYSTORE_DIR="$HOME/.wumiao-signing"
KEYSTORE="$KEYSTORE_DIR/wumiao-release.jks"
PASSFILE="$KEYSTORE_DIR/pass.txt"
ALIAS="wumiao"
VERSION="1.0.1"
OUT="$ROOT/release"
BUILD="$ROOT/android/build"
ZIP=$(command -v zip || true)

if [ ! -f "$JAR" ] || [ ! -f "$R8" ]; then
  echo "缺少 Android 构建依赖: $JAR 或 $R8" >&2
  exit 1
fi
if [ -z "$ZIP" ]; then echo "缺少 zip 命令" >&2; exit 1; fi

echo "==> 构建 Web 资源"
npm run build >/dev/null

echo "==> 生成图标"
node scripts/make-android-icons.mjs >/dev/null

echo "==> 编译 Java"
rm -rf "$BUILD"
mkdir -p "$BUILD/classes" "$BUILD/dex" "$OUT"
find android/java -name '*.java' > "$BUILD/sources.txt"
javac -encoding UTF-8 -source 8 -target 8 -classpath "$JAR" -d "$BUILD/classes" @"$BUILD/sources.txt" 2>&1 | grep -v 'bootstrap class path' || true

echo "==> D8 生成 classes.dex"
find "$BUILD/classes" -name '*.class' > "$BUILD/classes.txt"
java -cp "$R8" com.android.tools.r8.D8 --min-api 24 --lib "$JAR" --output "$BUILD/dex" @"$BUILD/classes.txt"

echo "==> 编译 Android 资源"
"$AAPT" compile --dir android/res -o "$BUILD/res.zip"

# Development signing keystore (kept outside git; not the API key)
mkdir -p "$KEYSTORE_DIR"
chmod 700 "$KEYSTORE_DIR"
if [ ! -f "$PASSFILE" ]; then
  head -c 24 /dev/urandom | base64 | tr -d '\n' > "$PASSFILE"
  chmod 600 "$PASSFILE"
fi
KSPASS=$(cat "$PASSFILE")
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v -keystore "$KEYSTORE" -alias "$ALIAS" -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$KSPASS" -keypass "$KSPASS" -dname "CN=Wumiao Werewolf, OU=Indie, O=xupy6, L=Local, ST=Local, C=CN" >/dev/null
fi

build_flavor() {
  local flavor="$1"
  local manifest="$2"
  local assets="$BUILD/assets-$flavor"
  local unsigned="$BUILD/$flavor-unsigned.apk"
  local aligned="$BUILD/$flavor-aligned.apk"
  local final="$OUT/Wumiao-${VERSION}-${flavor}.apk"
  rm -rf "$assets" "$unsigned" "$aligned"
  mkdir -p "$assets"
  if [ "$flavor" = "standalone" ]; then
    cp -a dist "$assets/www"
    printf '{"mode":"standalone"}' > "$assets/app-config.json"
  else
    printf '{"mode":"local"}' > "$assets/app-config.json"
  fi
  echo "==> 打包 $flavor"
  "$AAPT" link -o "$unsigned" -I "$JAR" --manifest "android/$manifest" -A "$assets" "$BUILD/res.zip"
  (cd "$BUILD/dex" && "$ZIP" -q "$unsigned" classes.dex)
  "$ZIPALIGN" -f 4 "$unsigned" "$aligned"
  "$APKSIGNER" sign --ks "$KEYSTORE" --ks-key-alias "$ALIAS" --ks-pass "pass:$KSPASS" --key-pass "pass:$KSPASS" \
    --min-sdk-version 24 --out "$final" "$aligned"
  "$APKSIGNER" verify --verbose "$final" >/dev/null
  echo "    $(basename "$final")  $(du -h "$final" | cut -f1)  sha256=$(sha256sum "$final" | cut -d' ' -f1)"
}

build_flavor standalone AndroidManifest-standalone.xml
build_flavor local AndroidManifest-local.xml

echo
echo "APK 输出目录: $OUT"
ls -lh "$OUT"
