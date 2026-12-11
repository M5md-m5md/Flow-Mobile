// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

// Email in the Messages tab: the Gmail inbox, one thread, and the composer for a reply or a new
// email. The design has no mail screen, so this reuses the Perch list, sheet, button and toast.

import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {defineMessages, useIntl, type IntlShape} from 'react-intl';
import {ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import Animated, {FadeOutLeft, LinearTransition} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {connectGoogle, isConfigured, useGoogleCalendar} from '../calendar/google_store';
import {getSegStyles} from '../owed/owed_screen';
import {usePalette, type Palette} from '../perch/palette';
import {BackBtn, Btn, BtnRow, Kv, Sheet, useToast, useUi} from '../perch/ui';
import {getListStyles} from '../today/running';

import {MAIL_GROUPS, nameOf, replyFields, type Mail, type MailGroup, type ThreadRow} from './gmail';
import {archiveThreads, loadInbox, openThread, resetGmail, sendMail, unarchiveThreads, useGmail} from './gmail_store';

// defineMessages keeps the ids static: babel-plugin-formatjs fails the release bundle on a dynamic {id, defaultMessage}.
const messages = defineMessages({
    connect: {id: 'flow.email.connect', defaultMessage: 'Connect Google'},
    connectBody: {id: 'flow.email.connect_body', defaultMessage: 'Connect your Google account to read, answer and send email here. The same sign-in brings in your calendar.'},
    notConfigured: {id: 'flow.email.not_configured', defaultMessage: 'Google sign-in is not configured yet.'},
    connectFailed: {id: 'flow.email.connect_failed', defaultMessage: 'Could not connect Google.'},
    scopeMissing: {id: 'flow.email.scope_missing', defaultMessage: 'Allow Gmail and Calendar on the Google screen, then connect again.'},
    empty: {id: 'flow.email.empty', defaultMessage: 'Your inbox is empty.'},
    loadFailed: {id: 'flow.email.load_failed', defaultMessage: 'Could not load your email. Pull down to try again.'},
    threadFailed: {id: 'flow.email.thread_failed', defaultMessage: 'Could not open this email.'},
    reply: {id: 'flow.email.reply', defaultMessage: 'Reply'},
    newEmail: {id: 'flow.email.new', defaultMessage: 'NEW EMAIL'},
    replyTitle: {id: 'flow.email.reply_title', defaultMessage: 'REPLY'},
    to: {id: 'flow.email.to', defaultMessage: 'To'},
    subject: {id: 'flow.email.subject', defaultMessage: 'Subject'},
    body: {id: 'flow.email.body', defaultMessage: 'Write your email…'},
    cancel: {id: 'flow.email.cancel', defaultMessage: 'Cancel'},
    send: {id: 'flow.email.send', defaultMessage: 'Send'},
    fine: {id: 'flow.email.fine', defaultMessage: 'Nothing is sent until you tap Send'},
    sent: {id: 'flow.email.sent', defaultMessage: 'Email sent.'},
    sendFailed: {id: 'flow.email.send_failed', defaultMessage: 'Could not send your email. Try again.'},
    toLine: {id: 'flow.email.to_line', defaultMessage: 'To {to}'},
    people: {id: 'flow.email.group_people', defaultMessage: 'People'},
    marketing: {id: 'flow.email.group_marketing', defaultMessage: 'Marketing'},
    notifications: {id: 'flow.email.group_notifications', defaultMessage: 'Notifications'},
    groupEmpty: {id: 'flow.email.group_empty', defaultMessage: 'Nothing here. All done.'},
    done: {id: 'flow.email.done', defaultMessage: 'Done'},
    doneMany: {id: 'flow.email.done_many', defaultMessage: '{count} done'},
    undo: {id: 'flow.email.undo', defaultMessage: 'Undo'},
    doneFailed: {id: 'flow.email.done_failed', defaultMessage: 'Could not archive. It is back in your inbox.'},
    undoFailed: {id: 'flow.email.undo_failed', defaultMessage: 'Could not undo. Find it in All Mail.'},
    markDone: {id: 'flow.email.mark_done', defaultMessage: 'Mark done'},
    clearAll: {id: 'flow.email.clear_all', defaultMessage: 'Clear all'},
    clearTitle: {id: 'flow.email.clear_title', defaultMessage: 'Clear all {count} emails?'},
    clearBody: {id: 'flow.email.clear_body', defaultMessage: 'They are archived, not deleted. You can undo it for a few seconds.'},
});

type ToastFn = (m: string, action?: {label: string; onPress: () => void}) => void;

/** Done on one or many threads: archive at once, "Done · Undo" toast, and an error toast if Gmail refuses. */
export async function finishMail(intl: IntlShape, rows: ThreadRow[], onToast: ToastFn) {
    const undo = async () => {
        if (await unarchiveThreads(rows)) {
            onToast(intl.formatMessage(messages.undoFailed));
        }
    };
    onToast(rows.length === 1 ? intl.formatMessage(messages.done) : intl.formatMessage(messages.doneMany, {count: rows.length}), {label: intl.formatMessage(messages.undo), onPress: undo});
    if (await archiveThreads(rows)) {
        onToast(intl.formatMessage(messages.doneFailed));
    }
}

const getStyles = (p: Palette) => StyleSheet.create({
    connect: {marginHorizontal: 20, marginTop: 12, marginBottom: 4, padding: 16, borderRadius: 14, backgroundColor: p.greenTint2},
    connectT: {fontSize: 15, fontWeight: '600', color: p.green},
    connectS: {fontSize: 13.5, color: p.dim, marginTop: 4, lineHeight: 19},
    unread: {fontWeight: '700'},
    tick: {width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: p.line2, marginTop: 1},
    tickUn: {borderColor: p.green},
    count: {color: p.faint},
    clear: {alignSelf: 'flex-end', paddingHorizontal: 20, paddingVertical: 6, fontSize: 14, fontWeight: '600', color: p.green},
    mcard: {backgroundColor: p.card, borderWidth: 1, borderColor: p.line, borderRadius: 16, padding: 16, marginTop: 12},
    mhead: {flexDirection: 'row', alignItems: 'baseline', gap: 8},
    from: {flex: 1, fontSize: 15, fontWeight: '700', color: p.text},
    date: {fontSize: 13, color: p.faint},
    body: {fontSize: 15.5, lineHeight: 22, color: p.text, marginTop: 10},
    subj: {fontSize: 21, fontWeight: '700', letterSpacing: -0.4, lineHeight: 26, color: p.text, paddingHorizontal: 20, marginTop: 6},
    field: {backgroundColor: p.card, borderWidth: 1, borderColor: p.line, borderRadius: 14, paddingHorizontal: 14, height: 46, fontSize: 16, color: p.text, marginBottom: 10},
});

/** Today's time, otherwise the day, like Mail. */
export const dateOf = (intl: IntlShape, ms: number) => (new Date(ms).toDateString() === new Date().toDateString() ? intl.formatTime(ms, {hour: 'numeric', minute: '2-digit'}) : intl.formatDate(ms, {day: 'numeric', month: 'short'}));

/** Opens Google's sign-in (the one Calendar uses). Resolves to a message to show, or undefined. */
export async function connectMessage(intl: IntlShape) {
    if (!isConfigured()) {
        return intl.formatMessage(messages.notConfigured);
    }
    const err = await connectGoogle();
    if (!err) {
        return undefined;
    }
    return intl.formatMessage(err === 'scope_missing' ? messages.scopeMissing : messages.connectFailed);
}

/** The inbox list, or "Connect Google". Pull to refresh. */
export function EmailList({onOpen, onToast, bottom}: {onOpen: (t: ThreadRow) => void; onToast: ToastFn; bottom: number}) {
    const intl = useIntl();
    const p = usePalette();
    const {ui} = useUi();
    const list = useMemo(() => getListStyles(p), [p]);
    const styles = useMemo(() => getStyles(p), [p]);
    const seg = useMemo(() => getSegStyles(p), [p]);
    const g = useGoogleCalendar();
    const mail = useGmail();
    const [pulling, setPulling] = useState(false);
    const [group, setGroup] = useState<MailGroup>('people');
    const rows = mail.threads.filter((t) => t.group === group);

    useEffect(() => {
        if (g.status === 'on') {
            loadInbox();
        } else {
            resetGmail();
        }
    }, [g.status, g.email]);

    const refresh = useCallback(async () => {
        setPulling(true);
        await loadInbox();
        setPulling(false);
    }, []);

    if (g.status === 'loading') {
        return null;
    }
    if (g.status === 'off') {
        return (
            <View style={styles.connect}>
                <Text style={styles.connectT}>{intl.formatMessage(messages.connect)}</Text>
                <Text style={styles.connectS}>{intl.formatMessage(messages.connectBody)}</Text>
                <BtnRow>
                    <Btn
                        primary={true}
                        label={intl.formatMessage(messages.connect)}
                        onPress={async () => {
                            const m = await connectMessage(intl);
                            if (m) {
                                onToast(m);
                            }
                        }}
                        testID='email.connect'
                    />
                </BtnRow>
            </View>
        );
    }
    const clearAll = () => Alert.alert(intl.formatMessage(messages.clearTitle, {count: rows.length}), intl.formatMessage(messages.clearBody), [
        {text: intl.formatMessage(messages.cancel), style: 'cancel'},
        {text: intl.formatMessage(messages.clearAll), style: 'destructive', onPress: () => finishMail(intl, rows, onToast)},
    ]);

    // Counts are UNREAD threads among the loaded ones (at most 30 per group).
    const unread = (k: MailGroup) => mail.threads.filter((t) => t.group === k && t.unread).length;

    return (
        <>
            <View style={seg.seg}>
                {MAIL_GROUPS.map((k) => (
                    <Pressable
                        key={k}
                        style={[seg.b, group === k && seg.on]}
                        onPress={() => setGroup(k)}
                        accessibilityRole='tab'
                        accessibilityState={{selected: group === k}}
                        testID={`email.group.${k}`}
                    >
                        <Text
                            style={[seg.t, group === k && seg.tOn]}
                            numberOfLines={1}
                        >
                            {intl.formatMessage(messages[k])}
                            {unread(k) > 0 && <Text style={styles.count}>{` ${unread(k)}`}</Text>}
                        </Text>
                    </Pressable>
                ))}
            </View>
            {group !== 'people' && rows.length > 0 && (
                <Text
                    style={styles.clear}
                    onPress={clearAll}
                    accessibilityRole='button'
                    testID='email.clear_all'
                >{intl.formatMessage(messages.clearAll)}</Text>
            )}
            <ScrollView
                contentContainerStyle={{paddingBottom: bottom}}
                refreshControl={
                    <RefreshControl
                        refreshing={pulling}
                        onRefresh={refresh}
                    />
                }
                testID='email.list'
            >
                {!mail.loaded && mail.loading && <ActivityIndicator style={{marginTop: 40}}/>}
                {mail.error && !mail.loading && <Text style={ui.empty}>{intl.formatMessage(messages.loadFailed)}</Text>}
                {mail.loaded && !rows.length && !mail.error && <Text style={ui.empty}>{intl.formatMessage(mail.threads.length ? messages.groupEmpty : messages.empty)}</Text>}
                {rows.map((t) => (
                    <Animated.View
                        key={t.id}
                        exiting={FadeOutLeft.duration(220)}
                        layout={LinearTransition}
                    >
                        <Pressable
                            style={list.li}
                            onPress={() => onOpen(t)}
                            accessibilityRole='button'
                            testID={`email.row.${t.id}`}
                        >
                            <Pressable
                                style={[styles.tick, t.unread && styles.tickUn]}
                                onPress={() => finishMail(intl, [t], onToast)}
                                hitSlop={10}
                                accessibilityRole='button'
                                accessibilityLabel={intl.formatMessage(messages.markDone)}
                                testID={`email.done.${t.id}`}
                            />
                            <View style={list.m}>
                                <Text
                                    style={[list.t, !t.unread && {fontWeight: '500'}]}
                                    numberOfLines={1}
                                >{t.from}</Text>
                                <Text
                                    style={[list.s, {color: p.text}, t.unread && styles.unread]}
                                    numberOfLines={1}
                                >{t.subject}</Text>
                                <Text
                                    style={list.s}
                                    numberOfLines={2}
                                >{t.snippet}</Text>
                            </View>
                            <Text style={list.r}>{dateOf(intl, t.date)}</Text>
                        </Pressable>
                    </Animated.View>
                ))}
            </ScrollView>
        </>
    );
}

type Reply = {to: string; subject: string; inReplyTo?: string; references?: string; threadId: string};

/** The composer sheet: a reply (To and Subject fixed) or a new email. The Send tap is the confirmation. */
export function Composer({visible, reply, onClose, onDone}: {visible: boolean; reply?: Reply; onClose: () => void; onDone: (msg: string) => void}) {
    const intl = useIntl();
    const p = usePalette();
    const {ui} = useUi();
    const styles = useMemo(() => getStyles(p), [p]);
    const [to, setTo] = useState('');
    const [subject, setSubject] = useState('');
    const [body, setBody] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (visible) {
            setTo('');
            setSubject('');
            setBody('');
        }
    }, [visible]);

    const dest = reply?.to ?? to.trim();
    const send = async () => {
        setBusy(true);
        const err = await sendMail(reply ? {...reply, body} : {to: dest, subject: subject.trim(), body}, reply?.threadId);
        setBusy(false);
        if (!err) {
            onClose();
        }
        onDone(intl.formatMessage(err ? messages.sendFailed : messages.sent));
    };

    return (
        <Sheet
            visible={visible}
            onClose={onClose}
        >
            <Text style={ui.stitle}>{intl.formatMessage(reply ? messages.replyTitle : messages.newEmail)}</Text>
            {reply ? (
                <View style={{marginBottom: 12}}>
                    <Kv
                        k={intl.formatMessage(messages.to)}
                        v={reply.to}
                    />
                    <Kv
                        k={intl.formatMessage(messages.subject)}
                        v={reply.subject}
                    />
                </View>
            ) : (
                <>
                    <TextInput
                        style={styles.field}
                        value={to}
                        onChangeText={setTo}
                        placeholder={intl.formatMessage(messages.to)}
                        placeholderTextColor={p.faint}
                        keyboardType='email-address'
                        autoCapitalize='none'
                        autoCorrect={false}
                        autoFocus={true}
                        testID='email.compose.to'
                    />
                    <TextInput
                        style={styles.field}
                        value={subject}
                        onChangeText={setSubject}
                        placeholder={intl.formatMessage(messages.subject)}
                        placeholderTextColor={p.faint}
                        testID='email.compose.subject'
                    />
                </>
            )}
            <TextInput
                style={ui.input}
                value={body}
                onChangeText={setBody}
                multiline={true}
                autoFocus={Boolean(reply)}
                placeholder={intl.formatMessage(messages.body)}
                placeholderTextColor={p.faint}
                testID='email.compose.body'
            />
            <BtnRow>
                <Btn
                    label={intl.formatMessage(messages.cancel)}
                    onPress={onClose}
                />
                <Btn
                    primary={true}
                    label={intl.formatMessage(messages.send)}
                    disabled={busy || !body.trim() || !/\S+@\S+/.test(dest)}
                    onPress={send}
                    testID='email.compose.send'
                />
            </BtnRow>
            <Text style={ui.fine}>{intl.formatMessage(messages.fine)}</Text>
        </Sheet>
    );
}

/** One thread, oldest first, with Reply and Done (archive, then back). Opening it marks it read. */
export function EmailThread({row, onBack, onDone}: {row: ThreadRow; onBack: () => void; onDone: () => void}) {
    const intl = useIntl();
    const p = usePalette();
    const {ui} = useUi();
    const list = useMemo(() => getListStyles(p), [p]);
    const styles = useMemo(() => getStyles(p), [p]);
    const insets = useSafeAreaInsets();
    const {toast, show} = useToast(insets.bottom + 30);
    const me = useGoogleCalendar().email;
    const [mails, setMails] = useState<Mail[] | undefined>();
    const [failed, setFailed] = useState(false);
    const [replying, setReplying] = useState(false);

    useEffect(() => {
        openThread(row.id).then(setMails, () => setFailed(true));
    }, [row.id]);

    const reply = mails?.length ? {...replyFields(mails, me), threadId: row.id} : undefined;

    return (
        <View
            style={{flex: 1, backgroundColor: p.canvas, paddingTop: insets.top}}
            testID='email.thread'
        >
            <View style={list.dhead}>
                <BackBtn onPress={onBack}/>
            </View>
            <Text style={styles.subj}>{row.subject}</Text>
            <ScrollView contentContainerStyle={{paddingHorizontal: 20, paddingBottom: insets.bottom + 40}}>
                {!mails && !failed && <ActivityIndicator style={{marginTop: 40}}/>}
                {failed && <Text style={ui.empty}>{intl.formatMessage(messages.threadFailed)}</Text>}
                {mails?.map((m) => (
                    <View
                        key={m.id}
                        style={styles.mcard}
                    >
                        <View style={styles.mhead}>
                            <Text
                                style={styles.from}
                                numberOfLines={1}
                            >{nameOf(m.from)}</Text>
                            <Text style={styles.date}>{dateOf(intl, m.date)}</Text>
                        </View>
                        {Boolean(m.to) && (
                            <Text
                                style={ui.meta}
                                numberOfLines={1}
                            >{intl.formatMessage(messages.toLine, {to: m.to})}</Text>
                        )}
                        <Text
                            style={styles.body}
                            selectable={true}
                        >{m.body}</Text>
                    </View>
                ))}
                {reply && (
                    <BtnRow>
                        <Btn
                            label={intl.formatMessage(messages.done)}
                            onPress={onDone}
                            testID='email.thread.done'
                        />
                        <Btn
                            primary={true}
                            label={intl.formatMessage(messages.reply)}
                            onPress={() => setReplying(true)}
                            testID='email.reply'
                        />
                    </BtnRow>
                )}
            </ScrollView>
            <Composer
                visible={replying}
                reply={reply}
                onClose={() => setReplying(false)}
                onDone={show}
            />
            {toast}
        </View>
    );
}
