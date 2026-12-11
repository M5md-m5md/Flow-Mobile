// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

// Pure layout for Today's calendar rail (perch-iphone.html renderToday). No React.

export const R0 = 7; // 7 AM
export const R1 = 20; // 8 PM

/** Where an hour (decimal) sits on the rail, in percent, clamped to the rail. */
export const railPct = (h: number) => Math.min(100, Math.max(0, ((h - R0) / (R1 - R0)) * 100));

export type RailLabel = {h: number; txt: string; cls?: 'b' | 'g'};
export type PlacedLabel = RailLabel & {x: number; w: number}; // x: the text's centre, in px from the rail's left

const ANCHORS: RailLabel[] = [{h: 8, txt: '8a'}, {h: 11, txt: '11a'}, {h: 14, txt: '2p'}, {h: 17, txt: '5p'}];

// shortcut: text width is estimated from the character count (12 pt, bold digits and "now" at most
// ~0.65 em), not measured. Measure with onTextLayout if the label font or the strings change.
const CHAR_EM = 0.65;
const GAP = 6;

/**
 * "now", the next meeting (bold) and the pending invite (green) carry a time; hour anchors fill the gaps.
 * Labels are placed in that priority order and a label that would touch one already placed is
 * dropped, so nothing overlaps: "now" wins over the next meeting's time (the summary line has it),
 * and both win over an hour anchor. Each label is kept inside the rail's width.
 */
export function railLabels(width: number, now: number, next?: {h: number; txt: string}, invite?: {h: number; txt: string}, fontSize = 12): PlacedLabel[] {
    const wanted: RailLabel[] = [{h: now, txt: 'now', cls: 'b'}];
    if (next) {
        wanted.push({...next, cls: 'b'});
    }
    if (invite) {
        wanted.push({...invite, cls: 'g'});
    }
    wanted.push(...ANCHORS);

    const placed: PlacedLabel[] = [];
    for (const l of wanted) {
        const w = Math.ceil(l.txt.length * fontSize * CHAR_EM);
        if (w > width) {
            continue;
        }
        const x = Math.min(width - (w / 2), Math.max(w / 2, (railPct(l.h) / 100) * width));
        if (!placed.some((o) => Math.abs(o.x - x) < ((o.w + w) / 2) + GAP)) {
            placed.push({...l, x, w});
        }
    }
    return placed;
}
