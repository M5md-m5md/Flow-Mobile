// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {mentionsIn, personName, withNames} from './names';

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
});
