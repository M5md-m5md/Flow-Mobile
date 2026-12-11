// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {useDatabase} from '@nozbe/watermelondb/react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {defineMessages, useIntl} from 'react-intl';
import {DeviceEventEmitter, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {Events} from '@constants';
import {useServerUrl} from '@context/server';
import {getCurrentTeamId} from '@queries/servers/system';
import {getIsCRTEnabled} from '@queries/servers/thread';

import {dayOffset} from '../calendar/events';
import {useCalendar} from '../calendar/use_calendar';
import {commitReads, hasQueuedReads, retryQueuedReads, sendReply} from '../catch_up/actions';
import {RealFace, SampleFace} from '../catch_up/card_face';
import DeckView, {openConversation} from '../catch_up/deck_view';
import {fetchCatchUpItems} from '../catch_up/queries';
import {fromSummary} from '../perch/names';
import {usePalette, type Palette} from '../perch/palette';
import {HEADS, MARKETING, NO_ACTION, QUIET, RUNNING, type SampleCard} from '../perch/sample';
import {Av, Btn, BtnRow, Chev, Kv, Pop, useUi} from '../perch/ui';

import CalendarRail from './calendar_rail';
import Invites from './invites';
import Running from './running';
import Sym from './sym';
import {useChips, useNeedsYou} from './use_today';

import type {DeckItem} from '../catch_up/deck';

type Bucket = 'heads' | 'mkt' | 'none';
type View_ = {kind: 'home'} | {kind: 'needs'; items: DeckItem[]} | {kind: 'sample'; bucket: Bucket} | {kind: 'running'} | {kind: 'invites'};

const getStyles = (p: Palette) => StyleSheet.create({
    safe: {flex: 1, backgroundColor: p.canvas},
    thead: {flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 4},
    h1: {fontSize: 32, fontWeight: '700', letterSpacing: -1, color: p.text},
    date: {fontSize: 15, color: p.faint, marginTop: 6},
    slot: {marginLeft: 'auto', minHeight: 44, minWidth: 96, alignItems: 'flex-end', justifyContent: 'center'},
    chipInv: {flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: p.greenTint, paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999},
    chipDot: {width: 7, height: 7, borderRadius: 4, backgroundColor: p.green},
    chipText: {color: p.green, fontWeight: '600', fontSize: 15},
    quiet: {fontSize: 15, fontWeight: '600', color: p.green},
    runbtn: {width: 44, height: 44, borderRadius: 22, backgroundColor: p.card2, alignItems: 'center', justifyContent: 'center', marginLeft: 8},
    badge: {position: 'absolute', top: -2, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: p.red, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center'},
    badgeText: {color: '#FFFFFF', fontSize: 11, fontWeight: '700'},
    hero: {flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: p.line},
    num: {fontSize: 76, lineHeight: 68, fontWeight: '700', color: p.green, letterSpacing: -3},
    lab: {fontSize: 17, fontWeight: '600', color: p.green, marginTop: 6},
    chips: {flex: 1, flexDirection: 'row', gap: 5, alignItems: 'center', overflow: 'hidden'},
    pchip: {flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: p.card2, borderRadius: 999, paddingVertical: 4, paddingLeft: 4, paddingRight: 9, flexShrink: 1},
    pchipText: {fontSize: 13.5, fontWeight: '500', color: p.text, flexShrink: 1},
    more: {paddingHorizontal: 9, paddingVertical: 4, backgroundColor: p.card2, borderRadius: 999},
    row: {flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 19, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: p.line},
    n: {fontSize: 24, fontWeight: '700', width: 34, color: p.text},
    t: {flex: 1, fontSize: 18, fontWeight: '600', color: p.text},
    q: {color: p.dim, fontWeight: '500'},
    col: {flex: 1, minWidth: 0},
    from: {flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6},
    stack: {flexDirection: 'row'},
    stacked: {borderWidth: 1.5, borderColor: p.canvas},
    fromText: {flexShrink: 1, fontSize: 14, color: p.dim},
    allclear: {paddingVertical: 56, paddingHorizontal: 30, alignItems: 'center'},
    ck: {width: 52, height: 52, borderRadius: 26, backgroundColor: p.greenTint, alignItems: 'center', justifyContent: 'center', marginBottom: 16},
    ckText: {color: p.green, fontSize: 24},
    acH: {fontSize: 24, fontWeight: '700', letterSpacing: -0.5, color: p.text},
    acP: {fontSize: 15, color: p.dim, marginTop: 6},
    acS: {fontSize: 13, color: p.faint, marginTop: 8},
});

const messages = defineMessages({
    arrived: {id: 'flow.today.arrived', defaultMessage: '{n} arrived · none interrupted you'},
    fromAnd: {id: 'flow.today.from_and', defaultMessage: '{names} and {last}'},
    fromOthers: {id: 'flow.today.from_others', defaultMessage: '{names} and {count, plural, one {# other} other {# others}}'},
    fromLabel: {id: 'flow.today.from_label', defaultMessage: 'From {names}'},
});

const SAMPLE: Record<Bucket, {cards: SampleCard[]; scope: string; name: string}> = {
    heads: {cards: HEADS, scope: 'HEADS UP', name: 'Heads up'},
    mkt: {cards: MARKETING, scope: 'MARKETING', name: 'Marketing and alerts'},
    none: {cards: NO_ACTION, scope: 'NO ACTION', name: 'No action'},
};

// The latest message's author, else the card's sender; HEADS is listed most recent first.
const sender = (c: SampleCard) => c.msgs?.[c.msgs.length - 1]?.n || c.who;

const first = (name: string) => name.replace(/^[#@]/, '').split(/[\s,]+/)[0] || name;

export default function TodayScreen() {
    const intl = useIntl();
    const p = usePalette();
    const {ui} = useUi();
    const styles = useMemo(() => getStyles(p), [p]);
    const insets = useSafeAreaInsets();
    const database = useDatabase();
    const serverUrl = useServerUrl();
    const needs = useNeedsYou();
    const chips = useChips(needs, 3);
    const {events, connected} = useCalendar();
    const [view, setView] = useState<View_>({kind: 'home'});
    const [cleared, setCleared] = useState<Bucket[]>([]); // sample buckets emptied this session
    const [quietOpen, setQuietOpen] = useState(false);

    // The bar (and the +) hide while a deck, Running or Invites is the screen.
    useEffect(() => {
        DeviceEventEmitter.emit(Events.TAB_BAR_VISIBLE, view.kind === 'home');
    }, [view.kind]);

    const openNeeds = useCallback(async (startKey?: string) => {
        const [teamId, crt] = await Promise.all([getCurrentTeamId(database), getIsCRTEnabled(database)]);
        const items = await fetchCatchUpItems(database, teamId, crt); // a snapshot, not a live list
        const k = startKey ? items.findIndex((i) => i.key === startKey) : -1;
        setView({kind: 'needs', items: k > 0 ? [...items.slice(k), ...items.slice(0, k)] : items});
    }, [database]);

    const home = useCallback(() => setView({kind: 'home'}), []);
    const commit = useCallback(async (items: DeckItem[]) => {
        await commitReads(serverUrl, items);
        return hasQueuedReads();
    }, [serverUrl]);
    const send = useCallback((item: DeckItem, text: string) => sendReply(serverUrl, item, text), [serverUrl]);
    const onOpen = useCallback((channelId: string, rootId: string) => openConversation(serverUrl, channelId, rootId), [serverUrl]);

    const invites = events.filter((e) => e.invite && dayOffset(e.end) >= 0);

    if (view.kind === 'needs') {
        return (
            <DeckView
                items={view.items}
                scope={intl.formatMessage({id: 'flow.deck.scope_needs', defaultMessage: 'NEEDS YOU'})}
                name={intl.formatMessage({id: 'flow.today.needs_you', defaultMessage: 'Needs you'})}
                renderFace={(item, onMeta) => (
                    <RealFace
                        item={item}
                        onMeta={onMeta}
                        onOpen={onOpen}
                    />
                )}
                commit={commit}
                retry={retryQueuedReads}
                send={send}
                onClose={home}
            />
        );
    }
    if (view.kind === 'sample') {
        const b = SAMPLE[view.bucket];
        return (
            <DeckView
                items={b.cards}
                scope={b.scope}
                name={b.name}
                renderFace={(card, onMeta) => (
                    <SampleFace
                        card={card}
                        onMeta={onMeta}
                    />
                )}
                onClearAll={view.bucket === 'mkt' ? () => {
                    setCleared((c) => [...c, 'mkt']);
                    home();
                } : undefined}
                onClose={home}
            />
        );
    }
    if (view.kind === 'running') {
        return <Running onBack={home}/>;
    }
    if (view.kind === 'invites') {
        return (
            <Invites
                invites={invites}
                onBack={home}
            />
        );
    }

    const count = (b: Bucket) => (cleared.includes(b) ? 0 : SAMPLE[b].cards.length);
    const waiting = RUNNING.filter((r) => r.state === 'wait').length;
    const total = needs.length + count('heads') + count('mkt') + count('none');
    const heads = fromSummary(SAMPLE.heads.cards.map(sender));
    let headsFrom = heads.shown.length === 1 ? heads.shown[0] : intl.formatMessage(messages.fromAnd, {names: heads.shown.slice(0, -1).join(', '), last: heads.shown[heads.shown.length - 1]});
    if (heads.others) {
        headsFrom = intl.formatMessage(messages.fromOthers, {names: heads.shown.join(', '), count: heads.others});
    }
    const d = new Date();
    const date = `${intl.formatDate(d, {weekday: 'short'})} ${d.getDate()} ${intl.formatDate(d, {month: 'short'})}`;

    return (
        <View
            style={[styles.safe, {paddingTop: insets.top}]}
            testID='today.screen'
        >
            <ScrollView contentContainerStyle={{paddingBottom: insets.bottom + 180}}>
                <View style={styles.thead}>
                    <Text
                        style={styles.h1}
                        accessibilityRole='header'
                    >{intl.formatMessage({id: 'flow.today.title', defaultMessage: 'Today'})}</Text>
                    <Text style={styles.date}>{date}</Text>
                    <View style={styles.slot}>
                        {invites.length ? (
                            <Pressable
                                style={styles.chipInv}
                                onPress={() => setView({kind: 'invites'})}
                                accessibilityRole='button'
                                testID='today.invites'
                            >
                                <View style={styles.chipDot}/>
                                <Text style={styles.chipText}>{intl.formatMessage({id: 'flow.today.invites', defaultMessage: '{n, plural, one {# invite} other {# invites}}'}, {n: invites.length})}</Text>
                            </Pressable>
                        ) : (
                            <Pressable
                                onPress={() => setQuietOpen(true)}
                                accessibilityRole='button'
                            >
                                <Text style={styles.quiet}>{intl.formatMessage({id: 'flow.today.quiet', defaultMessage: '{n} quiet'}, {n: QUIET.total})}</Text>
                            </Pressable>
                        )}
                    </View>
                    <Pressable
                        style={styles.runbtn}
                        onPress={() => setView({kind: 'running'})}
                        accessibilityRole='button'
                        accessibilityLabel={intl.formatMessage({id: 'flow.running.title', defaultMessage: 'Running'})}
                        testID='today.running'
                    >
                        <Sym
                            sf='clock'
                            icon='clock-outline'
                            size={22}
                            color={p.dim}
                        />
                        {waiting > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{waiting}</Text></View>}
                    </Pressable>
                </View>

                {connected && <CalendarRail events={events}/>}

                {total === 0 ? (
                    <View style={styles.allclear}>
                        <View style={styles.ck}><Text style={styles.ckText}>{'✓'}</Text></View>
                        <Text style={styles.acH}>{intl.formatMessage({id: 'flow.today.nothing', defaultMessage: 'Nothing needs you'})}</Text>
                        <Text style={styles.acP}>{intl.formatMessage({id: 'flow.today.handled', defaultMessage: 'Everything that arrived today is handled.'})}</Text>
                        <Text style={styles.acS}>{intl.formatMessage(messages.arrived, {n: QUIET.total})}</Text>
                    </View>
                ) : (
                    <>
                        {needs.length > 0 && (
                            <Pressable
                                style={styles.hero}
                                onPress={() => openNeeds()}
                                accessibilityRole='button'
                                testID='today.needs_you'
                            >
                                <View>
                                    <Text style={styles.num}>{needs.length}</Text>
                                    <Text style={styles.lab}>{intl.formatMessage({id: 'flow.today.needs_you', defaultMessage: 'Needs you'})}</Text>
                                </View>
                                <View style={styles.chips}>
                                    {chips.slice(0, 2).map((c) => (
                                        <Pressable
                                            key={c.key}
                                            style={styles.pchip}
                                            onPress={() => openNeeds(c.key)}
                                            accessibilityRole='button'
                                        >
                                            <Av
                                                name={c.name}
                                                size={22}
                                                style={{backgroundColor: p.card}}
                                            />
                                            <Text
                                                style={styles.pchipText}
                                                numberOfLines={1}
                                            >{first(c.name)}</Text>
                                        </Pressable>
                                    ))}
                                    {needs.length > 2 && <View style={styles.more}><Text style={styles.pchipText}>{`+${needs.length - 2}`}</Text></View>}
                                </View>
                                <Chev/>
                            </Pressable>
                        )}
                        {(['heads', 'mkt', 'none'] as Bucket[]).map((b) => (count(b) > 0 ? (
                            <Pressable
                                key={b}
                                style={styles.row}
                                onPress={() => setView({kind: 'sample', bucket: b})}
                                accessibilityRole='button'
                                testID={`today.${b}`}
                            >
                                <Text style={[styles.n, b !== 'heads' && styles.q]}>{count(b)}</Text>
                                <View style={styles.col}>
                                    <Text style={[styles.t, b !== 'heads' && styles.q]}>{SAMPLE[b].name}</Text>
                                    {b === 'heads' && heads.all.length > 0 && (
                                        <View
                                            style={styles.from}
                                            accessible={true}
                                            accessibilityLabel={intl.formatMessage(messages.fromLabel, {names: headsFrom})}
                                            testID='today.heads.from'
                                        >
                                            <View style={styles.stack}>
                                                {heads.all.slice(0, 3).map((n, i) => (
                                                    <Av
                                                        key={n}
                                                        name={n}
                                                        size={22}
                                                        style={[styles.stacked, {marginLeft: i ? -7 : 0}]}
                                                    />
                                                ))}
                                            </View>
                                            <Text
                                                style={styles.fromText}
                                                numberOfLines={1}
                                            >{headsFrom}</Text>
                                        </View>
                                    )}
                                </View>
                                <Chev/>
                            </Pressable>
                        ) : null))}
                    </>
                )}
            </ScrollView>

            <Pop
                visible={quietOpen}
                onClose={() => setQuietOpen(false)}
            >
                <Text style={ui.k}>{'KEPT QUIET TODAY'}</Text>
                <Text style={ui.h3}>{`${QUIET.total} things did not interrupt you`}</Text>
                <View style={{marginTop: 12}}>
                    {QUIET.lines.map((l) => (
                        <Kv
                            key={l.t}
                            k={String(l.n)}
                            v={l.t}
                        />
                    ))}
                </View>
                <BtnRow>
                    <Btn
                        primary={true}
                        label={intl.formatMessage({id: 'flow.close', defaultMessage: 'Close'})}
                        onPress={() => setQuietOpen(false)}
                    />
                </BtnRow>
            </Pop>
        </View>
    );
}
