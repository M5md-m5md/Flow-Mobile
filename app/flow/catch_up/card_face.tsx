// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useEffect, useMemo, useRef} from 'react';
import {defineMessages, useIntl, type IntlShape} from 'react-intl';
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';
import {ScrollView} from 'react-native-gesture-handler';

import ProfilePicture from '@components/profile_picture';
import {useServerUrl} from '@context/server';

import {usePalette, type Palette} from '../perch/palette';
import {Av} from '../perch/ui';

import {useCard} from './use_card';

import type {DeckItem} from './deck';
import type {SampleCard} from '../perch/sample';
import type UserModel from '@typings/database/models/servers/user';

export type FaceMsg = {key: string; name?: string; author?: UserModel; at?: number; time?: string; text: string; isNew?: boolean; me?: boolean};
export type FaceProps = {sub?: string; subj?: string; msgs?: FaceMsg[]; need?: string; info?: string};

/** What the card's header and composer need from the front card. */
export type CardMeta = {who: string; user?: UserModel; open?: () => void};

const messages = defineMessages({
    today: {id: 'flow.deck.day_today', defaultMessage: 'Today'},
    yesterday: {id: 'flow.deck.day_yesterday', defaultMessage: 'Yesterday'},
    newMarker: {id: 'flow.deck.new_marker', defaultMessage: 'NEW'},
    earlier: {id: 'flow.catch_up.earlier', defaultMessage: '+{count} earlier'},
    subThread: {id: 'flow.deck.sub_thread', defaultMessage: 'Reply in a thread in #{channel}'},
    subChannel: {id: 'flow.deck.sub_channel', defaultMessage: 'Anyone in #{channel} can see your reply'},
});

const getStyles = (p: Palette) => StyleSheet.create({
    body: {paddingHorizontal: 16, paddingTop: 4, paddingBottom: 12},
    sub2: {fontSize: 13.5, color: p.faint, marginTop: 10},
    subj: {fontSize: 16, color: p.dim, marginTop: 12},
    day: {flexDirection: 'row', alignItems: 'center', marginTop: 18, paddingBottom: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: p.line2},
    dayText: {flex: 1, fontSize: 15, fontWeight: '700', color: p.text},
    newLine: {borderBottomColor: p.red},
    newText: {fontSize: 12.5, fontWeight: '700', letterSpacing: 0.5, color: p.red},
    msg: {flexDirection: 'row', gap: 10, marginTop: 14},
    msgMe: {justifyContent: 'flex-end'},
    msgBody: {flex: 1},
    n: {fontSize: 15, fontWeight: '700', color: p.text},
    t: {fontSize: 12.5, fontWeight: '400', color: p.faint},
    x: {fontSize: 15.5, lineHeight: 22, color: p.text, marginTop: 2},
    me: {backgroundColor: p.card2, borderRadius: 14, paddingVertical: 9, paddingHorizontal: 13, color: p.text, maxWidth: '80%', fontSize: 15.5, lineHeight: 22.5},
    need: {flexDirection: 'row', gap: 9, backgroundColor: p.greenTint2, borderWidth: 1.5, borderColor: p.green, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, marginTop: 18},
    needDot: {width: 7, height: 7, borderRadius: 4, backgroundColor: p.green, marginTop: 7},
    needText: {flex: 1, fontSize: 15, lineHeight: 21, color: p.green, fontWeight: '600'},
    info: {backgroundColor: p.canvas, borderWidth: 1, borderColor: p.line, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 15, marginTop: 14, fontSize: 15, lineHeight: 22, color: p.dim},
    center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
});

/** A person's picture when Mattermost has one, else the design's initials disc. */
export function Pic({user, name, size}: {user?: UserModel; name: string; size: number}) {
    if (user) {
        return (
            <ProfilePicture
                author={user}
                size={size}
                showStatus={false}
            />
        );
    }
    return (
        <Av
            name={name || '?'}
            size={size}
        />
    );
}

const startOfDay = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);

function dayLabel(intl: IntlShape, ms: number) {
    const days = Math.round((startOfDay(Date.now()) - startOfDay(ms)) / 86400000);
    if (days === 0) {
        return intl.formatMessage(messages.today);
    }
    if (days === 1) {
        return intl.formatMessage(messages.yesterday);
    }
    return intl.formatDate(ms, {month: 'short', day: 'numeric'});
}

/**
 * The card's conversation, in the normal message style: date lines, a NEW line where unread starts,
 * opened scrolled to the first unread (or the end). Tapping a message opens the full conversation.
 */
export function Face({sub, subj, msgs, need, info, onOpen}: FaceProps & {onOpen?: () => void}) {
    const intl = useIntl();
    const p = usePalette();
    const styles = useMemo(() => getStyles(p), [p]);
    const scroll = useRef<ScrollView>(null);
    const newY = useRef<number | undefined>(undefined);
    const placed = useRef(false);
    const firstNew = msgs?.findIndex((m) => m.isNew && !m.me) ?? -1;

    const place = () => {
        if (placed.current) {
            return;
        }
        placed.current = true;

        // a frame later, so the NEW line's onLayout has reported its y
        requestAnimationFrame(() => {
            if (newY.current === undefined) {
                scroll.current?.scrollToEnd({animated: false});
            } else {
                scroll.current?.scrollTo({y: Math.max(0, newY.current - 60), animated: false});
            }
        });
    };

    return (
        <ScrollView
            ref={scroll}
            contentContainerStyle={styles.body}
            onContentSizeChange={place}
        >
            {Boolean(sub) && <Text style={styles.sub2}>{sub}</Text>}
            {Boolean(subj) && <Text style={styles.subj}>{subj}</Text>}
            {msgs?.map((m, i) => {
                const prev = msgs[i - 1];
                const newDay = m.at !== undefined && (!prev?.at || startOfDay(prev.at) !== startOfDay(m.at));
                const isFirstNew = i === firstNew;
                return (
                    <React.Fragment key={m.key}>
                        {(newDay || isFirstNew) && (
                            <View
                                style={[styles.day, isFirstNew && styles.newLine]}
                                onLayout={isFirstNew ? (e) => {
                                    newY.current = e.nativeEvent.layout.y;
                                } : undefined}
                            >
                                <Text style={styles.dayText}>{newDay ? dayLabel(intl, m.at!) : ''}</Text>
                                {isFirstNew && <Text style={styles.newText}>{intl.formatMessage(messages.newMarker)}</Text>}
                            </View>
                        )}
                        {m.me ? (
                            <View style={[styles.msg, styles.msgMe]}>
                                <Text style={styles.me}>{m.text}</Text>
                            </View>
                        ) : (
                            <Pressable
                                style={styles.msg}
                                onPress={onOpen}
                                disabled={!onOpen}
                            >
                                <Pic
                                    user={m.author}
                                    name={m.name || '?'}
                                    size={36}
                                />
                                <View style={styles.msgBody}>
                                    <Text style={styles.n}>
                                        {m.name}
                                        {Boolean(m.time) && <Text style={styles.t}>{`  ${m.time}`}</Text>}
                                    </Text>
                                    <Text style={styles.x}>{m.text}</Text>
                                </View>
                            </Pressable>
                        )}
                    </React.Fragment>
                );
            })}
            {Boolean(need) && (
                <View style={styles.need}>
                    <View style={styles.needDot}/>
                    <Text style={styles.needText}>{need}</Text>
                </View>
            )}
            {Boolean(info) && <Text style={styles.info}>{info}</Text>}
        </ScrollView>
    );
}

/** A Catch up card from Mattermost: the DM, group, channel or thread, around its first unread. */
export function RealFace({item, onMeta, onOpen}: {item: DeckItem; onMeta: (m: CardMeta) => void; onOpen: (channelId: string, rootId: string) => void}) {
    const intl = useIntl();
    const p = usePalette();
    const serverUrl = useServerUrl();
    const data = useCard(serverUrl, item);

    let sub: string | undefined;
    let who = data?.title ?? '';
    if (data?.tile === 'thread') {
        sub = intl.formatMessage(messages.subThread, {channel: data.channelName});
    } else if (data?.tile === 'channel') {
        who = `#${data.channelName}`;
        sub = intl.formatMessage(messages.subChannel, {channel: data.channelName});
    }

    useEffect(() => {
        if (data) {
            onMeta({who, user: data.dmUser, open: () => onOpen(data.channelId, data.rootId)});
        }
    }, [data, who, onMeta, onOpen]);

    if (data === undefined) {
        return (
            <View style={getStyles(p).center}>
                <ActivityIndicator color={p.faint}/>
            </View>
        );
    }
    if (!data) {
        return null;
    }
    const msgs: FaceMsg[] = data.messages.map((m) => ({
        key: m.id,
        name: m.authorName,
        author: m.author,
        at: m.createAt,
        time: intl.formatTime(m.createAt, {hour: 'numeric', minute: '2-digit'}),
        text: m.message,
        isNew: m.isNew,
    }));
    const earlier = data.earlier > 0 ? intl.formatMessage(messages.earlier, {count: data.earlier}) : '';
    return (
        <Face
            sub={[sub, earlier].filter(Boolean).join(' · ')}
            msgs={msgs}
            onOpen={() => onOpen(data.channelId, data.rootId)}
        />
    );
}

/** A card from the design's sample data. */
export function SampleFace({card, onMeta}: {card: SampleCard; onMeta: (m: CardMeta) => void}) {
    useEffect(() => {
        onMeta({who: card.who});
    }, [card, onMeta]);
    return (
        <Face
            sub={[card.src, card.sub].filter(Boolean).join(' · ')}
            subj={card.subj}
            msgs={card.msgs?.map((m, i) => ({key: String(i), name: m.n, time: m.t, text: m.x, isNew: m.nw, me: m.me}))}
            need={card.need}
            info={card.info}
        />
    );
}
