// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useMemo, useState} from 'react';
import {defineMessages, useIntl} from 'react-intl';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {respondToEvent, useGoogleCalendar} from '../calendar/google_store';
import {usePalette, type Palette} from '../perch/palette';
import {BackBtn, Btn, BtnRow, Kv, Sheet, useToast, useUi} from '../perch/ui';

import type {CalEvent} from '../calendar/events';
import type {RsvpStatus} from '../calendar/google';

export type Answer = 'Yes' | 'Maybe' | 'No';
export const ANSWERS: Answer[] = ['Yes', 'Maybe', 'No'];
const STATUS: Record<Answer, RsvpStatus> = {Yes: 'accepted', Maybe: 'tentative', No: 'declined'};

const messages = defineMessages({
    sent: {id: 'flow.invites.sent', defaultMessage: 'Reply sent.'},
    failed: {id: 'flow.invites.failed', defaultMessage: 'Could not send your reply. Try again.'},
    sample: {id: 'flow.invites.sample', defaultMessage: 'This is a sample invite. Connect Google Calendar to reply. Nothing was sent.'},
});

const getStyles = (p: Palette) => StyleSheet.create({
    dhead: {flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6},
    title: {fontSize: 20, fontWeight: '700', color: p.text},
    ctr: {marginLeft: 'auto', fontSize: 13, fontWeight: '600', color: p.faint},
    icard: {backgroundColor: p.card, borderWidth: 1, borderColor: p.line, borderRadius: 16, padding: 16, marginTop: 12},
    t: {fontSize: 17, fontWeight: '600', color: p.text},
    s: {fontSize: 14, color: p.faint, marginTop: 4},
    rsvp: {flexDirection: 'row', gap: 8, marginTop: 14},
    rb: {flex: 1, height: 46, borderRadius: 23, backgroundColor: p.card, borderWidth: 1, borderColor: p.line2, alignItems: 'center', justifyContent: 'center'},
    rbSel: {backgroundColor: p.teal, borderColor: p.teal},
    rbText: {fontWeight: '600', fontSize: 15, color: p.text},
    rbTextSel: {color: p.onTeal},
    plan: {backgroundColor: p.card, borderWidth: 1, borderColor: p.line, borderRadius: 16, padding: 16, marginTop: 12},
    h: {fontSize: 20, fontWeight: '700', letterSpacing: -0.4, color: p.text},
});

export const whenOf = (intl: ReturnType<typeof useIntl>, e: CalEvent) => {
    const day = intl.formatDate(e.start, {weekday: 'short', day: 'numeric', month: 'short'});
    if (e.allDay) {
        return day;
    }
    const t = (ms: number) => intl.formatTime(ms, {hour: 'numeric', minute: '2-digit'});
    return `${day} · ${t(e.start)} to ${t(e.end)}`;
};

/** Yes / Maybe / No, then a confirm sheet. Send replies through Google Calendar; a sample invite sends nothing. */
export function Rsvp({event, onDone}: {event: CalEvent; onDone: (msg: string) => void}) {
    const intl = useIntl();
    const p = usePalette();
    const {ui} = useUi();
    const styles = useMemo(() => getStyles(p), [p]);
    const [ans, setAns] = useState<Answer | undefined>();
    const [busy, setBusy] = useState(false);
    const current = (Object.keys(STATUS) as Answer[]).find((a) => STATUS[a] === event.rsvp); // the answer already given
    const live = useGoogleCalendar().status === 'on';
    const send = async (a: Answer) => {
        if (!live) {
            setAns(undefined);
            onDone(intl.formatMessage(messages.sample));
            return;
        }
        setBusy(true);
        const err = await respondToEvent(event.id, STATUS[a]);
        setBusy(false);
        setAns(undefined);
        onDone(intl.formatMessage(err ? messages.failed : messages.sent));
    };
    return (
        <>
            <View style={styles.rsvp}>
                {ANSWERS.map((a) => (
                    <Pressable
                        key={a}
                        style={[styles.rb, (ans ?? current) === a && styles.rbSel]}
                        onPress={() => setAns(a)}
                        accessibilityRole='button'
                    >
                        <Text style={[styles.rbText, (ans ?? current) === a && styles.rbTextSel]}>{a}</Text>
                    </Pressable>
                ))}
            </View>
            <Sheet
                visible={Boolean(ans)}
                onClose={() => setAns(undefined)}
            >
                <Text style={ui.stitle}>{'RSVP'}</Text>
                <Text style={styles.h}>{`Reply ${ans} to this invite`}</Text>
                <View style={styles.plan}>
                    <Kv
                        k='Event'
                        v={event.title}
                    />
                    <Kv
                        k='When'
                        v={whenOf(intl, event)}
                    />
                    <Kv
                        k='Tells'
                        v={event.who}
                    />
                </View>
                <BtnRow>
                    <Btn
                        label={intl.formatMessage({id: 'flow.back', defaultMessage: 'Back'})}
                        onPress={() => setAns(undefined)}
                    />
                    <Btn
                        primary={true}
                        label={`Send ${ans}`}
                        disabled={busy}
                        onPress={() => ans && send(ans)}
                    />
                </BtnRow>
                <Text style={ui.fine}>{`Your answer is not sent until you tap Send ${ans}`}</Text>
            </Sheet>
        </>
    );
}

/** Invites, from Today's chip: each pending invite as a card with Yes / Maybe / No. */
export default function Invites({invites, onBack}: {invites: CalEvent[]; onBack: () => void}) {
    const intl = useIntl();
    const p = usePalette();
    const {ui} = useUi();
    const styles = useMemo(() => getStyles(p), [p]);
    const insets = useSafeAreaInsets();
    const {toast, show} = useToast(insets.bottom + 30);
    return (
        <View style={{flex: 1, backgroundColor: p.canvas, paddingTop: insets.top}}>
            <View style={styles.dhead}>
                <BackBtn onPress={onBack}/>
                <Text style={styles.title}>{intl.formatMessage({id: 'flow.invites.title', defaultMessage: 'Invites'})}</Text>
                {invites.length > 0 && <Text style={styles.ctr}>{`${invites.length} waiting`}</Text>}
            </View>
            <ScrollView contentContainerStyle={{paddingHorizontal: 20, paddingBottom: insets.bottom + 40}}>
                {invites.map((e) => (
                    <View
                        key={e.id}
                        style={styles.icard}
                    >
                        <Text style={styles.t}>{e.title}</Text>
                        <Text style={styles.s}>{whenOf(intl, e)}</Text>
                        {Boolean(e.who) && <Text style={styles.s}>{e.who}</Text>}
                        <Rsvp
                            event={e}
                            onDone={show}
                        />
                    </View>
                ))}
                {!invites.length && <Text style={ui.empty}>{intl.formatMessage({id: 'flow.invites.none', defaultMessage: 'No invites waiting.'})}</Text>}
            </ScrollView>
            {toast}
        </View>
    );
}
