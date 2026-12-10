// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

// The Google connection (Calendar and Gmail): sign-in (Authorization Code + PKCE through ASWebAuthenticationSession),
// tokens in the Keychain, refresh, and a month-by-month event cache shared by Today and Calendar.
// Writes only on a tap: an RSVP or a new time, with sendUpdates=all. Tokens are never logged.

import {CryptoDigestAlgorithm, CryptoEncoding, digestStringAsync, getRandomBytes, randomUUID} from 'expo-crypto';
import {openAuthSessionAsync} from 'expo-web-browser';
import {useSyncExternalStore} from 'react';
import * as KeyChain from 'react-native-keychain';

import {logWarning} from '@utils/log';

import {
    EVENTS_URL, REVOKE_URL, TOKEN_URL, USERINFO_URL,
    base64Url, buildAuthUrl, form, hasGoogleScopes, isExpired, movePatch, parseRedirect, redirectUriFor, rsvpPatch, toCalEvents, tokensFrom, verifierFrom,
    type GEvent, type RsvpStatus, type Tokens,
} from './google';
import {GOOGLE_IOS_CLIENT_ID} from './google_config';

import type {CalEvent} from './events';

const SERVICE = 'flow.google.calendar';

type State = {
    status: 'loading' | 'off' | 'on';
    email?: string;
    events: CalEvent[];
    error?: string;
};

let state: State = {status: 'loading', events: []};
let tokens: Tokens | undefined;
const months = new Map<string, CalEvent[]>(); // 'YYYY-M' -> events starting that month
const inflight = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

const set = (next: Partial<State>) => {
    state = {...state, ...next};
    listeners.forEach((l) => l());
};

const rebuild = () => set({events: [...months.values()].flat()});

export const isConfigured = () => Boolean(GOOGLE_IOS_CLIENT_ID);

async function save(t: Tokens) {
    tokens = t;
    await KeyChain.setGenericPassword('google', JSON.stringify(t), {service: SERVICE, accessible: KeyChain.ACCESSIBLE.AFTER_FIRST_UNLOCK});
}

async function postToken(body: Record<string, string>) {
    const res = await fetch(TOKEN_URL, {method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded'}, body: form(body)});
    if (!res.ok) {
        throw new Error(`token ${res.status}`); // the body can echo the request; do not log it
    }
    return res.json();
}

/** A valid access token, refreshed if needed. Undefined when there is no connection. Gmail uses it too. */
export async function accessToken(): Promise<string | undefined> {
    if (!tokens) {
        return undefined;
    }
    if (!isExpired(tokens)) {
        return tokens.accessToken;
    }
    if (!tokens.refreshToken) {
        await disconnectGoogle();
        return undefined;
    }
    try {
        await save(tokensFrom(await postToken({client_id: GOOGLE_IOS_CLIENT_ID, refresh_token: tokens.refreshToken, grant_type: 'refresh_token'}), tokens));
        return tokens.accessToken;
    } catch (e) {
        if (String(e).includes('400') || String(e).includes('401')) {
            await disconnectGoogle(); // revoked or expired grant: ask to connect again
        }
        return undefined;
    }
}

/** Loads the Keychain entry once at start. */
export async function initGoogle() {
    if (state.status !== 'loading') {
        return;
    }
    try {
        const saved = await KeyChain.getGenericPassword({service: SERVICE});
        if (saved) {
            tokens = JSON.parse(saved.password) as Tokens;
            if (!hasGoogleScopes(tokens)) {
                await disconnectGoogle(); // a grant from an earlier build (read-only, or no Gmail): connect again
                return;
            }
            set({status: 'on', email: tokens.email});
            return;
        }
    } catch {
        // an unreadable entry is treated as no connection
    }
    set({status: 'off'});
}

/** Opens Google's sign-in. Resolves to an error string, or undefined on success or cancel. */
export async function connectGoogle(): Promise<string | undefined> {
    if (!isConfigured()) {
        return 'not_configured';
    }
    const verifier = verifierFrom(getRandomBytes(64));
    const challenge = base64Url(await digestStringAsync(CryptoDigestAlgorithm.SHA256, verifier, {encoding: CryptoEncoding.BASE64}));
    const oauthState = randomUUID();
    const redirectUri = redirectUriFor(GOOGLE_IOS_CLIENT_ID);
    const result = await openAuthSessionAsync(buildAuthUrl(GOOGLE_IOS_CLIENT_ID, challenge, oauthState), redirectUri);
    if (result.type !== 'success') {
        return undefined; // the user closed the sheet
    }
    const {code, error} = parseRedirect(result.url, oauthState);
    if (!code) {
        return error;
    }
    try {
        const t = tokensFrom(await postToken({client_id: GOOGLE_IOS_CLIENT_ID, code, code_verifier: verifier, redirect_uri: redirectUri, grant_type: 'authorization_code'}));
        if (!hasGoogleScopes(t)) {
            return 'scope_missing'; // a box (calendar or Gmail) was unticked on Google's consent screen
        }
        const info = await fetch(USERINFO_URL, {headers: {Authorization: `Bearer ${t.accessToken}`}});
        t.email = info.ok ? (await info.json()).email : undefined;
        await save(t);
        months.clear();
        set({status: 'on', email: t.email, events: [], error: undefined});
        return undefined;
    } catch (e) {
        logWarning('Google connect failed', String(e));
        return 'exchange_failed';
    }
}

export async function disconnectGoogle() {
    const t = tokens;
    tokens = undefined;
    months.clear();
    await KeyChain.resetGenericPassword({service: SERVICE});
    set({status: 'off', email: undefined, events: []});
    if (t) {
        fetch(`${REVOKE_URL}?token=${encodeURIComponent(t.refreshToken ?? t.accessToken)}`, {method: 'POST'}).catch(() => undefined);
    }
}

const monthKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;

async function loadMonth(year: number, month: number, force: boolean) {
    const key = `${year}-${month}`;
    if ((months.has(key) && !force) || inflight.has(key)) {
        return;
    }
    const run = (async () => {
        const token = await accessToken();
        if (!token) {
            return;
        }
        const q = form({
            timeMin: new Date(year, month, 1).toISOString(),
            timeMax: new Date(year, month + 1, 1).toISOString(),
            singleEvents: 'true',
            orderBy: 'startTime',
            maxResults: '250',
        });
        const res = await fetch(`${EVENTS_URL}?${q}`, {headers: {Authorization: `Bearer ${token}`}});
        if (!res.ok) {
            set({error: `events ${res.status}`});
            return;
        }
        months.set(key, toCalEvents(((await res.json()).items ?? []) as GEvent[]));
        set({error: undefined});
        rebuild();
    })();
    inflight.set(key, run);
    try {
        await run;
    } catch (e) {
        set({error: String(e)});
    } finally {
        inflight.delete(key);
    }
}

/** Fetch the months that cover [from, to]. `force` refetches (pull to refresh, app focus). */
export async function ensureRange(from: number, to: number, force = false) {
    if (state.status !== 'on') {
        return;
    }
    const d = new Date(from);
    d.setDate(1);
    const seen = new Set<string>();
    const jobs: Array<Promise<void>> = [];
    while (d.getTime() <= to && !seen.has(monthKey(d))) {
        seen.add(monthKey(d));
        jobs.push(loadMonth(d.getFullYear(), d.getMonth(), force));
        d.setMonth(d.getMonth() + 1);
    }
    await Promise.all(jobs);
}

const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => {
        listeners.delete(l);
    };
};

export function useGoogleCalendar() {
    return useSyncExternalStore(subscribe, () => state);
}

/** Refetch every month already loaded, after a write. */
const reloadLoaded = () => Promise.all([...months.keys()].map((k) => {
    const [y, m] = k.split('-').map(Number);
    return loadMonth(y, m, true);
}));

async function patchEvent(id: string, body: object) {
    const token = await accessToken();
    if (!token) {
        throw new Error('not connected');
    }
    const res = await fetch(`${EVENTS_URL}/${encodeURIComponent(id)}?sendUpdates=all`, {
        method: 'PATCH',
        headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'},
        body: JSON.stringify(body),
    });
    if (!res.ok) {
        throw new Error(`patch ${res.status}`);
    }
    await reloadLoaded();
}

/** Accept, tentatively accept or decline an invite. Resolves to an error string, or undefined on success. */
export async function respondToEvent(id: string, status: RsvpStatus): Promise<string | undefined> {
    try {
        // Read the attendees fresh: the PATCH replaces the whole list, and the cached copy may be stale.
        const token = await accessToken();
        if (!token) {
            return 'not_connected';
        }
        const res = await fetch(`${EVENTS_URL}/${encodeURIComponent(id)}`, {headers: {Authorization: `Bearer ${token}`}});
        if (!res.ok) {
            return `get ${res.status}`;
        }
        const body = rsvpPatch(((await res.json()) as GEvent).attendees, status);
        if (!body) {
            return 'not_attendee';
        }
        await patchEvent(id, body);
        return undefined;
    } catch (e) {
        logWarning('Google Calendar RSVP failed', String(e));
        return String(e);
    }
}

/** Move an event to a new start, keeping its length. Resolves to an error string, or undefined on success. */
export async function moveEvent(e: CalEvent, newStart: number): Promise<string | undefined> {
    try {
        await patchEvent(e.id, movePatch(e.start, e.end, newStart, new Intl.DateTimeFormat().resolvedOptions().timeZone));
        return undefined;
    } catch (err) {
        logWarning('Google Calendar move failed', String(err));
        return String(err);
    }
}
