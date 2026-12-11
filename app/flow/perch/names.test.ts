// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {fromSummary, mentionsIn, personName, shortName, withNames} from './names';

const u = (firstName: string, lastName: string, nickname: string, username: string) => ({firstName, lastName, nickname, username});

describe('Flow names', () => {
    it('prefers First Last, then the nickname, then the username', () => {
        expect(personName(u('Nadia', 'Rahman', 'Nads', 'nadia.r'))).toBe('Nadia Rahman');
        expect(personName(u('Nadia', '', 'Nads', 'nadia.r'))).toBe('Nadia');
        expect(personName(u('', '', 'Nads', 'nadia.r'))).toBe('Nads');
        expect(personName(u('', '', '', 'nadia.r'))).toBe('nadia.r');
        expect(personName(undefined)).toBe('');
    });

    it('turns known @-mentions into names and leaves the rest', () => {
        const text = 'Hi @Nadia.R and @omar, see @channel.';
        expect(mentionsIn(text)).toEqual(['nadia.r', 'omar', 'channel']);
        const users = new Map([['nadia.r', u('Nadia', 'Rahman', '', 'nadia.r')]]);
        expect(withNames(text, users)).toBe('Hi @Nadia Rahman and @omar, see @channel.');
    });

    it('abbreviates names and summarises distinct senders', () => {
        expect(shortName('Sara El Amin')).toBe('Sara A.');
        expect(shortName(' Khaled ')).toBe('Khaled');
        expect(fromSummary(['Sara El Amin', 'Khaled', 'Sara El Amin', '', 'Bassel'])).toEqual({all: ['Sara El Amin', 'Khaled', 'Bassel'], shown: ['Sara A.', 'Khaled', 'Bassel'], others: 0});
        expect(fromSummary(['A B', 'C D', 'E', 'F', 'G']).shown).toEqual(['A B.', 'C D.']);
        expect(fromSummary(['A B', 'C D', 'E', 'F', 'G']).others).toBe(3);
        expect(fromSummary([])).toEqual({all: [], shown: [], others: 0});
    });
});
