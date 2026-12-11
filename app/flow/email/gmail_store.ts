// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

// Gmail over REST v1 with the shared Google sign-in (calendar/google_store): the inbox, one thread,
// mark read on open, Done (archive) with its undo, and send. Sends only on the composer's Send tap. Tokens are never logged.

import {useSyncExternalStore} from 'react';

import {logWarning} from '@utils/log';

import {accessToken} from '../calendar/google_store';

import {GMAIL_URL, GROUP_QUERY, MAIL_GROUPS, b64urlEncode, buildMime, toMail, toThreadRow, type Draft, type GThread, type Mail, type ThreadRow} from './gmail';

type State = {threads: ThreadRow[]; loading: boolean; loaded: boolean; error?: string};

let state: State = {threads: [], loading: false, loaded: false};
const listeners = new Set<() => void>();

const set = (next: Partial<State>) => {
    state = {...state, ...next};
    listeners.forEach((l) => l());
};

async function gmail<T>(path: string, init?: {method: string; body: object}): Promise<T> {
    const token = await accessToken();
    if (!token) {
        throw new Error('not_connected');
    }
    const res = await fetch(`${GMAIL_URL}${path}`, {
        method: init?.method ?? 'GET',
        headers: {Authorization: `Bearer ${token}`, ...(init ? {'Content-Type': 'application/json'} : {})},
        body: init ? JSON.stringify(init.body) : undefined,
    });
    if (!res.ok) {
        throw new Error(`gmail ${res.status}`);
    }
    return res.json();
}

const META = ['From', 'Subject', 'Date'].map((h) => `metadataHeaders=${h}`).join('&');

// Threads being archived right now: a refresh that lands meanwhile must not bring them back.
const pending = new Map<string, Promise<unknown>>();

const modify = (id: string, body: {addLabelIds?: string[]; removeLabelIds?: string[]}) =>
    gmail(`/threads/${encodeURIComponent(id)}/modify`, {method: 'POST', body});

/**
 * The 30 newest inbox threads of each group (People, Marketing, Notifications), each read with
 * format=metadata. The groups load one after another so the burst of threads.get stays small; a
 * thread found by two searches is kept once, and groupOf (its labels) decides where it shows.
 */
export async function loadInbox() {
    if (state.loading) {
        return;
    }
    set({loading: true});
    try {
        const byId = new Map<string, ThreadRow>();
        for (const g of MAIL_GROUPS) {
            // eslint-disable-next-line no-await-in-loop
            const list = await gmail<{threads?: Array<{id: string}>}>(`/threads?maxResults=30&q=${encodeURIComponent(GROUP_QUERY[g])}`);
            // eslint-disable-next-line no-await-in-loop
            const threads = await Promise.all((list.threads ?? []).filter((t) => !byId.has(t.id)).map((t) => gmail<GThread>(`/threads/${t.id}?format=metadata&${META}`)));
            threads.forEach((t) => byId.set(t.id, toThreadRow(t)));
        }
        const rows = [...byId.values()].filter((r) => !pending.has(r.id)).sort((a, b) => b.date - a.date);
        set({threads: rows, loaded: true, error: undefined});
    } catch (e) {
        logWarning('Gmail inbox failed', String(e));
        set({error: String(e)});
    } finally {
        set({loading: false});
    }
}

const putBack = (rows: ThreadRow[]) => {
    const ids = new Set(rows.map((r) => r.id));
    set({threads: [...state.threads.filter((r) => !ids.has(r.id)), ...rows].sort((a, b) => b.date - a.date)});
};

/**
 * Done = archive: the rows leave the list at once, then each thread loses INBOX and UNREAD. The
 * rows whose call failed come back. Resolves to how many failed (0 = all done).
 */
export async function archiveThreads(rows: ThreadRow[]): Promise<number> {
    const ids = new Set(rows.map((r) => r.id));
    set({threads: state.threads.filter((r) => !ids.has(r.id))});
    const results = await Promise.allSettled(rows.map((r) => {
        const call = modify(r.id, {removeLabelIds: ['INBOX', 'UNREAD']});
        pending.set(r.id, call);
        return call.finally(() => pending.delete(r.id));
    }));
    const failed = rows.filter((_, i) => results[i].status === 'rejected');
    if (failed.length) {
        logWarning('Gmail archive failed', String((results.find((x) => x.status === 'rejected') as PromiseRejectedResult).reason));
        putBack(failed);
    }
    return failed.length;
}

/** Undo of archiveThreads: back in the inbox (and unread, if it was). Waits for a Done still in flight. */
export async function unarchiveThreads(rows: ThreadRow[]): Promise<number> {
    putBack(rows);
    const results = await Promise.allSettled(rows.map(async (r) => {
        await pending.get(r.id)?.catch(() => undefined);
        await modify(r.id, {addLabelIds: r.unread ? ['INBOX', 'UNREAD'] : ['INBOX']});
    }));
    const failed = rows.filter((_, i) => results[i].status === 'rejected');
    if (failed.length) {
        const ids = new Set(failed.map((r) => r.id));
        set({threads: state.threads.filter((r) => !ids.has(r.id))});
    }
    return failed.length;
}

/** Forget the inbox: called when Google is disconnected, so another account never sees it. */
export function resetGmail() {
    if (state.loaded || state.threads.length) {
        set({threads: [], loaded: false, error: undefined});
    }
}

/** One thread in full, oldest first. Marks it read when it was unread. */
export async function openThread(id: string): Promise<Mail[]> {
    const t = await gmail<GThread>(`/threads/${encodeURIComponent(id)}?format=full`);
    if (t.messages?.some((m) => m.labelIds?.includes('UNREAD'))) {
        set({threads: state.threads.map((r) => (r.id === id ? {...r, unread: false} : r))});
        modify(id, {removeLabelIds: ['UNREAD']}).catch((e) => logWarning('Gmail mark read failed', String(e)));
    }
    return (t.messages ?? []).map(toMail);
}

/** Send a new email or a reply (threadId set). Resolves to an error string, or undefined on success. */
export async function sendMail(d: Draft, threadId?: string): Promise<string | undefined> {
    try {
        await gmail('/messages/send', {method: 'POST', body: {raw: b64urlEncode(buildMime(d)), ...(threadId ? {threadId} : {})}});
        loadInbox();
        return undefined;
    } catch (e) {
        logWarning('Gmail send failed', String(e));
        return String(e);
    }
}

const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => {
        listeners.delete(l);
    };
};

export function useGmail() {
    return useSyncExternalStore(subscribe, () => state);
}
