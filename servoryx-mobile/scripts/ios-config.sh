#!/bin/sh
set -eu
MOBILE_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
if [ -f "$MOBILE_ROOT/ios/.xcode.env" ]; then . "$MOBILE_ROOT/ios/.xcode.env"; fi
if [ -f "$MOBILE_ROOT/ios/.xcode.env.local" ]; then . "$MOBILE_ROOT/ios/.xcode.env.local"; fi
case "$CONFIGURATION" in
  DebugCustomer) audience=customer; mode=debug ;;
  DebugCompany) audience=company; mode=debug ;;
  ReleaseCustomer) audience=customer; mode=release ;;
  ReleaseCompany) audience=company; mode=release ;;
  *) printf '%s\n' 'Select a Servoryx Customer or Company build configuration.' >&2; exit 1 ;;
esac
case "$1" in
  public-env)
    # react-native-config otherwise lets this machine-global override win over ENVFILE.
    if [ -e /tmp/envfile ]; then
      printf '%s\n' 'The react-native-config /tmp/envfile override must be removed before building an audience.' >&2
      exit 1
    fi
    "${NODE_BINARY:-node}" "$MOBILE_ROOT/scripts/native-config.cjs" ios "$audience" "$mode"
    ;;
  firebase)
    source="$MOBILE_ROOT/ios/Firebase/$CONFIGURATION/GoogleService-Info.plist"
    output="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/GoogleService-Info.plist"
    if [ -f "$source" ]; then
      registered=$(/usr/libexec/PlistBuddy -c 'Print :BUNDLE_ID' "$source" 2>/dev/null || true)
      app_id=$(/usr/libexec/PlistBuddy -c 'Print :GOOGLE_APP_ID' "$source" 2>/dev/null || true)
      if [ "$registered" != "$PRODUCT_BUNDLE_IDENTIFIER" ] || [ -z "$app_id" ]; then
        printf '%s\n' 'Firebase registration does not match this Apple bundle ID.' >&2
        exit 1
      fi
      mkdir -p "$(dirname -- "$output")"
      install -m 644 "$source" "$output"
    elif [ -f "$output" ]; then
      # An incremental rebuild must not retain a different Firebase registration.
      rm "$output"
    fi
    ;;
  *) exit 2 ;;
esac
