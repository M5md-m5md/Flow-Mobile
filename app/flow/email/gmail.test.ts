// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import base64 from 'base-64';

import {b64urlDecode, b64urlEncode, buildMime, encodeHeader, fromUtf8Bytes, groupOf, nameOf, replyFields, stripHtml, textOf, toMail, toThreadRow, utf8Bytes, type GMessage} from './gmail';

const enc = (s: string) => b64urlEncode(s);

describe('base64url', () => {
    it('round-trips UTF-8 text without padding or + and /', () => {
        const s = 'Hello — مرحبا 👋 ?>?>';
        const e = b64urlEncode(s);
        expect(e).not.toMatch(/[+/=]/);
        expect(b64urlDecode(e)).toBe(s);
    });

    it('matches the standard UTF-8 bytes', () => {
        expect(utf8Bytes('é')).toBe('\xC3\xA9');
        expect(fromUtf8Bytes('\xC3\xA9')).toBe('é');
        expect(b64urlEncode('é')).toBe('w6k');
    });
});

describe('RFC 2822 message', () => {
    it('leaves an ASCII subject alone and RFC 2047 encodes a UTF-8 one', () => {
        expect(encodeHeader('Lunch on Friday')).toBe('Lunch on Friday');
        const h = encodeHeader('Réunion — مرحبا');
        expect(h).toMatch(/^=\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=$/);
        expect(fromUtf8Bytes(base64.decode(h.slice(10, -2)))).toBe('Réunion — مرحبا');
    });

    it('splits a long UTF-8 subject into encoded words under 76 characters, never inside a character', () => {
        const subject = 'مرحبا '.repeat(20);
        const words = encodeHeader(subject).split('\r\n ');
        expect(words.length).toBeGreaterThan(1);
        words.forEach((w) => expect(w.length).toBeLessThanOrEqual(75));
        expect(words.map((w) => fromUtf8Bytes(base64.decode(w.slice(10, -2)))).join('')).toBe(subject.trim());
    });

    it('builds a plain-text UTF-8 message with CRLF and a base64 body', () => {
        const raw = buildMime({to: 'n@x.com', subject: 'Hi', body: 'Line one\nسطر ٢'});
        const [head, body] = raw.split('\r\n\r\n');
        expect(head.split('\r\n')).toEqual([
            'To: n@x.com',
            'Subject: Hi',
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset="UTF-8"',
            'Content-Transfer-Encoding: base64',
        ]);
        expect(fromUtf8Bytes(base64.decode(body.replace(/\r\n/g, '')))).toBe('Line one\r\nسطر ٢');
        expect(body.split('\r\n').every((l) => l.length <= 76)).toBe(true);
    });

    it('adds the threading headers for a reply and keeps line breaks out of headers', () => {
        const raw = buildMime({to: 'n@x.com\r\nBcc: evil@x.com', subject: 'Re: Hi\nBcc: evil@x.com', body: 'ok', inReplyTo: '<a@mail>', references: '<z@mail> <a@mail>'});
        const head = raw.split('\r\n\r\n')[0].split('\r\n');
        expect(head).toContain('In-Reply-To: <a@mail>');
        expect(head).toContain('References: <z@mail> <a@mail>');
        expect(head.filter((l) => l.startsWith('Bcc:'))).toEqual([]);
    });
});

const msg = (id: string, from: string, extra: Partial<GMessage> = {}, headers: Record<string, string> = {}): GMessage => ({
    id,
    internalDate: '1000',
    payload: {headers: Object.entries({From: from, Subject: 'Plan', 'Message-ID': `<${id}@mail>`, ...headers}).map(([name, value]) => ({name, value}))},
    ...extra,
});

describe('Gmail threads', () => {
    it('makes an inbox row from the first subject and the latest sender, unread if any message is', () => {
        const row = toThreadRow({id: 't',
            messages: [
                msg('1', 'Me <me@x.com>', {labelIds: ['INBOX']}),
                msg('2', '"Nadia Rahman" <n@x.com>', {labelIds: ['INBOX', 'UNREAD'], snippet: 'It&#39;s fine &amp; good', internalDate: '2000'}, {Subject: 'Re: Plan'}),
            ]});
        expect(row).toEqual({id: 't', from: 'Nadia Rahman', subject: 'Plan', date: 2000, snippet: "It's fine & good", unread: true, group: 'people'});
        expect(toThreadRow({id: 'e'}).subject).toBe('(No subject)');
        expect(nameOf('n@x.com')).toBe('n@x.com');
    });

    it('reads text/plain from a multipart message and falls back to stripped HTML', () => {
        expect(textOf({mimeType: 'multipart/alternative',
            parts: [
                {mimeType: 'text/html', body: {data: enc('<p>HTML</p>')}},
                {mimeType: 'text/plain', body: {data: enc('Plain ✓')}},
            ]})).toBe('Plain ✓');
        expect(textOf({mimeType: 'multipart/mixed',
            parts: [
                {mimeType: 'multipart/alternative', parts: [{mimeType: 'text/html', body: {data: enc('<style>x{}</style><p>Hi&nbsp;there</p><p>Bye<br>now</p>')}}]},
                {mimeType: 'text/plain', filename: 'a.txt', body: {data: enc('attachment')}},
            ]})).toBe('Hi there\nBye\nnow');
        expect(stripHtml('<div>a &lt;b&gt;</div>')).toBe('a <b>');
    });

    it('replies to the latest sender who is not me, threaded on that message', () => {
        const mails = [
            msg('1', 'Nadia <n@x.com>', {}, {References: ''}),
            msg('2', 'Omar <o@x.com>', {}, {References: '<1@mail>', Subject: 'Re: Plan'}),
            msg('3', 'Me <me@x.com>', {}, {References: '<1@mail> <2@mail>', Subject: 'Re: Plan'}),
        ].map(toMail);
        expect(replyFields(mails, 'ME@x.com')).toEqual({to: 'o@x.com', subject: 'Re: Plan', inReplyTo: '<2@mail>', references: '<1@mail> <2@mail>'});
        expect(replyFields(mails.slice(0, 1)).references).toBe('<1@mail>');
        expect(replyFields([toMail(msg('4', 'A <a@x.com>', {}, {'Reply-To': 'list@x.com', Subject: 'RE: x'}))])).toMatchObject({to: 'list@x.com', subject: 'RE: x'});
    });
});

describe('groupOf', () => {
    it('sorts by Gmail category with Personal first, then Promotions, then the notification kinds', () => {
        expect(groupOf(['INBOX', 'CATEGORY_PERSONAL'])).toBe('people');
        expect(groupOf(['INBOX'])).toBe('people');
        expect(groupOf(['INBOX', 'CATEGORY_PROMOTIONS'])).toBe('marketing');
        expect(groupOf(['CATEGORY_UPDATES'])).toBe('notifications');
        expect(groupOf(['CATEGORY_SOCIAL'])).toBe('notifications');
        expect(groupOf(['CATEGORY_FORUMS'])).toBe('notifications');
        expect(groupOf(['CATEGORY_PROMOTIONS', 'CATEGORY_PERSONAL'])).toBe('people');
        expect(groupOf(['CATEGORY_UPDATES', 'CATEGORY_PROMOTIONS'])).toBe('marketing');
    });

    it('reads the labels of every message in a thread', () => {
        const row = toThreadRow({id: 't', messages: [{id: '1', labelIds: ['CATEGORY_UPDATES']}, {id: '2', labelIds: ['INBOX']}]});
        expect(row.group).toBe('notifications');
    });
});
