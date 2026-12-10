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

// shortcut: SAMPLE events from the design, placed around today, shown until Google Calendar is connected.
const at = (offset: number, h: number, m: number) => dayStart(offset) + (((h * 60) + m) * 60000);
const ev = (id: string, d: number, h0: [number, number], h1: [number, number], title: string, who: string, loc: string, invite?: boolean): CalEvent =>
    ({id, title, start: at(d, ...h0), end: at(d, ...h1), who, loc, invite});

export const sampleEvents = (): CalEvent[] => [
    ev('s1', 0, [8, 15], [8, 45], 'Standup', 'Studio team · 6 going', 'Studio, 3rd floor'),
    ev('s2', 0, [10, 20], [11, 0], 'Design review', 'Lateefa K. · 4 going', 'Google Meet'),
    ev('s3', 0, [14, 0], [14, 45], 'Sadara weekly', 'Sadara · 5 going', 'Sadara HQ, meeting room B'),
    ev('s4', 0, [16, 20], [17, 0], 'Pioneer Council stand review', 'Abhishek N. · 3 going', 'Google Meet', true),
    ev('s5', 2, [10, 0], [11, 0], 'WPS production sync', 'Production · 7 going', 'Google Meet'),
    ev('s6', 3, [9, 30], [10, 0], 'Weekly planning', 'Leadership · 4 going', 'Studio'),
    ev('s7', 3, [11, 0], [12, 0], 'Brand workshop with TAM', 'Lateefa K. · 4 going', 'Google Meet', true),
    ev('s8', -2, [15, 0], [16, 0], 'Nirvana pitch prep', 'Ahmad · 3 going', 'Studio'),
    ev('s9', -1, [11, 0], [11, 30], 'Finance check-in', 'Lateefa K. · 2 going', 'Google Meet'),
    ev('s10', 5, [14, 0], [15, 0], 'WPS rehearsal', 'Events · 12 going', 'ADNEC Hall 5'),
    ev('s11', 6, [10, 0], [10, 30], 'Thursday deploy', 'Salem · 3 going', 'Google Meet'),
    ev('s12', 10, [9, 30], [10, 0], 'Weekly planning', 'Leadership · 4 going', 'Studio'),
    ev('s13', 12, [13, 0], [14, 0], 'Sadara quarterly review', 'Sadara · 8 going', 'Sadara HQ'),
];
