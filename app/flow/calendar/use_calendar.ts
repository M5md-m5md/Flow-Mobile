// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {useEffect, useMemo} from 'react';
import {AppState} from 'react-native';

import {DAY, sampleEvents, startOfDay, type CalEvent} from './events';
import {ensureRange, initGoogle, useGoogleCalendar} from './google_store';

/**
 * Events for Today and Calendar: Google Calendar when connected, the design's sample otherwise
 * (`sample` says which). Loads the months around [from, to] and refetches when the app returns.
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

    const sample = g.status !== 'on';
    const events: CalEvent[] = useMemo(() => (sample ? sampleEvents() : g.events), [sample, g.events]);
    return {events, sample, status: g.status, email: g.email, error: g.error};
}
