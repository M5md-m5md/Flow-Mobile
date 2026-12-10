// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {Screens} from '@constants';

import type {AvailableScreens} from '@typings/screens/navigation';

// Route name of the Home tab (Today): app/routes/(authenticated)/(home)/index.tsx
export const TODAY = 'index' as AvailableScreens;

// Screens that left the tab bar. They open as sheets over the tabs from these routes in
// app/routes/(authenticated)/. Upstream's (home)/<name>.tsx routes stay but are not in the bar.
export const SHEETS: Record<string, string> = {
    [Screens.SEARCH]: 'flow_search',
    [Screens.ACCOUNT]: 'flow_account',
    [Screens.MENTIONS]: 'flow_mentions',
    [Screens.SAVED_MESSAGES]: 'flow_saved',
};
