// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {markChannelAsViewed} from '@actions/local/channel';
import {updateThread} from '@actions/local/thread';
import {markChannelAsRead} from '@actions/remote/channel';
import {markThreadAsRead} from '@actions/remote/thread';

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
