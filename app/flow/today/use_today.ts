// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {useDatabase} from '@nozbe/watermelondb/react';
import {useEffect, useState} from 'react';

import {getChannelById} from '@queries/servers/channel';
import {getPostById} from '@queries/servers/post';
import {getCurrentUserId} from '@queries/servers/system';

import {observeCatchUpItems} from '../catch_up/queries';
import {unreadCount} from '../messages/group';
import {observeChatRows} from '../messages/queries';
import {channelNames} from '../perch/names';

import type {DeckItem} from '../catch_up/deck';

/** Live "Needs you" items (unread, not muted). Outside the deck, so it may update. */
export function useNeedsYou() {
    const database = useDatabase();
    const [items, setItems] = useState<DeckItem[]>([]);
    useEffect(() => {
        const sub = observeCatchUpItems(database).subscribe(setItems);
        return () => sub.unsubscribe();
    }, [database]);
    return items;
}

/** Unread conversations (not muted), for the Messages tab badge. */
export function useUnreadChatCount() {
    const database = useDatabase();
    const [count, setCount] = useState(0);
    useEffect(() => {
        const sub = observeChatRows(database).subscribe((rows) => setCount(unreadCount(rows)));
        return () => sub.unsubscribe();
    }, [database]);
    return count;
}

export type Chip = {key: string; name: string};

/** Names for the first few items: the DM's person, the channel, or the thread's channel. */
export function useChips(items: DeckItem[], max = 5) {
    const database = useDatabase();
    const [chips, setChips] = useState<Chip[]>([]);
    const keys = items.slice(0, max).map((i) => i.key).join(',');
    useEffect(() => {
        let cancelled = false;
        const load = async (item: DeckItem): Promise<Chip> => {
            let channelId = item.channelId;
            if (item.kind === 'thread') {
                channelId = (await getPostById(database, item.threadId!))?.channelId;
            }
            const channel = channelId ? await getChannelById(database, channelId) : undefined;
            const name = channel ? (await channelNames(database, [channel], await getCurrentUserId(database))).get(channel.id) : '';
            return {key: item.key, name: name ?? ''};
        };
        Promise.all(items.slice(0, max).map(load)).then((c) => !cancelled && setChips(c.filter((x) => x.name)));
        return () => {
            cancelled = true;
        };

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [database, keys]);
    return chips;
}
