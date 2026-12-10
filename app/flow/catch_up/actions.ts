// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {markChannelAsViewed} from '@actions/local/channel';
import {updateThread} from '@actions/local/thread';
import {markChannelAsRead} from '@actions/remote/channel';
import {createPost} from '@actions/remote/post';
import {markThreadAsRead} from '@actions/remote/thread';
import DatabaseManager from '@database/manager';
import {getPostById} from '@queries/servers/post';
import {getCurrentUserId} from '@queries/servers/system';

import {readActionFor, type DeckItem} from './deck';

// shortcut: the retry queue is in memory, so reads that failed offline are lost if the app is
// killed before it reconnects (the cards just stay unread). Persist it if that turns out to matter.
const failed = new Map<string, {serverUrl: string; item: DeckItem}>();

export const hasQueuedReads = () => failed.size > 0;

async function sendRead(serverUrl: string, item: DeckItem) {
    // Local first, so the UI does not wait on the network.
    if (readActionFor(item) === 'markThreadAsRead') {
        await updateThread(serverUrl, item.threadId!, {unread_replies: 0, unread_mentions: 0});
        return markThreadAsRead(serverUrl, item.teamId, item.threadId!);
    }
    await markChannelAsViewed(serverUrl, item.channelId!, true);
    return markChannelAsRead(serverUrl, item.channelId!, false);
}

async function sendOne(serverUrl: string, item: DeckItem) {
    const {error} = await sendRead(serverUrl, item);
    if (error) {
        failed.set(item.key, {serverUrl, item});
    } else {
        failed.delete(item.key);
    }
}

const BATCH = 10;

/** Send reads in batches of 10, so "mark all" on a big deck does not open 100 requests at once. */
export async function commitReads(serverUrl: string, items: DeckItem[]) {
    for (let i = 0; i < items.length; i += BATCH) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.all(items.slice(i, i + BATCH).map((item) => sendOne(serverUrl, item)));
    }
}

export async function retryQueuedReads() {
    const queued = [...failed.values()];
    await Promise.all(queued.map(({serverUrl, item}) => sendOne(serverUrl, item)));
    return failed.size;
}

/** Post a typed reply from a card: into the thread for a thread card, else into the channel. */
export async function sendReply(serverUrl: string, item: DeckItem, message: string) {
    const database = DatabaseManager.serverDatabases[serverUrl]?.database;
    if (!database) {
        return false;
    }
    let channelId = item.channelId;
    let rootId = '';
    if (item.kind === 'thread') {
        channelId = (await getPostById(database, item.threadId!))?.channelId;
        rootId = item.threadId!;
    }
    if (!channelId) {
        return false;
    }
    const userId = await getCurrentUserId(database);
    const {error} = await createPost(serverUrl, {user_id: userId, channel_id: channelId, root_id: rootId, message} as Post);
    return !error;
}
