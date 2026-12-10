// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {useEffect} from 'react';
import {AppState} from 'react-native';

import {DAY, startOfDay, type CalEvent} from './events';
import {ensureRange, initGoogle, useGoogleCalendar} from './google_store';

const NONE: CalEvent[] = [];

/**
 * Events for Today and Calendar: Google Calendar when connected, none otherwise (no sample data).
 * Loads the months around [from, to] and refetches when the app returns.
 */
export function useCalendar(from = startOfDay(Date.now()) - (7 * DAY), to = startOfDay(Date.now()) + (35 * DAY)) {
    const g = useGoogleCalendar();

    useEffect(() => {
        initGoogle();
    }, []);

    useEffect(() => {
        if (g.status === 'on') {
            ensureRange(from, to);
        }
    }, [g.status, from, to]);

    useEffect(() => {
        const sub = AppState.addEventListener('change', (s) => s === 'active' && ensureRange(from, to, true));
        return () => sub.remove();
    }, [from, to]);

    const connected = g.status === 'on';
    return {events: connected ? g.events : NONE, connected, status: g.status, email: g.email, error: g.error};
}
