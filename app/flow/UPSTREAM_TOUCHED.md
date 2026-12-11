# Upstream files Flow edits

Flow code lives in `app/flow/**` and in new route files. These upstream files carry
small hooks into it and will conflict on an upstream pull. Keep this list current.

| File | Why |
|---|---|
| `app/routes/(authenticated)/(home)/_layout.tsx` | Replaces upstream's JS `Tabs` + TabBar with expo-router's `NativeTabs` (system UITabBar / Material bottom nav): Home (`index`, Today), Messages (`channel_list`), Owed, Calendar, and Search (`search`, `role='search'`, the separate glass circle on iOS 26), with SF Symbol icons and badges. Renders Flow's floating glass "+" (`app/flow/tab_bar/plus_button.tsx`) over the tabs. Listens to upstream's tab events through `app/flow/tab_bar/use_tab_events.ts`. Keeps upstream's hidden Home tab icon mounted for the iOS app-icon badge. Native tabs mount every tab at launch, so `channel_list` still runs the shared home effects (the old `lazy: false`). |
| `app/screens/home/account/components/options/index.tsx` | One line: renders `app/flow/account/more_options.tsx` (Recent mentions, Saved) between Your profile and Settings, since those two left the tab bar and Today. |
| `ios/Mattermost/Info.plist` | Adds the Google sign-in URL scheme (placeholder `com.googleusercontent.apps.FLOW_GOOGLE_REVERSED_CLIENT_ID`). Upstream's `UIDesignRequiresCompatibility = true` (added in #9149) is removed so the app gets the iOS 26 design: the floating Liquid Glass tab bar, glass navigation bars, sheets, alerts and switches. |
| `app/routes/(authenticated)/(home)/channel_list.tsx` | Renders Flow's Messages list (`app/flow/messages`). Upstream's `ChannelList` stays mounted inside a `display: none` view so its effects (team selection, ToS, user refetch, back handler, app review) still run. |
| `app/routes/+native-intent.ts` | Ignores the Google Calendar sign-in redirect (`com.googleusercontent.apps.…`) so it is never treated as a deep link. |
| `app/routes/(authenticated)/(home)/index.tsx` | Was a redirect; now IS the Home tab and renders Today (native tabs cannot focus a hidden route). A deep-link or notification launch still navigates to `channel_list` with its launch props; any other launch type (add-server after a login) stays on Home. |
| `app/init/launch.ts` | A cold `Launch.Normal` start no longer restores the last viewed channel or thread: that navigation goes through `channel_list` and focused the Messages tab, so the app opened on Messages instead of Home. |
| `index.tsx` | After the Hermes `Intl.DateTimeFormat` polyfill, sets its default time zone to the device's (`react-native-localize` `getTimeZone`). The polyfill defaults to UTC, so any `intl.formatTime` without an explicit `timeZone` (all of Flow's) printed UTC times: 12:45 PM in Dubai showed as 8:45 AM. |

New route files (not upstream):
- `app/routes/(authenticated)/(home)/owed.tsx`, `calendar.tsx` — the Owed and Calendar tabs.
- `app/routes/(authenticated)/flow_account.tsx`, `flow_mentions.tsx`, `flow_saved.tsx` —
  upstream's Account, Recent mentions and Saved screens, opened as modal sheets over the tabs
  (`SHEETS` in `app/flow/constants.ts`; `NAVIGATE_TO_TAB` for those screens opens the sheet).

Upstream's `app/screens/home/tab_bar/**` is not edited. Upstream's `(home)/search.tsx` is the Search
tab, unedited. `account.tsx`, `mentions.tsx` and `saved_messages.tsx` route files are not edited or
deleted; they are just not declared in the native tab layout, so they are not routes any more. Account
opens from the avatar on the Messages header; Mentions and Saved from the Account sheet.
