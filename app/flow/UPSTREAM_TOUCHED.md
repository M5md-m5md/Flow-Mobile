# Upstream files Flow edits

Flow code lives in `app/flow/**` and in new route files. These upstream files carry
small hooks into it and will conflict on an upstream pull. Keep this list current.

| File | Why |
|---|---|
| `app/routes/(authenticated)/(home)/_layout.tsx` | Replaces upstream's JS `Tabs` + TabBar with expo-router's `NativeTabs` (system UITabBar / Material bottom nav): Home (`index`, Today), DMs (`channel_list`), Tasks, Calendar, with SF Symbol icons and badges. Listens to upstream's tab events through `app/flow/tab_bar/use_tab_events.ts`. Keeps upstream's hidden Home tab icon mounted for the iOS app-icon badge. Native tabs mount every tab at launch, so `channel_list` still runs the shared home effects (the old `lazy: false`). |
| `app/screens/home/account/components/options/index.tsx` | One line: renders `app/flow/account/more_options.tsx` (Recent mentions, Saved) between Your profile and Settings, since those two left the tab bar and Today. |
| `ios/Mattermost/Info.plist` | Upstream's `UIDesignRequiresCompatibility = true` (added in #9149) is removed so the app gets the iOS 26 design: the floating Liquid Glass tab bar, glass navigation bars, sheets, alerts and switches. |
| `app/routes/(authenticated)/(home)/index.tsx` | Was a redirect; now IS the Home tab and renders Today (native tabs cannot focus a hidden route). A deep-link or notification launch still navigates to `channel_list` with its launch props. |
| `app/utils/typography.ts` (+ about 20 files that set `fontFamily` by hand, now `...fontFace(...)`) | One look: on iOS every text uses the system font (SF Pro), as Today does. `fontFace()` maps a named face to a system weight on iOS. |
| `app/constants/preferences.ts` | The default light (Denim) and dark (Onyx) themes use the iOS system colours. |
| `app/utils/buttonStyles.ts` | Pill buttons (radius 999), 50 pt tall at size `lg`, as the Today call to action. |
| `app/components/compass_icon/index.tsx` | On iOS draws the SF Symbol from `app/flow/sf_symbols.ts` for each mapped compass icon; unmapped icons keep the compass font. |
| `app/components/floating_input/*` | Rounded (12 pt) text fields. |
| `app/components/settings/{container,block}.tsx`, `app/screens/settings/about/about.tsx` | Settings screens are iOS inset grouped lists on the grouped background. About opts out (`grouped={false}`). |
| `app/screens/background.tsx` | The sign-in screens' hexagon pattern becomes the plain iOS grouped background. |
| `app/screens/{login,server,edit_server,forgot_password,mfa}/…` | Titles use the iOS Large Title (`LARGE_TITLE` in `app/flow/today/ios.ts`). |
| `app/components/post_draft/send_button/send_button.tsx` | Round 36 pt send button. |
| `app/components/option_box/{index,animated}.tsx`, `app/screens/channel/channel_post_list/intro/options/index.tsx` | Rounded (14 pt) action boxes (Favorite, Mute, Set Header, Info…). |
| `app/components/channel_actions/channel_actions.tsx` | Fix: the spacer after Mute only renders when a box follows, so Copy Link no longer gets a double gap. |
| `app/components/section_notice/index.tsx` | Rounded (14 pt) notice box, like the option boxes. |
| `app/components/settings/{bool_setting,text_setting,radio_setting/index}.tsx`, `app/screens/settings/display_theme/theme_tiles.tsx` | Setting rows use the grouped-cell colour, so dark themes show no black boxes in the grey card. |
| `app/screens/login/index.tsx` | The scroll area starts below the floating back button, so with the keyboard open the title no longer slides under the clock. |
| `app/context/theme/index.tsx` | On iOS a saved theme sets the system colour scheme, so the native tab bar, sheets and keyboard turn dark with a dark theme. |
| `app/routes/(authenticated)/_layout.tsx` | Declares the `SHEETS` routes as iOS modal sheets with a grabber. |
| `ios/Podfile`, `ios/Mattermost/AppDelegate.swift`, `ios/Mattermost/Info.plist` | Builds with the iOS 27 SDK: ExpoRouter deployment target 16.0; the UIScene life cycle (`SceneDelegate`). |

New route files (not upstream):
- `app/routes/(authenticated)/(home)/tasks.tsx`, `calendar.tsx` — placeholder tabs.
- `app/routes/(authenticated)/flow_search.tsx`, `flow_account.tsx`, `flow_mentions.tsx`, `flow_saved.tsx` —
  upstream's Search, Account, Recent mentions and Saved screens, opened as modal sheets over the tabs
  (`SHEETS` in `app/flow/constants.ts`; `NAVIGATE_TO_TAB` for those screens opens the sheet).

Upstream's `app/screens/home/tab_bar/**` is not edited. Upstream's `(home)/search.tsx`, `account.tsx`,
`mentions.tsx` and `saved_messages.tsx` route files are not edited or deleted; they are just not
declared in the native tab layout, so they are not routes any more. Search and Account open from the
Today header; Mentions and Saved from the Account sheet.
