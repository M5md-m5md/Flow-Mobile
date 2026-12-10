// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

// Gmail over REST v1 with the shared Google sign-in (calendar/google_store): the inbox, one thread,
// mark read on open, and send. Sends only on the composer's Send tap. Tokens are never logged.

import {useSyncExternalStore} from 'react';

import {logWarning} from '@utils/log';

import {accessToken} from '../calendar/google_store';

import {GMAIL_URL, b64urlEncode, buildMime, toMail, toThreadRow, type Draft, type GThread, type Mail, type ThreadRow} from './gmail';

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

/** The 30 newest inbox threads, each read with format=metadata. */
export async function loadInbox() {
    if (state.loading) {
        return;
    }
    set({loading: true});
    try {
        const list = await gmail<{threads?: Array<{id: string}>}>('/threads?labelIds=INBOX&maxResults=30');
        const threads = await Promise.all((list.threads ?? []).map((t) => gmail<GThread>(`/threads/${t.id}?format=metadata&${META}`)));
        set({threads: threads.map(toThreadRow), loaded: true, error: undefined});
    } catch (e) {
        logWarning('Gmail inbox failed', String(e));
        set({error: String(e)});
    } finally {
        set({loading: false});
    }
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
        gmail(`/threads/${encodeURIComponent(id)}/modify`, {method: 'POST', body: {removeLabelIds: ['UNREAD']}}).catch((e) => logWarning('Gmail mark read failed', String(e)));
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
