// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {Q, type Database} from '@nozbe/watermelondb';
import {combineLatest, from, type Observable} from 'rxjs';
import {map, switchMap} from 'rxjs/operators';

import {General} from '@constants';
import {MM_TABLES} from '@constants/database';
import {observeCurrentTeamId, observeCurrentUserId} from '@queries/servers/system';

import {queryCatchUpChannels} from '../catch_up/queries';
import {channelNames} from '../perch/names';

import type {ChatRow} from './group';
import type CategoryChannelModel from '@typings/database/models/servers/category_channel';
import type ChannelModel from '@typings/database/models/servers/channel';
import type MyChannelModel from '@typings/database/models/servers/my_channel';
import type UserModel from '@typings/database/models/servers/user';

const {SERVER: {CATEGORY, CATEGORY_CHANNEL, CHANNEL, MY_CHANNEL, USER}} = MM_TABLES;

const kindOf = (type: string): ChatRow['kind'] => {
    if (type === General.DM_CHANNEL) {
        return 'dm';
    }
    return type === General.GM_CHANNEL ? 'group' : 'ch';
};

const withChannelNames = async (database: Database, me: string, channels: ChannelModel[], mine: MyChannelModel[], unread: MyChannelModel[], favs: CategoryChannelModel[]) =>
    [channels, mine, unread, favs, await channelNames(database, channels, me)] as const;

/**
 * Every channel, DM and group the user is in on the current team, with unread state and favourites.
 * DMs and groups are named by their people's full names (perch/names).
 */
export const observeChatRows = (database: Database): Observable<ChatRow[]> => combineLatest([observeCurrentTeamId(database), observeCurrentUserId(database)]).pipe(
    switchMap(([teamId, me]) => combineLatest([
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
        database.get<UserModel>(USER).query().observeWithColumns(['first_name', 'last_name', 'nickname']), // renames a DM once its person loads
    ]).pipe(switchMap(([channels, mine, unread, favs]) => from(withChannelNames(database, me, channels, mine, unread, favs))))),
    map(([channels, mine, unread, favs, names]) => {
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
                name: names.get(c.id) ?? (c.displayName || c.name),
                kind: kindOf(c.type),
                priv: c.type === General.PRIVATE_CHANNEL,
                unread: isUnread,
                count: isUnread ? (m.mentionsCount || m.messageCount) : 0,
                lastAt: m.lastPostAt,
                fav: favIds.has(c.id),
                people: c.type === General.GM_CHANNEL ? (names.get(c.id) ?? c.displayName).split(',').length : undefined,
            });
        }
        return rows;
    }),
);
