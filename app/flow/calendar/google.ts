// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

// Pure pieces of the Google connection (Calendar and Gmail share one sign-in): PKCE, the sign-in URL, token expiry, and the
// mapping from Calendar API events to CalEvent. No React, no network, no storage.

import type {CalEvent} from './events';

export const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
export const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';
export const EVENTS_URL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
export const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
export const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.modify';
export const SCOPE = `${CALENDAR_SCOPE} ${GMAIL_SCOPE} openid email`;

/** '123-abc.apps.googleusercontent.com' -> 'com.googleusercontent.apps.123-abc' */
export const reversedClientId = (clientId: string) => clientId.split('.').reverse().join('.');

export const redirectUriFor = (clientId: string) => `${reversedClientId(clientId)}:/oauth2redirect`;

const UNRESERVED = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';

/** A PKCE code verifier (RFC 7636: 43-128 unreserved characters) from random bytes. */
export const verifierFrom = (bytes: Uint8Array) => Array.from(bytes, (b) => UNRESERVED[b % UNRESERVED.length]).join('');

/** Base64 (from expo-crypto's digest) to the base64url form PKCE wants. */
export const base64Url = (b64: string) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/[=]+$/, '');

export function buildAuthUrl(clientId: string, challenge: string, state: string) {
    const q = {
        client_id: clientId,
        redirect_uri: redirectUriFor(clientId),
        response_type: 'code',
        scope: SCOPE,
        code_challenge: challenge,
        code_challenge_method: 'S256',
        access_type: 'offline',
        prompt: 'consent',
        state,
    };
    return `${AUTH_URL}?${Object.entries(q).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}

/** Reads `code` from the redirect, after checking `state`. Returns an error string otherwise. */
export function parseRedirect(url: string, state: string): {code?: string; error?: string} {
    const query = url.split('?')[1]?.split('#')[0] ?? '';
    const params: Record<string, string> = {};
    for (const part of query.split('&')) {
        const [k, v = ''] = part.split('=');
        if (k) {
            params[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
        }
    }
    if (params.error) {
        return {error: params.error};
    }
    if (params.state !== state) {
        return {error: 'state_mismatch'};
    }
    return params.code ? {code: params.code} : {error: 'no_code'};
}

export const form = (body: Record<string, string>) => Object.entries(body).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');

export type Tokens = {accessToken: string; refreshToken?: string; expiresAt: number; email?: string; scope?: string};

/**
 * False for a token from an earlier build (no scope stored, read-only calendar, or no Gmail) or one
 * granted with a box unticked: either way the user connects once more.
 */
export const hasGoogleScopes = (t: Pick<Tokens, 'scope'>) => {
    const granted = (t.scope ?? '').split(' ');
    return granted.includes(CALENDAR_SCOPE) && granted.includes(GMAIL_SCOPE);
};

// Refresh a minute early, so a request never leaves with a token that expires in flight.
const SKEW = 60000;
export const isExpired = (t: Pick<Tokens, 'expiresAt'>, now = Date.now()) => now >= t.expiresAt - SKEW;

export function tokensFrom(res: {access_token: string; expires_in: number; refresh_token?: string; scope?: string}, prev?: Tokens, now = Date.now()): Tokens {
    return {
        accessToken: res.access_token,
        refreshToken: res.refresh_token ?? prev?.refreshToken, // a refresh does not return a new one
        expiresAt: now + (res.expires_in * 1000),
        email: prev?.email,
        scope: res.scope ?? prev?.scope,
    };
}

type GTime = {dateTime?: string; date?: string};
export type GAttendee = {self?: boolean; responseStatus?: string; email?: string; displayName?: string};
export type GEvent = {
    id: string;
    status?: string;
    summary?: string;
    start: GTime;
    end: GTime;
    location?: string;
    hangoutLink?: string;
    htmlLink?: string;
    organizer?: {email?: string; displayName?: string; self?: boolean};
    attendees?: GAttendee[];
    guestsCanModify?: boolean;
};

// An all-day date ('2026-12-10') is local midnight, not UTC midnight.
const timeOf = (t: GTime) => (t.dateTime ? Date.parse(t.dateTime) : new Date(`${t.date}T00:00:00`).getTime());

/** Calendar API items to CalEvents. Cancelled and declined events are left out. */
export function toCalEvents(items: GEvent[]): CalEvent[] {
    const out: CalEvent[] = [];
    for (const e of items) {
        const me = e.attendees?.find((a) => a.self);
        if (e.status === 'cancelled' || me?.responseStatus === 'declined') {
            continue;
        }
        const going = e.attendees?.filter((a) => a.responseStatus === 'accepted').length ?? 0;
        const org = e.organizer?.self ? 'You' : (e.organizer?.displayName || e.organizer?.email || '');
        out.push({
            id: e.id,
            title: e.summary || '(No title)',
            start: timeOf(e.start),
            end: timeOf(e.end),
            allDay: !e.start.dateTime,
            who: [org, going ? `${going} going` : ''].filter(Boolean).join(' · '),
            loc: e.location || (e.hangoutLink ? 'Google Meet' : undefined),
            link: e.hangoutLink || e.htmlLink,
            invite: me?.responseStatus === 'needsAction',
            rsvp: me?.responseStatus,
            editable: !e.attendees?.length || Boolean(e.organizer?.self || e.guestsCanModify),
        });
    }
    return out;
}

export type RsvpStatus = 'accepted' | 'tentative' | 'declined';

/**
 * The PATCH body for an RSVP: the full attendees list with only the user's own entry changed
 * (a PATCH replaces the whole array). Undefined when the user is not an attendee.
 */
export function rsvpPatch(attendees: GAttendee[] | undefined, status: RsvpStatus) {
    if (!attendees?.some((a) => a.self)) {
        return undefined;
    }
    return {attendees: attendees.map((a) => (a.self ? {...a, responseStatus: status} : a))};
}

/** The PATCH body that moves an event to `newStart`, keeping its length. */
export function movePatch(start: number, end: number, newStart: number, timeZone: string) {
    return {
        start: {dateTime: new Date(newStart).toISOString(), timeZone},
        end: {dateTime: new Date(newStart + (end - start)).toISOString(), timeZone},
    };
}
