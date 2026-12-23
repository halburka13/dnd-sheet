#!/bin/bash
# Builds the unsigned app with the Android command-line tools (no Gradle). GitHub runs this; see .github/workflows/android-wallpaper.yml
set -euo pipefail
cd "$(dirname "$0")"; rm -rf out; mkdir -p out/classes
T=$(ls -d "$ANDROID_HOME"/build-tools/3[5-9]* | grep -v rc | sort -V | tail -1); J="$ANDROID_HOME/platforms/android-35/android.jar"
"$T/aapt2" compile --dir res -o out/res.zip
"$T/aapt2" link -o out/base.apk -I "$J" --manifest AndroidManifest.xml --java out/gen out/res.zip
javac -Xlint:all,-options -source 17 -target 17 -classpath "$J" -d out/classes $(find src out/gen -name '*.java')
"$T/d8" --release --min-api 26 --lib "$J" --output out $(find out/classes -name '*.class')
(cd out && zip -q base.apk classes.dex)
"$T/zipalign" -f -p 4 out/base.apk out/unsigned.apk
ls -l out/unsigned.apk
