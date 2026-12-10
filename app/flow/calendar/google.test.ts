// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {base64Url, buildAuthUrl, isExpired, parseRedirect, redirectUriFor, reversedClientId, toCalEvents, tokensFrom, verifierFrom} from './google';

const ID = '123-abc.apps.googleusercontent.com';

describe('Google sign-in', () => {
    it('reverses the iOS client id into the redirect scheme', () => {
        expect(reversedClientId(ID)).toBe('com.googleusercontent.apps.123-abc');
        expect(redirectUriFor(ID)).toBe('com.googleusercontent.apps.123-abc:/oauth2redirect');
    });

    it('builds a PKCE verifier of unreserved characters, one per byte', () => {
        const v = verifierFrom(new Uint8Array(64).map((_, i) => i * 7));
        expect(v).toHaveLength(64);
        expect(v).toMatch(/^[A-Za-z0-9\-._~]+$/);
    });

    it('turns base64 into base64url', () => {
        expect(base64Url('ab+/cd==')).toBe('ab-_cd');
    });

    it('asks for read-only calendar, offline access and S256', () => {
        const url = new URL(buildAuthUrl(ID, 'CH', 'ST'));
        expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
        expect(url.searchParams.get('scope')).toBe('https://www.googleapis.com/auth/calendar.readonly openid email');
        expect(url.searchParams.get('code_challenge_method')).toBe('S256');
        expect(url.searchParams.get('code_challenge')).toBe('CH');
        expect(url.searchParams.get('access_type')).toBe('offline');
        expect(url.searchParams.get('redirect_uri')).toBe(redirectUriFor(ID));
        expect(url.searchParams.get('state')).toBe('ST');
    });

    it('reads the code only when state matches', () => {
        const base = redirectUriFor(ID);
        expect(parseRedirect(`${base}?state=ST&code=4%2Fabc`, 'ST')).toEqual({code: '4/abc'});
        expect(parseRedirect(`${base}?state=XX&code=c`, 'ST')).toEqual({error: 'state_mismatch'});
        expect(parseRedirect(`${base}?error=access_denied&state=ST`, 'ST')).toEqual({error: 'access_denied'});
    });

    it('treats a token as expired a minute early and keeps the refresh token on refresh', () => {
        const t = tokensFrom({access_token: 'a', expires_in: 3600, refresh_token: 'r'}, undefined, 0);
        expect(isExpired(t, (3600 * 1000) - 61000)).toBe(false);
        expect(isExpired(t, (3600 * 1000) - 59000)).toBe(true);
        const t2 = tokensFrom({access_token: 'b', expires_in: 3600}, {...t, email: 'x@y.z'}, 10);
        expect(t2).toEqual({accessToken: 'b', refreshToken: 'r', expiresAt: 3600010, email: 'x@y.z'});
    });
});

describe('Calendar API events', () => {
    it('drops cancelled and declined events and flags unanswered invites', () => {
        const out = toCalEvents([
            {id: '1', summary: 'A', start: {dateTime: '2026-12-10T09:00:00Z'}, end: {dateTime: '2026-12-10T10:00:00Z'}, hangoutLink: 'https://meet', organizer: {displayName: 'Lateefa'}, attendees: [{self: true, responseStatus: 'needsAction'}, {responseStatus: 'accepted'}]},
            {id: '2', status: 'cancelled', start: {dateTime: '2026-12-10T09:00:00Z'}, end: {dateTime: '2026-12-10T10:00:00Z'}},
            {id: '3', start: {date: '2026-12-11'}, end: {date: '2026-12-12'}, attendees: [{self: true, responseStatus: 'declined'}]},
            {id: '4', start: {date: '2026-12-11'}, end: {date: '2026-12-12'}, organizer: {self: true}},
        ]);
        expect(out.map((e) => e.id)).toEqual(['1', '4']);
        expect(out[0]).toMatchObject({title: 'A', invite: true, loc: 'Google Meet', who: 'Lateefa · 1 going', allDay: false});
        expect(out[1]).toMatchObject({title: '(No title)', allDay: true, who: 'You', invite: false});
    });
});
