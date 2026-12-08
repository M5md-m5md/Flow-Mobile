#!/usr/bin/env bash
# Change the Flow app identifier everywhere it is baked into the native projects.
#
#   ./scripts/flow-set-bundle-id.sh com.example.flow
#
# The current id is read from android/app/build.gradle (applicationId) and every
# occurrence of it is replaced, which also moves the derived ids:
#   <id>                        iOS app + Android applicationId
#   <id>.ShareExtension         iOS share extension
#   <id>.NotificationService    iOS notification service extension
#   group.<id>                  iOS App Group (all three targets)
#   $(AppIdentifierPrefix)<id>  iOS keychain access group
# Bundle ids are permanent once uploaded to App Store Connect: run this BEFORE
# the first `eas build -p ios`.
set -euo pipefail

NEW="${1:?usage: $0 <new.bundle.id>}"
[[ "$NEW" =~ ^[A-Za-z][A-Za-z0-9-]*(\.[A-Za-z0-9-]+)+$ ]] || { echo "not a valid bundle id: $NEW" >&2; exit 1; }
cd "$(dirname "$0")/.."

OLD=$(sed -n 's/^ *applicationId "\(.*\)"/\1/p' android/app/build.gradle)
[ -n "$OLD" ] || { echo "could not read the current applicationId" >&2; exit 1; }
[ "$OLD" != "$NEW" ] || { echo "already $NEW"; exit 0; }

FILES=(
  ios/Mattermost.xcodeproj/project.pbxproj
  ios/Mattermost/Info.plist
  ios/MattermostShare/Info.plist
  ios/NotificationService/Info.plist
  ios/Mattermost/Mattermost.entitlements
  ios/MattermostShare/MattermostShare.entitlements
  ios/NotificationService/NotificationService.entitlements
  android/app/build.gradle
  android/app/google-services.json
)

OLD_RE=${OLD//./\\.}
for f in "${FILES[@]}"; do
  sed -i.bak "s/${OLD_RE}/${NEW}/g" "$f" && rm "$f.bak"
done

echo "Changed $OLD -> $NEW in:"
grep -l "$NEW" "${FILES[@]}"
