// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

// Pure pieces of Gmail: base64url, the RFC 2822 message we send, and the mapping from Gmail API
// threads to rows and readable messages. No React, no network, no storage.

import base64 from 'base-64';

export const GMAIL_URL = 'https://gmail.googleapis.com/gmail/v1/users/me';

/** A JS string to its UTF-8 bytes as a binary string (one char per byte), which base-64 wants. */
export const utf8Bytes = (s: string) => encodeURIComponent(s).replace(/%([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

/** The reverse of utf8Bytes. Bytes that are not valid UTF-8 come back as they are. */
export function fromUtf8Bytes(bin: string) {
    try {
        return decodeURIComponent(bin.replace(/[\s\S]/g, (c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`));
    } catch {
        return bin;
    }
}

/** UTF-8 text to unpadded base64url (Gmail's `raw`). */
export const b64urlEncode = (s: string) => base64.encode(utf8Bytes(s)).replace(/\+/g, '-').replace(/\//g, '_').replace(/[=]+$/, '');

/** Gmail's base64url body data to UTF-8 text. */
export function b64urlDecode(data: string) {
    const b64 = data.replace(/-/g, '+').replace(/_/g, '/');
    return fromUtf8Bytes(base64.decode(b64 + '='.repeat((4 - (b64.length % 4)) % 4)));
}

// A header value must never carry a line break: that would let it add headers of its own.
const oneLine = (v: string) => v.replace(/[\r\n]+/g, ' ').trim();

/**
 * A header value, RFC 2047 encoded when it is not plain ASCII. Each encoded word holds at most 45
 * bytes (60 base64 characters, under the 75 limit) and never splits a character.
 */
export function encodeHeader(value: string) {
    const v = oneLine(value);
    if (/^[\x20-\x7e]*$/.test(v)) {
        return v;
    }
    const words: string[] = [];
    let chunk = '';
    for (const ch of Array.from(v)) {
        if (chunk && utf8Bytes(chunk + ch).length > 45) {
            words.push(chunk);
            chunk = '';
        }
        chunk += ch;
    }
    words.push(chunk);
    return words.map((w) => `=?UTF-8?B?${base64.encode(utf8Bytes(w))}?=`).join('\r\n ');
}

export type Draft = {to: string; subject: string; body: string; inReplyTo?: string; references?: string};

/** The RFC 2822 message: plain text, UTF-8, base64 body in 76-character lines, CRLF throughout. */
export function buildMime(d: Draft) {
    const headers = [
        `To: ${oneLine(d.to)}`,
        `Subject: ${encodeHeader(d.subject)}`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset="UTF-8"',
        'Content-Transfer-Encoding: base64',
    ];
    if (d.inReplyTo) {
        headers.push(`In-Reply-To: ${oneLine(d.inReplyTo)}`);
    }
    if (d.references) {
        headers.push(`References: ${oneLine(d.references)}`);
    }
    const body = base64.encode(utf8Bytes(d.body.replace(/\r?\n/g, '\r\n'))).match(/.{1,76}/g) ?? [];
    return `${headers.join('\r\n')}\r\n\r\n${body.join('\r\n')}\r\n`;
}

type GHeader = {name: string; value: string};
export type GPart = {mimeType?: string; filename?: string; headers?: GHeader[]; body?: {data?: string}; parts?: GPart[]};
export type GMessage = {id: string; threadId?: string; labelIds?: string[]; snippet?: string; internalDate?: string; payload?: GPart};
export type GThread = {id: string; snippet?: string; messages?: GMessage[]};

export const headerOf = (m: GMessage, name: string) => m.payload?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? '';

const ENTITIES: Record<string, string> = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' '};

export const decodeEntities = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
        const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
});

/** HTML to readable text: blocks become line breaks, tags go, entities are decoded. */
export function stripHtml(html: string) {
    return decodeEntities(html.
        replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '').
        replace(/<br\s*\/?>/gi, '\n').
        replace(/<\/(p|div|tr|li|h[1-6]|blockquote)>/gi, '\n').
        replace(/<[^>]+>/g, '')).
        replace(/[ \t]+\n/g, '\n').
        replace(/\n{3,}/g, '\n\n').
        trim();
}

function findPart(p: GPart | undefined, type: string): GPart | undefined {
    if (!p) {
        return undefined;
    }
    if (p.mimeType === type && !p.filename && p.body?.data) {
        return p;
    }
    for (const c of p.parts ?? []) {
        const hit = findPart(c, type);
        if (hit) {
            return hit;
        }
    }
    return undefined;
}

/** The message's text: the text/plain part, or the text/html part stripped of its markup. */
export function textOf(payload?: GPart) {
    const plain = findPart(payload, 'text/plain');
    if (plain) {
        return b64urlDecode(plain.body!.data!).trim();
    }
    const html = findPart(payload, 'text/html');
    return html ? stripHtml(b64urlDecode(html.body!.data!)) : '';
}

/** 'Nadia Rahman <n@x.com>' -> 'Nadia Rahman'; a bare address stays as it is. */
export const nameOf = (from: string) => from.replace(/<[^>]*>/, '').replace(/"/g, '').trim() || addressOf(from);

/** 'Nadia Rahman <n@x.com>' -> 'n@x.com'. */
export const addressOf = (from: string) => (from.match(/<([^>]+)>/)?.[1] ?? from).trim();

/** The three Spark-style groups, decided by Gmail's own categories (no AI). */
export type MailGroup = 'people' | 'marketing' | 'notifications';
export const MAIL_GROUPS: MailGroup[] = ['people', 'marketing', 'notifications'];

/** Gmail search per group. `category:primary` also matches threads that carry no category label. */
export const GROUP_QUERY: Record<MailGroup, string> = {
    people: 'in:inbox category:primary',
    marketing: 'in:inbox category:promotions',
    notifications: 'in:inbox {category:updates category:social category:forums}',
};

/**
 * A thread's group from the labels of all its messages. Precedence: CATEGORY_PERSONAL wins (a
 * person wrote in it), then CATEGORY_PROMOTIONS, then UPDATES / SOCIAL / FORUMS; no category at
 * all is People, as in Gmail's Primary tab.
 */
export function groupOf(labelIds: string[]): MailGroup {
    if (labelIds.includes('CATEGORY_PERSONAL')) {
        return 'people';
    }
    if (labelIds.includes('CATEGORY_PROMOTIONS')) {
        return 'marketing';
    }
    if (['CATEGORY_UPDATES', 'CATEGORY_SOCIAL', 'CATEGORY_FORUMS'].some((l) => labelIds.includes(l))) {
        return 'notifications';
    }
    return 'people';
}

export type ThreadRow = {id: string; from: string; subject: string; date: number; snippet: string; unread: boolean; group: MailGroup};

/** A thread fetched with format=metadata to an inbox row: the latest message's sender, date and snippet. */
export function toThreadRow(t: GThread): ThreadRow {
    const msgs = t.messages ?? [];
    const first = msgs[0];
    const last = msgs[msgs.length - 1];
    return {
        id: t.id,
        from: last ? nameOf(headerOf(last, 'From')) : '',
        subject: (first && headerOf(first, 'Subject')) || '(No subject)',
        date: Number(last?.internalDate ?? 0),
        snippet: decodeEntities(last?.snippet ?? t.snippet ?? ''),
        unread: msgs.some((m) => m.labelIds?.includes('UNREAD')),
        group: groupOf(msgs.flatMap((m) => m.labelIds ?? [])),
    };
}

export type Mail = {id: string; from: string; to: string; subject: string; date: number; body: string; messageId: string; references: string; replyTo: string};

export const toMail = (m: GMessage): Mail => ({
    id: m.id,
    from: headerOf(m, 'From'),
    to: headerOf(m, 'To'),
    subject: headerOf(m, 'Subject'),
    date: Number(m.internalDate ?? 0),
    body: textOf(m.payload) || decodeEntities(m.snippet ?? ''),
    messageId: headerOf(m, 'Message-ID'),
    references: headerOf(m, 'References'),
    replyTo: headerOf(m, 'Reply-To'),
});

/**
 * To, Subject, In-Reply-To and References for a reply: to the sender of the latest message that is
 * not the user's own (or the latest one, if all are), threaded on its Message-ID.
 */
export function replyFields(mails: Mail[], me?: string) {
    const mine = (m: Mail) => Boolean(me) && addressOf(m.from).toLowerCase() === me!.toLowerCase();
    const last = [...mails].reverse().find((m) => !mine(m)) ?? mails[mails.length - 1];
    const subject = mails[0]?.subject || last?.subject || '';
    return {
        to: last ? addressOf(last.replyTo || last.from) : '',
        subject: /^re:/i.test(subject) ? subject : `Re: ${subject}`,
        inReplyTo: last?.messageId || undefined,
        references: [last?.references, last?.messageId].filter(Boolean).join(' ') || undefined,
    };
}
