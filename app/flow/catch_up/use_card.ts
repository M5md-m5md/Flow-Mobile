// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {Q, type Database} from '@nozbe/watermelondb';
import {useEffect, useState} from 'react';

import {fetchPostsSince, fetchPostThread} from '@actions/remote/post';
import {fetchMissingProfilesByIds} from '@actions/remote/user';
import {General} from '@constants';
import {MM_TABLES} from '@constants/database';
import DatabaseManager from '@database/manager';
import {getChannelById, getMyChannel} from '@queries/servers/channel';
import {getCurrentUserId} from '@queries/servers/system';
import {getIsCRTEnabled, getThreadById} from '@queries/servers/thread';
import {getUserById} from '@queries/servers/user';
import {displayUsername, getUserIdFromChannelName} from '@utils/user';

import {channelNames, mentionedUsers, personName, withNames} from '../perch/names';

import type {DeckItem} from './deck';
import type PostModel from '@typings/database/models/servers/post';
import type UserModel from '@typings/database/models/servers/user';

const {SERVER: {POST}} = MM_TABLES;
const SHOWN = 30; // the conversation around the first unread, as in Slack's Catch up

export type CardMessage = {
    id: string;
    message: string;
    createAt: number;
    isNew: boolean;
    author?: UserModel;
    authorName: string;
};

export type CardData = {
    tile: 'dm' | 'gm' | 'channel' | 'thread';
    title: string;
    channelName: string;
    channelId: string;
    rootId: string;
    dmUser?: UserModel;
    messages: CardMessage[];
    newCount: number;
    earlier: number;
    lastAt: number;
};

const recentPosts = (database: Database, clauses: Q.Clause[]) => database.get<PostModel>(POST).query(
    ...clauses,
    Q.where('delete_at', 0),
    Q.where('type', Q.notLike('system_%')),
    Q.sortBy('create_at', Q.desc),
    Q.take(SHOWN),
).fetch();

async function loadCard(serverUrl: string, database: Database, item: DeckItem, fetchIfEmpty: boolean): Promise<CardData | undefined> {
    const [crt, currentUserId] = await Promise.all([getIsCRTEnabled(database), getCurrentUserId(database)]);

    let channelId = item.channelId!;
    let rootId = '';
    let lastViewedAt: number;
    let newTotal: number;
    let rootPost: PostModel | undefined;
    if (item.kind === 'thread') {
        const thread = await getThreadById(database, item.threadId!);
        rootPost = await thread?.post.fetch();
        if (!thread || !rootPost) {
            return undefined;
        }
        channelId = rootPost.channelId;
        rootId = rootPost.id;
        lastViewedAt = thread.lastViewedAt;
        newTotal = thread.unreadReplies;
    } else {
        const member = await getMyChannel(database, channelId);
        lastViewedAt = member?.lastViewedAt ?? 0;
        newTotal = member?.messageCount ?? 0;
    }

    const channel = await getChannelById(database, channelId);
    if (!channel) {
        return undefined;
    }

    let posts: PostModel[];
    if (rootId) {
        posts = await recentPosts(database, [Q.where('root_id', rootId)]);
    } else {
        posts = await recentPosts(database, [Q.where('channel_id', channelId), ...(crt ? [Q.where('root_id', '')] : [])]);
    }

    // Nothing new on the device yet: fetch once, then read the database again.
    if (fetchIfEmpty && !posts.some((p) => p.createAt > lastViewedAt)) {
        await (rootId ? fetchPostThread(serverUrl, rootId) : fetchPostsSince(serverUrl, channelId, lastViewedAt));
        return loadCard(serverUrl, database, item, false);
    }

    posts.reverse(); // oldest first
    const userIds = [...new Set(posts.map((p) => p.userId))];
    const users = new Map<string, UserModel | undefined>();
    await Promise.all(userIds.map(async (id) => users.set(id, await getUserById(database, id))));
    const missing = userIds.filter((id) => !users.get(id));
    if (missing.length) {
        fetchMissingProfilesByIds(serverUrl, missing);
    }

    // People by full name, in the author line and in @-mentions (perch/names), whatever the server setting.
    const mentioned = await mentionedUsers(database, [...posts.map((p) => p.message), rootPost?.message ?? '']);
    const messages: CardMessage[] = posts.map((p) => ({
        id: p.id,
        message: withNames(p.message, mentioned),
        createAt: p.createAt,
        isNew: p.createAt > lastViewedAt,
        author: users.get(p.userId),
        authorName: personName(users.get(p.userId)) || displayUsername(undefined),
    }));
    const shownNew = messages.filter((m) => m.isNew).length;
    newTotal = Math.max(newTotal, shownNew);

    let tile: CardData['tile'] = 'channel';
    let dmUser: UserModel | undefined;
    if (rootId) {
        tile = 'thread';
    } else if (channel.type === General.DM_CHANNEL) {
        tile = 'dm';
        dmUser = await getUserById(database, getUserIdFromChannelName(currentUserId, channel.name));
    } else if (channel.type === General.GM_CHANNEL) {
        tile = 'gm';
    }

    const channelName = (await channelNames(database, [channel], currentUserId)).get(channel.id) ?? channel.displayName;
    return {
        tile,
        title: rootPost ? (withNames(rootPost.message.split('\n')[0], mentioned) || channelName) : channelName,
        channelName,
        channelId,
        rootId,
        dmUser,
        messages,
        newCount: newTotal,
        earlier: Math.max(0, newTotal - shownNew),
        lastAt: posts.length ? posts[posts.length - 1].createAt : item.lastAt,
    };
}

export function useCard(serverUrl: string, item: DeckItem | undefined) {
    const [data, setData] = useState<CardData | null | undefined>();
    useEffect(() => {
        let cancelled = false;
        setData(undefined);
        const database = DatabaseManager.serverDatabases[serverUrl]?.database;
        if (!item || !database) {
            return undefined;
        }
        loadCard(serverUrl, database, item, true).then((d) => {
            if (!cancelled) {
                setData(d ?? null);
            }
        }, () => !cancelled && setData(null));
        return () => {
            cancelled = true;
        };
    }, [serverUrl, item]);
    return data;
}
