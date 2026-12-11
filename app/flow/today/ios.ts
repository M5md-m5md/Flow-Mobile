// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {changeOpacity, getComponents} from '@utils/theme';

// iOS system colours (UIColor.system*, grouped backgrounds) for the Today screen. Text comes from the
// app theme; the accent is systemBlue as in Option A, and tiles and grouped backgrounds have no theme slot.
const LIGHT = {blue: '#007AFF', bg: '#F2F2F7', cell: '#FFFFFF', fill: 'rgba(120,120,128,0.12)', green: '#34C759', red: '#FF3B30', orange: '#FF9500', purple: '#AF52DE', indigo: '#5856D6', teal: '#30B0C7', gray: '#8E8E93'};
const DARK = {blue: '#0A84FF', bg: '#000000', cell: '#1C1C1E', fill: 'rgba(120,120,128,0.32)', green: '#30D158', red: '#FF453A', orange: '#FF9F0A', purple: '#BF5AF2', indigo: '#5E5CE6', teal: '#40C8E0', gray: '#8E8E93'};

export function isDark(theme: Theme) {
    const {red, green, blue} = getComponents(theme.centerChannelBg);
    return ((0.299 * red) + (0.587 * green) + (0.114 * blue)) < 128;
}

export function iosColors(theme: Theme) {
    const sys = isDark(theme) ? DARK : LIGHT;
    return {
        ...sys,
        label: theme.centerChannelColor,
        label2: changeOpacity(theme.centerChannelColor, 0.6),
        label3: changeOpacity(theme.centerChannelColor, 0.3),
        separator: changeOpacity(theme.centerChannelColor, 0.16),
        accent: sys.blue,
        onAccent: '#FFFFFF',
    };
}

// Shared pieces of the inset grouped list (Settings / Mail).
export const GROUP_RADIUS = 26;
export const groupStyles = (c: ReturnType<typeof iosColors>) => ({
    group: {marginHorizontal: 16, backgroundColor: c.cell, borderRadius: GROUP_RADIUS, overflow: 'hidden' as const},
    groupHead: {flexDirection: 'row' as const, justifyContent: 'space-between' as const, paddingHorizontal: 36, paddingTop: 16, paddingBottom: 6},
    groupHeadText: {fontSize: 13, color: c.label2, textTransform: 'uppercase' as const},
    cell: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingHorizontal: 16, minHeight: 44},
    cellText: {flex: 1, fontSize: 17, color: c.label},
    cellValue: {fontSize: 17, color: c.label2},
    iconTile: {width: 30, height: 30, borderRadius: 8, alignItems: 'center' as const, justifyContent: 'center' as const},
    separator: {height: 0.5, backgroundColor: c.separator},
});

// iOS Large Title (34/41 bold), as the Today screen's title. Shared by the sign-in screens.
export const LARGE_TITLE = {fontSize: 34, lineHeight: 41, fontWeight: '700' as const, letterSpacing: 0.4};
