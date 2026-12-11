// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {useDatabase, withDatabase, withObservables} from '@nozbe/watermelondb/react';
import React, {useEffect, useMemo, useState} from 'react';
import {defineMessages, useIntl} from 'react-intl';
import {DeviceEventEmitter, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {switchToChannelById} from '@actions/remote/channel';
import ProfilePicture from '@components/profile_picture';
import {Events, Navigation, Screens} from '@constants';
import {useServerUrl} from '@context/server';
import {observeCurrentUser} from '@queries/servers/user';
import {navigateToScreen} from '@screens/navigation';

import {useGoogleCalendar} from '../calendar/google_store';
import {Composer, EmailList, EmailThread, connectMessage, finishMail} from '../email/email_pane';
import {getSegStyles} from '../owed/owed_screen';
import {usePalette, type Palette} from '../perch/palette';
import {Av, useToast} from '../perch/ui';
import Sym from '../today/sym';

import {groupChats, type ChatRow} from './group';
import {observeChatRows} from './queries';

import type {ThreadRow} from '../email/gmail';
import type {WithDatabaseArgs} from '@typings/database/database';
import type UserModel from '@typings/database/models/servers/user';

const getStyles = (p: Palette) => StyleSheet.create({
    safe: {flex: 1, backgroundColor: p.canvas},
    calh: {flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 20, paddingRight: 16, paddingTop: 14, paddingBottom: 6},
    h1: {fontSize: 32, fontWeight: '700', letterSpacing: -1, color: p.text},
    todaybtn: {marginLeft: 'auto', height: 36, paddingHorizontal: 16, borderRadius: 18, backgroundColor: p.greenTint, alignItems: 'center', justifyContent: 'center'},
    todaybtnText: {color: p.green, fontWeight: '600', fontSize: 15},
    msec: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 8},
    msecText: {fontSize: 15, fontWeight: '700', color: p.text},
    mchev: {color: p.faint, fontSize: 16},
    crow: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingHorizontal: 20},
    cn: {flex: 1, fontSize: 16.5, color: p.dim},
    cnUn: {color: p.text, fontWeight: '700'},
    hash: {width: 26, alignItems: 'center', justifyContent: 'center'},
    hashText: {fontSize: 21, color: p.faint},
    gnum: {width: 26, height: 26, borderRadius: 7, backgroundColor: p.card2, alignItems: 'center', justifyContent: 'center'},
    gnumText: {fontSize: 12, fontWeight: '700', color: p.text},
    ucount: {minWidth: 22, height: 22, borderRadius: 11, backgroundColor: p.green, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center'},
    ucountText: {color: '#FFFFFF', fontSize: 12, fontWeight: '700'},
    pressed: {backgroundColor: p.card2},
});

/** The signed-in user's picture: the door to Account, Settings, Mentions and Saved. */
const MeAvatar = ({currentUser}: {currentUser?: UserModel}) => (
    <ProfilePicture
        author={currentUser}
        size={36}
        showStatus={false}
    />
);
const Me = withDatabase(withObservables([], ({database}: WithDatabaseArgs) => ({
    currentUser: observeCurrentUser(database),
}))(MeAvatar));

type SectionKey = 'pri' | 'ch' | 'dm';
type Seg = 'chats' | 'email';

const segMessages = defineMessages({
    chats: {id: 'flow.messages.seg_chats', defaultMessage: 'Chats'},
    email: {id: 'flow.messages.seg_email', defaultMessage: 'Email'},
});

/**
 * Messages: Chats (Priority, Channels and Direct messages from Mattermost, like Slack; a row opens
 * the channel) and Email (Gmail through the shared Google sign-in).
 */
export default function MessagesScreen() {
    const intl = useIntl();
    const p = usePalette();
    const styles = useMemo(() => getStyles(p), [p]);
    const insets = useSafeAreaInsets();
    const database = useDatabase();
    const serverUrl = useServerUrl();
    const [rows, setRows] = useState<ChatRow[]>([]);
    const [shut, setShut] = useState<Record<SectionKey, boolean>>({pri: false, ch: false, dm: false});
    const seg = useMemo(() => getSegStyles(p), [p]);
    const [tab, setTab] = useState<Seg>('chats');
    const [thread, setThread] = useState<ThreadRow | undefined>();
    const [composing, setComposing] = useState(false);
    const {toast, show} = useToast(insets.bottom + 92);
    const google = useGoogleCalendar().status;

    // The bar (and the +) hide while an email thread is the screen.
    useEffect(() => {
        DeviceEventEmitter.emit(Events.TAB_BAR_VISIBLE, !thread);
    }, [thread]);

    useEffect(() => {
        const sub = observeChatRows(database).subscribe(setRows);
        return () => sub.unsubscribe();
    }, [database]);

    const g = useMemo(() => groupChats(rows), [rows]);
    const newDm = () => navigateToScreen(Screens.CREATE_DIRECT_MESSAGE);
    const onNew = async () => {
        if (tab === 'chats') {
            newDm();
        } else if (google === 'on') {
            setComposing(true);
        } else {
            const m = await connectMessage(intl);
            if (m) {
                show(m);
            }
        }
    };

    if (thread) {
        return (
            <EmailThread
                row={thread}
                onBack={() => setThread(undefined)}
                onDone={() => {
                    setThread(undefined);

                    // Opening it marked it read, so an undo must not make it unread again.
                    finishMail(intl, [{...thread, unread: false}], show);
                }}
            />
        );
    }

    const icon = (r: ChatRow) => {
        if (r.kind === 'dm') {
            return (
                <Av
                    name={r.name}
                    size={26}
                />
            );
        }
        if (r.kind === 'group') {
            return <View style={styles.gnum}><Text style={styles.gnumText}>{r.people}</Text></View>;
        }
        return (
            <View style={styles.hash}>
                {r.priv ? (
                    <Sym
                        sf='lock'
                        icon='lock-outline'
                        size={17}
                        color={p.faint}
                    />
                ) : <Text style={styles.hashText}>{'#'}</Text>}
            </View>
        );
    };

    const row = (r: ChatRow, section: SectionKey) => (
        <Pressable
            key={`${section}:${r.id}`}
            style={({pressed}) => [styles.crow, pressed && styles.pressed]}
            onPress={() => switchToChannelById(serverUrl, r.id)}
            accessibilityRole='button'
            testID={`messages.row.${r.id}`}
        >
            {icon(r)}
            <Text
                style={[styles.cn, r.unread && styles.cnUn]}
                numberOfLines={1}
            >{r.name}</Text>
            {r.count > 0 && <View style={styles.ucount}><Text style={styles.ucountText}>{r.count > 99 ? '99+' : r.count}</Text></View>}
        </Pressable>
    );

    const section = (k: SectionKey, title: string, list: ChatRow[], extra?: React.ReactNode) => (
        <View key={k}>
            <Pressable
                style={styles.msec}
                onPress={() => setShut((s) => ({...s, [k]: !s[k]}))}
                accessibilityRole='button'
                accessibilityState={{expanded: !shut[k]}}
            >
                <Text style={styles.msecText}>{title}</Text>
                <Text style={[styles.mchev, shut[k] && {transform: [{rotate: '180deg'}]}]}>{'⌃'}</Text>
            </Pressable>
            {!shut[k] && list.map((r) => row(r, k))}
            {!shut[k] && extra}
        </View>
    );

    return (
        <View
            style={[styles.safe, {paddingTop: insets.top}]}
            testID='messages.screen'
        >
            <View style={styles.calh}>
                <Text
                    style={styles.h1}
                    accessibilityRole='header'
                >{intl.formatMessage({id: 'flow.messages.title', defaultMessage: 'Messages'})}</Text>
                <Pressable
                    style={styles.todaybtn}
                    onPress={onNew}
                    accessibilityRole='button'
                    testID='messages.new'
                >
                    <Text style={styles.todaybtnText}>{intl.formatMessage({id: 'flow.messages.new', defaultMessage: 'New'})}</Text>
                </Pressable>
                <Pressable
                    onPress={() => DeviceEventEmitter.emit(Navigation.NAVIGATE_TO_TAB, {screen: Screens.ACCOUNT})}
                    accessibilityRole='button'
                    accessibilityLabel={intl.formatMessage({id: 'flow.today.account', defaultMessage: 'Account'})}
                    hitSlop={4}
                    testID='messages.account'
                >
                    <Me/>
                </Pressable>
            </View>
            <View style={seg.seg}>
                {(['chats', 'email'] as Seg[]).map((k) => (
                    <Pressable
                        key={k}
                        style={[seg.b, tab === k && seg.on]}
                        onPress={() => setTab(k)}
                        accessibilityRole='tab'
                        accessibilityState={{selected: tab === k}}
                        testID={`messages.seg.${k}`}
                    >
                        <Text style={[seg.t, tab === k && seg.tOn]}>{intl.formatMessage(segMessages[k])}</Text>
                    </Pressable>
                ))}
            </View>
            {tab === 'email' && (
                <EmailList
                    onOpen={setThread}
                    onToast={show}
                    bottom={insets.bottom + 180}
                />
            )}
            {tab === 'chats' && <ScrollView contentContainerStyle={{paddingBottom: insets.bottom + 180}}>
                {g.priority.length > 0 && section('pri', intl.formatMessage({id: 'flow.messages.priority', defaultMessage: 'Priority'}), g.priority)}
                {section('ch', intl.formatMessage({id: 'flow.messages.channels', defaultMessage: 'Channels'}), g.channels)}
                {section('dm', intl.formatMessage({id: 'flow.messages.dms', defaultMessage: 'Direct messages'}), g.dms, (
                    <Pressable
                        style={({pressed}) => [styles.crow, pressed && styles.pressed]}
                        onPress={newDm}
                        accessibilityRole='button'
                    >
                        <View style={styles.hash}><Text style={styles.hashText}>{'+'}</Text></View>
                        <Text style={styles.cn}>{intl.formatMessage({id: 'flow.messages.start', defaultMessage: 'Start a new message'})}</Text>
                    </Pressable>
                ))}
            </ScrollView>}
            <Composer
                visible={composing}
                onClose={() => setComposing(false)}
                onDone={show}
            />
            {toast}
        </View>
    );
}
