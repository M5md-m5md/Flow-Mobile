// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {Q, type Database} from '@nozbe/watermelondb';
import {combineLatest, of as of$, type Observable} from 'rxjs';
import {map, switchMap} from 'rxjs/operators';

import {General} from '@constants';
import {MM_TABLES} from '@constants/database';
import {observeCurrentTeamId} from '@queries/servers/system';
import {observeIsCRTEnabled, queryThreads} from '@queries/servers/thread';

import type {DeckItem} from './deck';
import type MyChannelModel from '@typings/database/models/servers/my_channel';
import type ThreadModel from '@typings/database/models/servers/thread';

const {SERVER: {CHANNEL, MY_CHANNEL, MY_CHANNEL_SETTINGS}} = MM_TABLES;

// Muted = mark_unread 'mention' (same test as observeMyChannelMentionCount). Muted channels are
// left out even when they hold a mention.
const NOT_MUTED = Q.on(MY_CHANNEL_SETTINGS, Q.where('notify_props', Q.notLike('%"mark_unread":"mention"%')));

/**
 * Unread channels, DMs and GMs for the Catch up deck. Unlike upstream's queryMyChannelUnreads
 * (whose `mentions_count >= 0` matches every channel) this only returns channels with something new.
 */
export const queryCatchUpChannels = (database: Database, teamId: string) => {
    return database.get<MyChannelModel>(MY_CHANNEL).query(
        Q.on(CHANNEL, Q.and(
            Q.where('delete_at', 0),
            Q.where('team_id', Q.oneOf([teamId, ''])),
        )),
        NOT_MUTED,
        Q.or(
            Q.where('is_unread', true),
            Q.where('mentions_count', Q.gt(0)),
        ),
        Q.sortBy('last_post_at', Q.desc),
    );
};

/** Unread DMs and GMs (not muted, any team) for the DMs tab badge. */
export const observeUnreadDmCount = (database: Database) => {
    return database.get<MyChannelModel>(MY_CHANNEL).query(
        Q.on(CHANNEL, Q.and(
            Q.where('delete_at', 0),
            Q.where('type', Q.oneOf([General.DM_CHANNEL, General.GM_CHANNEL])),
        )),
        NOT_MUTED,
        Q.or(
            Q.where('is_unread', true),
            Q.where('mentions_count', Q.gt(0)),
        ),
    ).observeCount();
};

export const queryCatchUpThreads = (database: Database, teamId: string) => {
    return queryThreads(database, {teamId, onlyUnreads: true, includeDmGm: true});
};

const toItems = (myChannels: MyChannelModel[], threads: ThreadModel[], teamId: string): DeckItem[] => {
    const items: DeckItem[] = [
        ...myChannels.map((m) => ({
            key: `c:${m.id}`,
            kind: 'channel' as const,
            channelId: m.id,
            teamId,
            lastAt: m.lastPostAt,
            mentions: m.mentionsCount,
        })),
        ...threads.map((t) => ({
            key: `t:${t.id}`,
            kind: 'thread' as const,
            threadId: t.id,
            teamId,
            lastAt: t.lastReplyAt,
            mentions: t.unreadMentions,
        })),
    ];
    return items.sort((a, b) => b.lastAt - a.lastAt);
};

/** Snapshot, taken once when the deck opens: new messages do not reshuffle an open deck. */
export const fetchCatchUpItems = async (database: Database, teamId: string, isCRTEnabled: boolean): Promise<DeckItem[]> => {
    const [myChannels, threads] = await Promise.all([
        queryCatchUpChannels(database, teamId).fetch(),
        isCRTEnabled ? queryCatchUpThreads(database, teamId).fetch() : Promise.resolve([]),
    ]);
    return toItems(myChannels, threads, teamId);
};

/** Live list for the entry card and the tab badge (outside the deck). */
export const observeCatchUpItems = (database: Database): Observable<DeckItem[]> => {
    return combineLatest([observeCurrentTeamId(database), observeIsCRTEnabled(database)]).pipe(
        switchMap(([teamId, crt]) => combineLatest([
            queryCatchUpChannels(database, teamId).observeWithColumns(['is_unread', 'mentions_count', 'last_post_at']),
            crt ? queryCatchUpThreads(database, teamId).observeWithColumns(['unread_replies', 'unread_mentions', 'last_reply_at']) : of$([]),
        ]).pipe(map(([m, t]) => toItems(m, t, teamId)))),
    );
};
