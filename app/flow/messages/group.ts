// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

// Pure grouping for the Messages tab (Priority, Channels, Direct messages, as in Slack). No React.

export type ChatRow = {
    id: string;
    name: string;
    kind: 'ch' | 'dm' | 'group';
    priv?: boolean;
    unread: boolean; // unread and not muted
    count: number; // the number on the green pill; 0 = none
    lastAt: number;
    fav: boolean;
    people?: number; // group messages
};

// shortcut: only the 20 most recent DMs and groups are listed, like Slack's sidebar. Add "show more"
// if people miss older ones.
export const DM_CAP = 20;

export type ChatGroups = {priority: ChatRow[]; channels: ChatRow[]; dms: ChatRow[]};

const byRecent = (a: ChatRow, b: ChatRow) => b.lastAt - a.lastAt;
const byName = (a: ChatRow, b: ChatRow) => a.name.localeCompare(b.name);

/** Priority = favourites plus anything that mentions you (also listed in its own section). */
export function groupChats(rows: ChatRow[], dmCap = DM_CAP): ChatGroups {
    const mentioned = (r: ChatRow) => r.unread && r.count > 0 && r.kind === 'ch';
    return {
        priority: rows.filter((r) => r.fav || mentioned(r)).sort(byRecent),
        channels: rows.filter((r) => r.kind === 'ch').sort(byName),
        dms: rows.filter((r) => r.kind !== 'ch').sort(byRecent).slice(0, dmCap),
    };
}

/** The tab badge: unread conversations, as in the design's Messages badge. */
export const unreadCount = (rows: ChatRow[]) => rows.filter((r) => r.unread).length;
