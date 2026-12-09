# Upstream files Flow edits

Flow code lives in `app/flow/**` and in new route files. These upstream files carry
small hooks into it and will conflict on an upstream pull. Keep this list current.

| File | Why |
|---|---|
| `app/routes/(authenticated)/(home)/_layout.tsx` | Uses `app/flow/tab_bar/perch_tab_bar.tsx` instead of upstream's TabBar; adds the `today` tab first; `lazy: false` on `channel_list` so its shared home effects (SecurityManager, deep links, team and channel alerts) still run at launch when the app opens on Today. |
| `app/routes/(authenticated)/(home)/index.tsx` | Redirects to `today` instead of `channel_list`, except for deep-link and notification launches, which still go to `channel_list` with their launch props. |

New route files (not upstream): `app/routes/(authenticated)/(home)/today.tsx`.

Upstream's `app/screens/home/tab_bar/**` is not edited. Mentions and Saved are still routes;
they left the bar and are linked from the Today screen.
