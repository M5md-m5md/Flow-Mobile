// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {changeOpacity, getComponents} from '@utils/theme';

// Majlis palette (warm canvas, forest-green accent) from Muhammad's iPhone prototype; `blue` is the accent slot.
// Was: iOS system colours (UIColor.system*, grouped backgrounds) for the Today screen. Text comes from the
// app theme; the accent is systemBlue as in Option A, and tiles and grouped backgrounds have no theme slot.
const LIGHT = {blue: '#22663F', bg: '#F2F2EE', cell: '#F2F2EE', fill: 'rgba(22,25,27,0.06)', green: '#22663F', red: '#C0392B', orange: '#8A6A12', purple: '#7A5C99', indigo: '#3D5A80', teal: '#0F3530', gray: '#6E7275', onAccent: '#FFFFFF'};
const DARK = {blue: '#6CC08A', bg: '#0E1211', cell: '#0E1211', fill: 'rgba(236,236,231,0.10)', green: '#6CC08A', red: '#E05A4B', orange: '#D4A83A', purple: '#B79BD6', indigo: '#8FA9CC', teal: '#2F7D50', gray: '#8E9295', onAccent: '#0E1211'};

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
    };
}

// Shared pieces of the flat list (Majlis: full-width rows on the canvas, hairlines between and around).
export const GROUP_RADIUS = 0;
export const groupStyles = (c: ReturnType<typeof iosColors>) => ({
    group: {backgroundColor: c.cell, borderTopWidth: 0.5, borderBottomWidth: 0.5, borderColor: c.separator, overflow: 'hidden' as const},
    groupHead: {flexDirection: 'row' as const, justifyContent: 'space-between' as const, paddingHorizontal: 16, paddingTop: 20, paddingBottom: 6},
    groupHeadText: {fontSize: 13, color: c.label2, textTransform: 'uppercase' as const},
    cell: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingHorizontal: 16, minHeight: 44},
    cellText: {flex: 1, fontSize: 17, color: c.label},
    cellValue: {fontSize: 17, color: c.label2},
    iconTile: {width: 30, height: 30, borderRadius: 8, alignItems: 'center' as const, justifyContent: 'center' as const},
    separator: {height: 0.5, backgroundColor: c.separator},
});

// iOS Large Title (34/41 bold), as the Today screen's title. Shared by the sign-in screens.
export const LARGE_TITLE = {fontSize: 34, lineHeight: 41, fontWeight: '700' as const, letterSpacing: 0.4};
