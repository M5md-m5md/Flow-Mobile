// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {Q, type Database} from '@nozbe/watermelondb';
import {combineLatest, type Observable} from 'rxjs';
import {map, switchMap} from 'rxjs/operators';

import {General} from '@constants';
import {MM_TABLES} from '@constants/database';
import {observeCurrentTeamId} from '@queries/servers/system';

import {queryCatchUpChannels} from '../catch_up/queries';

import type {ChatRow} from './group';
import type CategoryChannelModel from '@typings/database/models/servers/category_channel';
import type ChannelModel from '@typings/database/models/servers/channel';
import type MyChannelModel from '@typings/database/models/servers/my_channel';

const {SERVER: {CATEGORY, CATEGORY_CHANNEL, CHANNEL, MY_CHANNEL}} = MM_TABLES;

const kindOf = (type: string): ChatRow['kind'] => {
    if (type === General.DM_CHANNEL) {
        return 'dm';
    }
    return type === General.GM_CHANNEL ? 'group' : 'ch';
};

/** Every channel, DM and group the user is in on the current team, with unread state and favourites. */
export const observeChatRows = (database: Database): Observable<ChatRow[]> => observeCurrentTeamId(database).pipe(
    switchMap((teamId) => combineLatest([
        database.get<ChannelModel>(CHANNEL).query(
            Q.where('delete_at', 0),
            Q.where('team_id', Q.oneOf([teamId, ''])),
        ).observeWithColumns(['display_name']),
        database.get<MyChannelModel>(MY_CHANNEL).query(
            Q.on(CHANNEL, Q.where('team_id', Q.oneOf([teamId, '']))),
        ).observeWithColumns(['is_unread', 'mentions_count', 'message_count', 'last_post_at']),
        queryCatchUpChannels(database, teamId).observeWithColumns(['is_unread', 'mentions_count']), // unread and not muted
        database.get<CategoryChannelModel>(CATEGORY_CHANNEL).query(
            Q.on(CATEGORY, Q.and(Q.where('type', 'favorites'), Q.where('team_id', teamId))),
        ).observe(),
    ])),
    map(([channels, mine, unread, favs]) => {
        const member = new Map(mine.map((m) => [m.id, m]));
        const unreadIds = new Set(unread.map((m) => m.id));
        const favIds = new Set(favs.map((f) => f.channelId));
        const rows: ChatRow[] = [];
        for (const c of channels) {
            const m = member.get(c.id);
            if (!m) {
                continue;
            }
            const isUnread = unreadIds.has(c.id);
            rows.push({
                id: c.id,
                name: c.displayName || c.name,
                kind: kindOf(c.type),
                priv: c.type === General.PRIVATE_CHANNEL,
                unread: isUnread,
                count: isUnread ? (m.mentionsCount || m.messageCount) : 0,
                lastAt: m.lastPostAt,
                fav: favIds.has(c.id),
                people: c.type === General.GM_CHANNEL ? c.displayName.split(',').length : undefined,
            });
        }
        return rows;
    }),
);
