// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {railLabels, railPct} from './rail';

describe('calendar rail', () => {
    it('maps 7 AM to 0 % and 8 PM to 100 %, clamped', () => {
        expect(railPct(7)).toBe(0);
        expect(railPct(20)).toBe(100);
        expect(railPct(3)).toBe(0);
        expect(railPct(23)).toBe(100);
    });

    it('drops hour anchors that would collide with a timed label', () => {
        const labels = railLabels(8 + (55 / 60), {h: 10.33, txt: '10:20'}, {h: 16.33, txt: '4:20'});
        expect(labels.map((l) => l.txt)).toEqual(['2p', 'now', '10:20', '4:20']);
    });
});
