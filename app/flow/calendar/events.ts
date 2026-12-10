// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

// One shape for a calendar event, whether it comes from Google Calendar or the design's sample data.

export type CalEvent = {
    id: string;
    title: string;
    start: number; // ms
    end: number;
    allDay?: boolean;
    who: string; // "Lateefa K. · 4 going"
    loc?: string;
    link?: string;
    invite?: boolean; // the user has not answered yet
    rsvp?: string; // the user's own responseStatus, when they are an attendee
    editable?: boolean; // the user may change the time (organizer, own event, or guests can modify)
};

export const DAY = 86400000;

export const startOfDay = (ms: number) => {
    const d = new Date(ms);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
};

/** Whole days from today's start (0 = today, -1 = yesterday). Uses calendar dates, so DST is safe. */
export const dayOffset = (ms: number, now = Date.now()) => Math.round((startOfDay(ms) - startOfDay(now)) / DAY);

export const dayStart = (offset: number, now = Date.now()) => {
    const d = new Date(startOfDay(now));
    d.setDate(d.getDate() + offset);
    return d.getTime();
};

/** Hours since midnight as a decimal (10:20 -> 10.33). */
export const hourOf = (ms: number) => {
    const d = new Date(ms);
    return d.getHours() + (d.getMinutes() / 60);
};

export const eventsOn = (events: CalEvent[], offset: number, now = Date.now()) => {
    const from = dayStart(offset, now);
    const to = dayStart(offset + 1, now);
    return events.filter((e) => e.start < to && e.end > from).sort((a, b) => a.start - b.start);
};
