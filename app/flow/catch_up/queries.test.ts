// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {ActionType} from '@constants';
import DatabaseManager from '@database/manager';
import {prepareAllMyChannels} from '@queries/servers/channel';
import TestHelper from '@test/test_helper';

import {fetchCatchUpItems} from './queries';

import type ServerDataOperator from '@database/operator/server_data_operator';
import type {Database} from '@nozbe/watermelondb';

describe('Catch up queries', () => {
    const serverUrl = 'catchup.test.com';
    const teamId = 'team1';
    const userId = 'me';
    let database: Database;
    let operator: ServerDataOperator;

    const addChannel = async (id: string, channel: Partial<Channel>, member: Partial<ChannelMembership>, markUnread: 'all' | 'mention' = 'all') => {
        const models = (await Promise.all(await prepareAllMyChannels(
            operator,
            [TestHelper.fakeChannel({id, team_id: teamId, total_msg_count: 10, ...channel})],
            [TestHelper.fakeMyChannel({channel_id: id, user_id: userId, msg_count: 10, notify_props: {mark_unread: markUnread}, ...member})],
            false,
        ))).flat();
        await operator.batchRecords(models, 'test');
    };

    const addThread = async (id: string, channelId: string, unread: number) => {
        const threads = await operator.handleThreads({
            threads: [{...TestHelper.fakeThread({id, participants: undefined, reply_count: 2, last_reply_at: 500, is_following: true, unread_replies: unread, unread_mentions: 0}), lastFetchedAt: 0}],
            prepareRecordsOnly: true,
        });
        const posts = await operator.handlePosts({
            actionType: ActionType.POSTS.RECEIVED_IN_CHANNEL,
            order: [],
            posts: [TestHelper.fakePost({id, channel_id: channelId})],
            prepareRecordsOnly: true,
        });
        await operator.batchRecords([...threads, ...posts], 'test');
    };

    beforeEach(async () => {
        await DatabaseManager.init([serverUrl]);
        ({database, operator} = DatabaseManager.getServerDatabaseAndOperator(serverUrl));
    });

    afterEach(async () => {
        await DatabaseManager.destroyServerDatabase(serverUrl);
    });

    it('returns unread channels and DMs, newest first, and leaves out read, archived, muted and other teams', async () => {
        await addChannel('unread', {last_post_at: 100}, {msg_count: 5});
        await addChannel('dm', {team_id: '', type: 'D', last_post_at: 300}, {msg_count: 9});
        await addChannel('read', {last_post_at: 400}, {});
        await addChannel('archived', {delete_at: 123, last_post_at: 200}, {msg_count: 1});
        await addChannel('muted', {last_post_at: 250}, {msg_count: 1, mention_count: 2}, 'mention');
        await addChannel('other_team', {team_id: 'team2', last_post_at: 260}, {msg_count: 1});

        const items = await fetchCatchUpItems(database, teamId, false);

        expect(items.map((i) => i.channelId)).toEqual(['dm', 'unread']);
        expect(items.every((i) => i.kind === 'channel')).toBe(true);
    });

    it('includes a mentioned channel even when its message count says read', async () => {
        await addChannel('mentioned', {last_post_at: 100}, {mention_count: 1});

        const items = await fetchCatchUpItems(database, teamId, false);

        expect(items).toHaveLength(1);
        expect(items[0].mentions).toBe(1);
    });

    it('adds one card per unread CRT thread only when CRT is on', async () => {
        await addChannel('c1', {last_post_at: 100}, {});
        await addThread('thread_unread', 'c1', 2);
        await addThread('thread_read', 'c1', 0);

        expect(await fetchCatchUpItems(database, teamId, false)).toEqual([]);

        const items = await fetchCatchUpItems(database, teamId, true);
        expect(items.map((i) => [i.kind, i.threadId])).toEqual([['thread', 'thread_unread']]);
    });
});
