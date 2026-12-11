# Source from the repository root: source scripts/android-env.sh
# Existing custom locations take precedence. No shell profiles are modified.
if [ -z "${JAVA_HOME:-}" ] && [ -x "$HOME/.local/share/servoryx/jdk-17/bin/java" ]; then
  export JAVA_HOME="$HOME/.local/share/servoryx/jdk-17"
fi
export ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
# Older tools may still read ANDROID_SDK_ROOT; keep both names consistent.
export ANDROID_SDK_ROOT="$ANDROID_HOME"
if [ -n "${JAVA_HOME:-}" ]; then
  export PATH="$JAVA_HOME/bin:$PATH"
fi
export PATH="$ANDROID_HOME/cmdline-tools/24.0/bin:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
