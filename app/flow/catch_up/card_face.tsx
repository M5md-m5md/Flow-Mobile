// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useEffect, useMemo} from 'react';
import {useIntl} from 'react-intl';
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';
import {ScrollView} from 'react-native-gesture-handler';

import {useServerUrl} from '@context/server';

import {usePalette, type Palette} from '../perch/palette';
import {Av} from '../perch/ui';

import {useCard} from './use_card';

import type {DeckItem} from './deck';
import type {SampleCard} from '../perch/sample';

export type FaceMsg = {key: string; name?: string; time?: string; text: string; isNew?: boolean; me?: boolean};
export type FaceProps = {who: string; sub?: string; subj?: string; msgs?: FaceMsg[]; need?: string; info?: string};

/** What the deck header and the reply confirm need from the front card. */
export type CardMeta = {src: string; who: string};

const getStyles = (p: Palette) => StyleSheet.create({
    body: {paddingHorizontal: 20, paddingTop: 6, paddingBottom: 12},
    who: {flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6},
    h2: {flex: 1, fontSize: 22, fontWeight: '700', letterSpacing: -0.4, color: p.text},
    sub2: {fontSize: 14, color: p.faint, marginTop: 6},
    subj: {fontSize: 16, color: p.dim, marginTop: 12},
    msg: {flexDirection: 'row', gap: 10, marginTop: 16},
    msgMe: {justifyContent: 'flex-end'},
    msgBody: {flex: 1},
    n: {fontSize: 13, fontWeight: '600', color: p.text},
    t: {fontWeight: '400', color: p.faint},
    x: {fontSize: 15.5, lineHeight: 22.5, color: p.dim, marginTop: 2},
    xNew: {color: p.text, fontWeight: '600'},
    me: {backgroundColor: p.card2, borderRadius: 14, paddingVertical: 9, paddingHorizontal: 13, color: p.text, maxWidth: '80%', fontSize: 15.5, lineHeight: 22.5},
    need: {flexDirection: 'row', gap: 9, backgroundColor: p.greenTint2, borderWidth: 1.5, borderColor: p.green, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, marginTop: 18},
    needDot: {width: 7, height: 7, borderRadius: 4, backgroundColor: p.green, marginTop: 7},
    needText: {flex: 1, fontSize: 15, lineHeight: 21, color: p.green, fontWeight: '600'},
    info: {backgroundColor: p.card, borderWidth: 1, borderColor: p.line, borderRadius: 14, paddingVertical: 13, paddingHorizontal: 15, marginTop: 14, fontSize: 15, lineHeight: 22, color: p.dim},
    center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
});

/** The design's card body: who, the thread with the new message in bold, then the need or info box. */
export function Face({who, sub, subj, msgs, need, info, onOpen}: FaceProps & {onOpen?: () => void}) {
    const p = usePalette();
    const styles = useMemo(() => getStyles(p), [p]);
    return (
        <ScrollView contentContainerStyle={styles.body}>
            <Pressable
                style={styles.who}
                onPress={onOpen}
                disabled={!onOpen}
                accessibilityRole={onOpen ? 'button' : undefined}
                testID='catch_up.card.open'
            >
                <Av
                    name={who}
                    size={36}
                />
                <Text
                    style={styles.h2}
                    numberOfLines={2}
                >{who}</Text>
            </Pressable>
            {Boolean(sub) && <Text style={styles.sub2}>{sub}</Text>}
            {Boolean(subj) && <Text style={styles.subj}>{subj}</Text>}
            {msgs?.map((m) => (m.me ? (
                <View
                    key={m.key}
                    style={[styles.msg, styles.msgMe]}
                >
                    <Text style={styles.me}>{m.text}</Text>
                </View>
            ) : (
                <Pressable
                    key={m.key}
                    style={styles.msg}
                    onPress={onOpen}
                    disabled={!onOpen}
                >
                    <Av
                        name={m.name || '?'}
                        size={28}
                    />
                    <View style={styles.msgBody}>
                        <Text style={styles.n}>
                            {m.name}
                            {Boolean(m.time) && <Text style={styles.t}>{`  ${m.time}`}</Text>}
                        </Text>
                        <Text style={[styles.x, m.isNew && styles.xNew]}>{m.text}</Text>
                    </View>
                </Pressable>
            )))}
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

/** A Needs you card from Mattermost: the channel, DM or thread with its latest messages. */
export function RealFace({item, onMeta, onOpen}: {item: DeckItem; onMeta: (m: CardMeta) => void; onOpen: (channelId: string, rootId: string) => void}) {
    const intl = useIntl();
    const p = usePalette();
    const serverUrl = useServerUrl();
    const data = useCard(serverUrl, item);

    let src = '';
    let sub: string | undefined;
    if (data?.tile === 'dm') {
        src = intl.formatMessage({id: 'flow.deck.src_dm', defaultMessage: 'DIRECT MESSAGE'});
    } else if (data?.tile === 'gm') {
        src = intl.formatMessage({id: 'flow.deck.src_gm', defaultMessage: 'GROUP MESSAGE'});
    } else if (data?.tile === 'thread') {
        src = intl.formatMessage({id: 'flow.deck.src_thread', defaultMessage: 'THREAD · #{channel}'}, {channel: data.channelName.toUpperCase()});
        sub = intl.formatMessage({id: 'flow.deck.sub_thread', defaultMessage: 'Reply in a thread in #{channel}'}, {channel: data.channelName});
    } else if (data) {
        src = `#${data.channelName.toUpperCase()}`;
        sub = intl.formatMessage({id: 'flow.deck.sub_channel', defaultMessage: 'Anyone in #{channel} can see your reply'}, {channel: data.channelName});
    }
    const who = data?.title ?? '';

    useEffect(() => {
        if (data) {
            onMeta({src, who});
        }
    }, [data, src, who, onMeta]);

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
        time: intl.formatTime(m.createAt, {hour: 'numeric', minute: '2-digit'}),
        text: m.message,
        isNew: m.isNew,
    }));
    const earlier = data.earlier > 0 ? intl.formatMessage({id: 'flow.catch_up.earlier', defaultMessage: '+{count} earlier'}, {count: data.earlier}) : '';
    return (
        <Face
            who={who}
            sub={[sub, earlier].filter(Boolean).join(' · ')}
            msgs={msgs}
            need={item.mentions > 0 ? intl.formatMessage({id: 'flow.deck.mentioned', defaultMessage: 'You were mentioned. Open it to reply in place, or reply here.'}) : undefined}
            onOpen={() => onOpen(data.channelId, data.rootId)}
        />
    );
}

/** A card from the design's sample data. */
export function SampleFace({card, onMeta}: {card: SampleCard; onMeta: (m: CardMeta) => void}) {
    useEffect(() => {
        onMeta({src: card.src, who: card.who});
    }, [card, onMeta]);
    return (
        <Face
            who={card.who}
            sub={card.sub}
            subj={card.subj}
            msgs={card.msgs?.map((m, i) => ({key: String(i), name: m.n, time: m.t, text: m.x, isNew: m.nw, me: m.me}))}
            need={card.need}
            info={card.info}
        />
    );
}
