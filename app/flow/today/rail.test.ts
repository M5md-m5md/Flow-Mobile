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

    const txt = (labels: Array<{txt: string}>) => labels.map((l) => l.txt).sort();
    const noOverlap = (labels: Array<{x: number; w: number}>, width: number) => {
        const sorted = [...labels].sort((a, b) => a.x - b.x);
        sorted.forEach((l, i) => {
            expect(l.x - (l.w / 2)).toBeGreaterThanOrEqual(0);
            expect(l.x + (l.w / 2)).toBeLessThanOrEqual(width);
            if (i) {
                const prev = sorted[i - 1];
                expect(prev.x + (prev.w / 2)).toBeLessThan(l.x - (l.w / 2));
            }
        });
    };

    it('drops hour anchors that would collide with a timed label', () => {
        const labels = railLabels(400, 8 + (55 / 60), {h: 10.33, txt: '10:20'}, {h: 16.33, txt: '4:20'});
        expect(txt(labels)).toEqual(['10:20', '2p', '4:20', '8a', 'now']);
        noOverlap(labels, 400);
    });

    it('keeps "now" and drops a next meeting that starts at the same moment (the screenshot case)', () => {
        const labels = railLabels(340, 12.73, {h: 12.75, txt: '12:45'});
        expect(txt(labels)).toEqual(['11a', '2p', '5p', '8a', 'now']);
        noOverlap(labels, 340);
    });

    it('never overlaps or clips, at any width and any hour', () => {
        for (const width of [120, 200, 280, 340, 400]) {
            for (let h = 6; h <= 21; h += 0.25) {
                noOverlap(railLabels(width, h, {h: h + 0.5, txt: '12:45'}, {h: h + 1, txt: '1:15'}), width);
            }
        }
    });

    it('keeps the edge labels inside the rail', () => {
        const [now] = railLabels(300, 20);
        expect(now.txt).toBe('now');
        expect(now.x + (now.w / 2)).toBe(300);
    });
});
