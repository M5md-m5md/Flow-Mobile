// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {groupChats, unreadCount, type ChatRow} from './group';

const row = (id: string, o: Partial<ChatRow> = {}): ChatRow => ({id, name: id, kind: 'ch', unread: false, count: 0, lastAt: 0, fav: false, ...o});

describe('Messages grouping', () => {
    const rows = [
        row('general', {lastAt: 5}),
        row('alpha', {lastAt: 1, unread: true, count: 3}),
        row('fav-ch', {fav: true, lastAt: 9}),
        row('d-old', {kind: 'dm', lastAt: 1}),
        row('d-new', {kind: 'dm', lastAt: 8, unread: true, count: 1}),
        row('g', {kind: 'group', lastAt: 4, people: 3}),
    ];

    it('puts favourites and mentioned channels in Priority, newest first', () => {
        expect(groupChats(rows).priority.map((r) => r.id)).toEqual(['fav-ch', 'alpha']);
    });

    it('lists channels by name and DMs and groups by recency, capped', () => {
        const g = groupChats(rows, 2);
        expect(g.channels.map((r) => r.id)).toEqual(['alpha', 'fav-ch', 'general']);
        expect(g.dms.map((r) => r.id)).toEqual(['d-new', 'g']);
    });

    it('counts unread conversations for the tab badge', () => {
        expect(unreadCount(rows)).toBe(2);
    });
});
