// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {initDeck, markAll, pendingRead, readActionFor, remaining, swipe, swipeResult, undo, type DeckItem} from './deck';

const item = (key: string, kind: DeckItem['kind'] = 'channel'): DeckItem => ({key, kind, channelId: key, threadId: key, teamId: 't', lastAt: 0, mentions: 0});

describe('swipe -> action mapping', () => {
    it('commits past 30 % of the width, either way, and cancels below it', () => {
        expect(swipeResult(31, 100)).toBe('read');
        expect(swipeResult(-31, 100)).toBe('later');
        expect(swipeResult(29, 100)).toBe('cancel');
        expect(swipeResult(-29, 100)).toBe('cancel');
    });

    it('maps a read to the channel or thread action', () => {
        expect(readActionFor(item('a'))).toBe('markChannelAsRead');
        expect(readActionFor(item('b', 'thread'))).toBe('markThreadAsRead');
    });
});

describe('deck state', () => {
    const deck = () => initDeck([item('a'), item('b'), item('c')]);

    it('right removes the card and holds the read for undo', () => {
        const s = swipe(deck(), 'read');
        expect(s.queue.map((i) => i.key)).toEqual(['b', 'c']);
        expect(s.read).toBe(1);
        expect(pendingRead(s)?.key).toBe('a');
    });

    it('left (Keep Unread) takes the card out of the deck and reads nothing', () => {
        const s = swipe(deck(), 'later');
        expect(s.queue.map((i) => i.key)).toEqual(['b', 'c']);
        expect(s.read).toBe(0);
        expect(pendingRead(s)).toBeUndefined();
    });

    it('undo restores the last card to the front, for read and later', () => {
        expect(undo(swipe(deck(), 'read')).queue.map((i) => i.key)).toEqual(['a', 'b', 'c']);
        expect(undo(swipe(deck(), 'later')).queue.map((i) => i.key)).toEqual(['a', 'b', 'c']);
        expect(pendingRead(undo(swipe(deck(), 'read')))).toBeUndefined();
    });

    it('counts what is left: every swipe takes one, undo puts it back, the deck ends at 0', () => {
        let s = deck();
        expect(remaining(s)).toBe(3);
        s = swipe(s, 'read');
        s = swipe(s, 'later');
        expect(remaining(s)).toBe(1);
        expect(remaining(undo(s))).toBe(2);
        s = swipe(s, 'read');
        expect(remaining(s)).toBe(0);
        expect(s.read).toBe(2);
        expect(remaining(swipe(s, 'read'))).toBe(0);
    });

    it('mark all sends the pending read and every card left', () => {
        const {state, toSend} = markAll(swipe(deck(), 'read'));
        expect(toSend.map((i) => i.key)).toEqual(['a', 'b', 'c']);
        expect(state.queue).toEqual([]);
        expect(state.read).toBe(3);
    });
});
