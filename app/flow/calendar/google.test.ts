// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {base64Url, buildAuthUrl, hasGoogleScopes, isExpired, movePatch, parseRedirect, redirectUriFor, reversedClientId, rsvpPatch, toCalEvents, tokensFrom, verifierFrom} from './google';
import {GOOGLE_IOS_CLIENT_ID} from './google_config';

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

    it('asks for calendar.events, gmail.modify, offline access and S256', () => {
        const url = new URL(buildAuthUrl(ID, 'CH', 'ST'));
        expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
        expect(url.searchParams.get('scope')).toBe('https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/gmail.modify openid email');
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
        expect(t2).toEqual({accessToken: 'b', refreshToken: 'r', expiresAt: 3600010, email: 'x@y.z', scope: undefined});
    });

    it('treats a token without calendar.events or gmail.modify as disconnected', () => {
        expect(hasGoogleScopes({})).toBe(false);
        expect(hasGoogleScopes({scope: 'openid https://www.googleapis.com/auth/calendar.readonly'})).toBe(false);
        expect(hasGoogleScopes({scope: 'openid https://www.googleapis.com/auth/calendar.events email'})).toBe(false); // the calendar-only build
        expect(hasGoogleScopes({scope: 'https://www.googleapis.com/auth/gmail.modify'})).toBe(false);
        const t = tokensFrom({access_token: 'a', expires_in: 1, scope: 'openid https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/gmail.modify email'});
        expect(hasGoogleScopes(t)).toBe(true);
        expect(hasGoogleScopes(tokensFrom({access_token: 'b', expires_in: 1}, t))).toBe(true); // a refresh keeps it
    });

    it('matches the configured client id to the Info.plist scheme', () => {
        expect(redirectUriFor(GOOGLE_IOS_CLIENT_ID)).toBe('com.googleusercontent.apps.437664779071-9m5gpb47loql2k6qg3rfm00jk0rnot1k:/oauth2redirect');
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

describe('Calendar writes', () => {
    it('changes only the self attendee in an RSVP patch', () => {
        const attendees = [
            {email: 'a@x', responseStatus: 'accepted'},
            {email: 'me@x', self: true, responseStatus: 'needsAction', displayName: 'Me'},
            {email: 'b@x', responseStatus: 'needsAction'},
        ];
        expect(rsvpPatch(attendees, 'declined')).toEqual({attendees: [
            {email: 'a@x', responseStatus: 'accepted'},
            {email: 'me@x', self: true, responseStatus: 'declined', displayName: 'Me'},
            {email: 'b@x', responseStatus: 'needsAction'},
        ]});
        expect(attendees[1].responseStatus).toBe('needsAction'); // the input is not mutated
        expect(rsvpPatch([{email: 'a@x'}], 'accepted')).toBeUndefined();
        expect(rsvpPatch(undefined, 'accepted')).toBeUndefined();
    });

    it('moves an event and keeps its length', () => {
        const s = Date.parse('2026-12-10T09:00:00Z');
        const p = movePatch(s, s + (45 * 60000), Date.parse('2026-12-11T13:30:00Z'), 'Asia/Dubai');
        expect(p).toEqual({
            start: {dateTime: '2026-12-11T13:30:00.000Z', timeZone: 'Asia/Dubai'},
            end: {dateTime: '2026-12-11T14:15:00.000Z', timeZone: 'Asia/Dubai'},
        });
    });
});
