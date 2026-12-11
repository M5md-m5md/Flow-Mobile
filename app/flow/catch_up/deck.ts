// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

// Pure deck state: no React, no database. The screen dispatches these and commits `pending`.

export type DeckItem = {
    key: string;
    kind: 'channel' | 'thread';
    channelId?: string;
    threadId?: string;
    teamId: string;
    lastAt: number;
    mentions: number;
};

export type SwipeResult = 'read' | 'later' | 'cancel';

// Perch: a drag past 30 % of the card width commits.
export const COMMIT_FRACTION = 0.3;

export function swipeResult(dx: number, width: number): SwipeResult {
    'worklet';
    if (dx > width * COMMIT_FRACTION) {
        return 'read';
    }
    if (dx < -width * COMMIT_FRACTION) {
        return 'later';
    }
    return 'cancel';
}

/** Which upstream action a "read" commits for this card. Later and cancel call nothing. */
export function readActionFor(item: DeckItem): 'markChannelAsRead' | 'markThreadAsRead' {
    return item.kind === 'thread' ? 'markThreadAsRead' : 'markChannelAsRead';
}

// Generic over the card type: the Needs you deck holds DeckItems, the sample decks their own cards.
export type DeckState<T = DeckItem> = {
    queue: T[];
    total: number;
    read: number;

    // The last swipe, for Undo. A read is held here (not sent) until the next swipe or the deck closes.
    last?: {result: 'read' | 'later'; item: T};
};

export const initDeck = <T>(items: T[]): DeckState<T> => ({queue: items, total: items.length, read: 0});

/** The read that is waiting to be sent: it becomes final when the next swipe replaces it. */
export const pendingRead = <T>(s: DeckState<T>) => (s.last?.result === 'read' ? s.last.item : undefined);

export function swipe<T>(s: DeckState<T>, result: 'read' | 'later'): DeckState<T> {
    const [item, ...rest] = s.queue;
    if (!item) {
        return s;
    }

    // Keep Unread leaves the deck too (Slack's Catch up): it stays unread in Messages, not in this deck.
    return {...s, queue: rest, read: s.read + (result === 'read' ? 1 : 0), last: {result, item}};
}

/** The "{n} Left" count: cards still in the deck. */
export const remaining = <T>(s: DeckState<T>) => s.queue.length;

export function undo<T>(s: DeckState<T>): DeckState<T> {
    if (!s.last) {
        return s;
    }
    const {result, item} = s.last;
    return {...s, queue: [item, ...s.queue], read: s.read - (result === 'read' ? 1 : 0), last: undefined};
}

/** Mark every remaining card read. Returns the items to send, the pending one included. */
export function markAll<T>(s: DeckState<T>): {state: DeckState<T>; toSend: T[]} {
    const pending = pendingRead(s);
    const toSend = pending ? [pending, ...s.queue] : s.queue;
    return {state: {...s, queue: [], read: s.read + s.queue.length, last: undefined}, toSend};
}

/** The pending read has been sent: Undo is no longer possible. */
export const settle = <T>(s: DeckState<T>): DeckState<T> => ({...s, last: undefined});
