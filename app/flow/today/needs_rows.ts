// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

// Pure helpers for the Needs you list on Today. No React, no database.

export const SHOWN_ROWS = 2;

/** The first rows get a full row each; the rest fold into one summary row. A summary of one is just a row. */
export function splitNeeds<T>(items: T[], shown = SHOWN_ROWS): {rows: T[]; rest: T[]} {
    if (items.length <= shown + 1) {
        return {rows: items, rest: []};
    }
    return {rows: items.slice(0, shown), rest: items.slice(shown)};
}

/** Short relative time as in Slack's Activity: now, 2m, 3h, 4d. */
export function ago(at: number, now: number): string {
    const min = Math.floor(Math.max(0, now - at) / 60000);
    if (min < 1) {
        return 'now';
    }
    if (min < 60) {
        return `${min}m`;
    }
    const hours = Math.floor(min / 60);
    return hours < 24 ? `${hours}h` : `${Math.floor(hours / 24)}d`;
}

export const initials = (name: string) => name.replace(/^[#@]/, '').split(/[\s,._-]+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

// Option A's avatar gradients (top, bottom): orange, blue, pink, green, purple.
const DISC: Array<[string, string]> = [['#E8913A', '#C9671B'], ['#4FA3E0', '#2B6FB5'], ['#D266A6', '#A23E7C'], ['#4CBF8E', '#23885D'], ['#9C7BE0', '#6A4BB8']];

/** A stable gradient per seed (a user id, else a name) for the initials avatar. */
export function discColor(seed: string): [string, string] {
    let h = 0;
    for (const ch of seed) {
        h = ((h * 31) + ch.charCodeAt(0)) | 0;
    }
    return DISC[Math.abs(h) % DISC.length];
}
