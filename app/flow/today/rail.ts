// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

// Pure layout for Today's calendar rail (perch-iphone.html renderToday). No React.

export const R0 = 7; // 7 AM
export const R1 = 20; // 8 PM

/** Where an hour (decimal) sits on the rail, in percent, clamped to the rail. */
export const railPct = (h: number) => Math.min(100, Math.max(0, ((h - R0) / (R1 - R0)) * 100));

export type RailLabel = {h: number; txt: string; cls?: 'b' | 'g'};

const ANCHORS: RailLabel[] = [{h: 8, txt: '8a'}, {h: 11, txt: '11a'}, {h: 14, txt: '2p'}, {h: 17, txt: '5p'}];

/** "now", the next meeting (bold) and the pending invite (green) carry a time; hour anchors fill the gaps. */
export function railLabels(now: number, next?: {h: number; txt: string}, invite?: {h: number; txt: string}): RailLabel[] {
    const lab: RailLabel[] = [{h: now, txt: 'now', cls: 'b'}];
    if (next) {
        lab.push({...next, cls: 'b'});
    }
    if (invite) {
        lab.push({...invite, cls: 'g'});
    }
    const free = ANCHORS.filter((a) => !lab.some((l) => Math.abs(railPct(l.h) - railPct(a.h)) < 8));
    return [...free, ...lab];
}
