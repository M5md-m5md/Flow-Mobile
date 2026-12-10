// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {ago, discColor, initials, splitNeeds} from './needs_rows';

describe('splitNeeds', () => {
    it('shows two rows and folds the rest into the summary', () => {
        expect(splitNeeds([1, 2, 3, 4, 5])).toEqual({rows: [1, 2], rest: [3, 4, 5]});
    });

    it('never makes a summary of one: three items are three rows', () => {
        expect(splitNeeds([1, 2, 3])).toEqual({rows: [1, 2, 3], rest: []});
        expect(splitNeeds([1])).toEqual({rows: [1], rest: []});
        expect(splitNeeds([])).toEqual({rows: [], rest: []});
    });
});

describe('ago', () => {
    const now = 1_000_000_000;
    it('formats minutes, hours and days', () => {
        expect(ago(now - 20_000, now)).toBe('now');
        expect(ago(now - (2 * 60_000), now)).toBe('2m');
        expect(ago(now - (3 * 3_600_000), now)).toBe('3h');
        expect(ago(now - (50 * 3_600_000), now)).toBe('2d');
        expect(ago(now + 60_000, now)).toBe('now'); // clock skew
    });
});

describe('initials and discColor', () => {
    it('takes two initials and a stable colour', () => {
        expect(initials('#wps-2026')).toBe('W2');
        expect(initials('Muhammad Mansoor')).toBe('MM');
        expect(discColor('Nadia')).toBe(discColor('Nadia'));
    });
});
