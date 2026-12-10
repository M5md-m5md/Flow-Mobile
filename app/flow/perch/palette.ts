// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {useTheme} from '@context/theme';

import {isDark} from '../today/ios';

// The Perch iPhone design's palette (perch-iphone.html :root). The design has no dark mode; DARK keeps
// the same roles on a near-black warm canvas, with the greens lifted so they read on it.
const LIGHT = {
    canvas: '#F2F2EE',
    card: '#FBFBF9',
    card2: '#EAEAE5',
    line: '#E2E2DC',
    line2: '#CFCFC8',
    text: '#16191B',
    dim: '#5A5F62',
    faint: '#6E7275',
    green: '#22663F',
    greenTint: 'rgba(34,102,63,0.08)', // #22663F14
    greenTint2: 'rgba(34,102,63,0.07)', // #22663F12, the need box
    teal: '#0F3530', // primary buttons
    onTeal: '#F2F2EE',
    stop: '#B9453F',
    amber: '#8A6A12',
    red: '#C0392B',
    av: '#E6E6E0',
    railBusy: '#CFCFC8',
    railNext: '#7C807F',
    scrim: 'rgba(22,25,27,0.28)',
};

export type Palette = typeof LIGHT;

const DARK: Palette = {
    canvas: '#121413',
    card: '#1B1E1D',
    card2: '#262A28',
    line: '#2A2E2C',
    line2: '#3A3F3C',
    text: '#ECEDEA',
    dim: '#A9AEAA',
    faint: '#8C918D',
    green: '#5DBE84',
    greenTint: 'rgba(93,190,132,0.14)',
    greenTint2: 'rgba(93,190,132,0.10)',
    teal: '#2E6B5B',
    onTeal: '#F2F2EE',
    stop: '#E0675F',
    amber: '#D2A93A',
    red: '#E5534B',
    av: '#2E3230',
    railBusy: '#3E4340',
    railNext: '#9AA09C',
    scrim: 'rgba(0,0,0,0.5)',
};

export const perchPalette = (theme: Theme): Palette => (isDark(theme) ? DARK : LIGHT);

export function usePalette() {
    return perchPalette(useTheme());
}
