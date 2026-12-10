// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

// shortcut: SAMPLE data from the Perch iPhone design (perch-iphone.html), wired to nothing. Heads up,
// Marketing, No action, invites, Running and Owed stay static until Flow has a triage source,
// Google Calendar and monday. Replace each block with its real source; the screens only read these shapes.

export type SampleMsg = {n?: string; t?: string; x: string; nw?: boolean; me?: boolean};
export type SampleCard = {key: string; src: string; who: string; sub?: string; subj?: string; msgs?: SampleMsg[]; need?: string; info?: string};

export const HEADS: SampleCard[] = [
    {key: 'h1',
        src: 'SLACK · CHANNEL',
        who: 'Sara El Amin',
        msgs: [{n: 'Sara El Amin', t: '9:12 AM', x: 'FYI, the Pioneer Council stand drawings came back from the venue with two notes on the rigging height.', nw: true}],
        info: 'Nobody is waiting on you. The venue notes are attached to the monday item and Abhishek has picked them up.'},
    {key: 'h2',
        src: 'MONDAY · COMMENT ON YOUR ITEM',
        who: 'WPS app home page',
        sub: 'Khaled · on your item',
        msgs: [{n: 'Khaled', t: '8:20 AM', x: 'Uploaded v3 of the home page. Ready when you are, no rush.', nw: true}],
        info: 'Informational. The item is not due until next week.'},
    {key: 'h3',
        src: 'GMAIL · THREAD REPLY',
        who: 'Venue access passes',
        sub: 'Bassel · you are in Cc',
        msgs: [{n: 'Bassel', t: '7:58 AM', x: 'Passes for the build crew are confirmed for Saturday, gate 3.', nw: true}],
        info: 'You are in Cc. Nothing is asked of you.'},
];

export const MARKETING: SampleCard[] = [
    {key: 'm1', src: 'GMAIL · RECEIPT', who: 'Intercom', subj: 'Your October invoice is ready', info: 'Monthly billing receipt, AED 1,840, paid automatically on the card ending 4417. Nothing to do.'},
    {key: 'm2', src: 'GMAIL · NEWSLETTER', who: 'Figma', subj: 'What’s new in Figma this month', info: 'Product newsletter. Six feature announcements.'},
    {key: 'm3', src: 'GMAIL · VERIFICATION CODE', who: 'Google', subj: 'Your verification code', info: 'One-time code for a sign-in at 7:12 AM. Expired.'},
    {key: 'm4', src: 'GMAIL · PROMOTION', who: 'Emirates Skywards', subj: 'Double miles this weekend', info: 'Promotional email.'},
    {key: 'm5', src: 'GMAIL · RECEIPT', who: 'Careem', subj: 'Your trip receipt', info: 'AED 46.50, Al Maryah Island to Saadiyat.'},
];

export const NO_ACTION: SampleCard[] = [
    {key: 'x1', src: 'GOOGLE CALENDAR', who: 'Google Calendar', subj: 'Design review moved to 10:20 AM', info: 'Lateefa K. shifted it by twenty minutes. You had already accepted, so the change is in your calendar.'},
];

/** Kept quiet today (the "N quiet" slot when no invite waits). */
export const QUIET = {total: 47, lines: [{n: 31, t: 'Newsletters and promotions'}, {n: 9, t: 'Receipts and verification codes'}, {n: 7, t: 'Channel chatter you are not part of'}]};

export type RunItem = {id: string; state: 'wait' | 'run' | 'done'; t: string; s: string; src: string; p?: number; hits?: string; q?: string; text?: string; origin?: string; trail?: string[]};

export const RUNNING: RunItem[] = [
    {id: 'r1', state: 'wait', t: 'Reply to Nadia Rahman', s: 'Drafted from your note. Waiting for your OK.', src: 'Gmail', hits: 'Nadia Rahman', q: 'Send this reply?', text: 'Hi Nadia, the middle band works for us. I’ll confirm the final count by Wednesday.', origin: 'From your note at 9:40 AM'},
    {id: 'r2', state: 'run', t: 'Summarising the #launch thread', s: '84 messages since yesterday', src: 'Slack', p: 60},
    {id: 'r3', state: 'run', t: 'Moving the Sadara weekly to Thursday', s: 'Checking everyone’s calendar', src: 'Calendar', p: 35},
    {id: 'r4', state: 'done', t: 'Sent reply to Lateefa K.', s: 'Sent 9:14 AM', src: 'Slack', trail: ['You asked at 9:12 AM', 'Perch drafted it', 'You approved at 9:14 AM', 'Sent at 9:14 AM'], text: 'Thanks Lateefa, forwarding to finance now.'},
    {id: 'r5', state: 'done', t: 'Accepted Design review', s: 'Sent 8:02 AM', src: 'Calendar', trail: ['You tapped Yes at 8:01 AM', 'Confirmed at 8:02 AM', 'Lateefa K. was told'], text: 'Yes, going.'},
];

export type OwedItem = {id: string; t: string; s: string; due: string; late?: boolean; quote: string; when: string; sugg: string};
export type TaskItem = {id: string; t: string; board: string; status: string; due: string; by: string};

export const OWED: {you: OwedItem[]; them: OwedItem[]; tasks: TaskItem[]} = {
    you: [
        {id: 'o1', t: 'Answer Salem on the Thursday deploy', s: 'Salem · Slack', due: '6:00 PM today', late: true, quote: 'I’ll get back to you on the deploy by 6 today.', when: 'You said this yesterday at 4:12 PM', sugg: 'He is holding the deploy slot. A one-line yes or no clears it.'},
        {id: 'o2', t: 'High-res set to Bassel', s: 'Bassel · Gmail', due: '5 days late', late: true, quote: 'Will send the high-res set over by end of week.', when: 'You said this last Friday', sugg: 'The set is in the Drive folder “Final selects”. Sharing the link would close it.'},
        {id: 'o3', t: 'Look at the hosting invoice', s: 'Lateefa K. · Slack', due: 'Tonight', quote: 'Thanks, I’ll look at it tonight.', when: 'You said this at 11:03 PM', sugg: 'Lateefa has also asked for approval this morning. Approving it there closes both.'},
    ],
    them: [
        {id: 'o4', t: 'Final quantities from Nadia', s: 'Nadia Rahman · Gmail', due: 'Wed', quote: 'I’ll send final quantities by Wednesday.', when: 'Nadia said this on Monday', sugg: 'Not late yet. Perch will remind you Wednesday afternoon if nothing arrives.'},
        {id: 'o5', t: 'Nirvana intro call from Ahmad', s: 'Ahmad · WhatsApp note', due: '2 days late', late: true, quote: 'I’ll set up the intro with Nirvana this week.', when: 'Ahmad said this last Sunday', sugg: 'A short nudge usually works.'},
        {id: 'o6', t: 'Venue window confirmation', s: 'Khaled · Slack', due: 'Today', quote: 'Will confirm the venue window with them today.', when: 'Khaled said this at 8:30 AM', sugg: 'Due later today. No action yet.'},
    ],
    tasks: [
        {id: 't1', t: 'Pioneer Council stand drawings', board: 'Events · WPS 2026', status: 'In progress', due: 'Sun 4 Oct', by: 'Abhishek Nair'},
        {id: 't2', t: 'WPS app home page review', board: 'Code · WPS app', status: 'Stuck', due: 'Thu 8 Oct', by: 'Khaled'},
        {id: 't3', t: 'Q4 print run sign-off', board: 'Production', status: 'Not started', due: 'Thu 8 Oct', by: 'Nadia Rahman'},
    ],
};

export const owedLateCount = () => [...OWED.you, ...OWED.them].filter((o) => o.late).length;
