# Upstream files Flow edits

Flow code lives in `app/flow/**` and in new route files. These upstream files carry
small hooks into it and will conflict on an upstream pull. Keep this list current.

| File | Why |
|---|---|
| `app/routes/(authenticated)/(home)/_layout.tsx` | Replaces upstream's JS `Tabs` + TabBar with expo-router's `NativeTabs` (system UITabBar / Material bottom nav): Home (`index`, Today), DMs (`channel_list`), Tasks, Calendar, with SF Symbol icons and badges. Listens to upstream's tab events through `app/flow/tab_bar/use_tab_events.ts`. Keeps upstream's hidden Home tab icon mounted for the iOS app-icon badge. Native tabs mount every tab at launch, so `channel_list` still runs the shared home effects (the old `lazy: false`). |
| `app/screens/home/account/components/options/index.tsx` | One line: renders `app/flow/account/more_options.tsx` (Recent mentions, Saved) between Your profile and Settings, since those two left the tab bar and Today. |
| `ios/Mattermost/Info.plist` | Upstream's `UIDesignRequiresCompatibility = true` (added in #9149) is removed so the app gets the iOS 26 design: the floating Liquid Glass tab bar, glass navigation bars, sheets, alerts and switches. |
| `app/routes/(authenticated)/(home)/index.tsx` | Was a redirect; now IS the Home tab and renders Today (native tabs cannot focus a hidden route). A deep-link or notification launch still navigates to `channel_list` with its launch props. |

New route files (not upstream):
- `app/routes/(authenticated)/(home)/tasks.tsx`, `calendar.tsx` — placeholder tabs.
- `app/routes/(authenticated)/flow_search.tsx`, `flow_account.tsx`, `flow_mentions.tsx`, `flow_saved.tsx` —
  upstream's Search, Account, Recent mentions and Saved screens, opened as modal sheets over the tabs
  (`SHEETS` in `app/flow/constants.ts`; `NAVIGATE_TO_TAB` for those screens opens the sheet).

Upstream's `app/screens/home/tab_bar/**` is not edited. Upstream's `(home)/search.tsx`, `account.tsx`,
`mentions.tsx` and `saved_messages.tsx` route files are not edited or deleted; they are just not
declared in the native tab layout, so they are not routes any more. Search and Account open from the
Today header; Mentions and Saved from the Account sheet.
