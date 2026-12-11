// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {useDatabase} from '@nozbe/watermelondb/react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {useIntl} from 'react-intl';
import {DeviceEventEmitter, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import {Events, Navigation, Screens} from '@constants';
import {useTheme} from '@context/theme';
import {getCurrentTeamId} from '@queries/servers/system';
import {getIsCRTEnabled} from '@queries/servers/thread';

import DeckView from '../catch_up/deck_view';
import {fetchCatchUpItems} from '../catch_up/queries';

import CalendarRail from './calendar_rail';
import {iosColors} from './ios';
import {Avatar, Chevron, Me} from './needs_row';
import {splitNeeds} from './needs_rows';
import Sym from './sym';
import {useChips, useNeedsYou} from './use_today';

import type {DeckItem} from '../catch_up/deck';

type Colors = ReturnType<typeof iosColors>;

// Majlis prototype Home: title with inline date, calendar rail, a big Needs-you count, flat count rows.
const getStyles = (c: Colors) => StyleSheet.create({
    safe: {flex: 1, backgroundColor: c.bg},
    content: {paddingBottom: 24},
    toolbar: {height: 52, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 10, paddingHorizontal: 16},
    glass: {width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.cell},
    title: {paddingHorizontal: 16, marginBottom: 12, flexDirection: 'row', alignItems: 'baseline', gap: 8},
    h1: {fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.6, color: c.label},
    date: {flex: 1, fontSize: 14, color: c.label2},
    read: {fontSize: 14, color: c.accent},

    // Majlis "Needs you": one big count, the people as chips, the whole block opens the deck.
    hero: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 16, borderBottomWidth: 0.5, borderColor: c.separator},
    heroNum: {fontSize: 64, lineHeight: 68, fontWeight: '700', letterSpacing: -2, color: c.accent},
    heroLabel: {fontSize: 15, fontWeight: '600', color: c.accent},
    chips: {flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end'},
    chip: {flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 3, paddingRight: 10, height: 28, borderRadius: 14, backgroundColor: c.fill},
    chipText: {fontSize: 14, fontWeight: '500', color: c.label},
    calm: {flex: 1, textAlign: 'right', fontSize: 15, color: c.label2},
    row: {flexDirection: 'row', alignItems: 'center', gap: 20, paddingHorizontal: 16, minHeight: 52, borderBottomWidth: 0.5, borderColor: c.separator},
    rowNum: {width: 16, fontSize: 18, fontWeight: '700', color: c.label, fontVariant: ['tabular-nums']},
    rowText: {flex: 1, fontSize: 16, fontWeight: '500', color: c.label},
    pressed: {backgroundColor: c.fill},
});

export default function TodayScreen() {
    const theme = useTheme();
    const c = iosColors(theme);
    const styles = useMemo(() => getStyles(c), [theme]); // eslint-disable-line react-hooks/exhaustive-deps
    const intl = useIntl();
    const database = useDatabase();
    const needs = useNeedsYou();
    const {rows, rest} = splitNeeds(needs);
    const names = [...new Set(useChips([...rows, ...rest], 6).map((x) => x.name))]; // two threads in one channel give one name
    const [deck, setDeck] = useState<DeckItem[] | undefined>();
    const [readToday, setReadToday] = useState(0);

    // The bar hides inside an open deck: the card is the screen.
    useEffect(() => {
        DeviceEventEmitter.emit(Events.TAB_BAR_VISIBLE, !deck);
    }, [deck]);

    const openDeck = useCallback(async () => {
        const [teamId, crt] = await Promise.all([getCurrentTeamId(database), getIsCRTEnabled(database)]);
        setDeck(await fetchCatchUpItems(database, teamId, crt)); // a snapshot, not a live list
    }, [database]);

    const closeDeck = useCallback((read: number) => {
        setReadToday((n) => n + read);
        setDeck(undefined);
    }, []);

    if (deck) {
        return (
            <SafeAreaView
                style={{flex: 1, backgroundColor: theme.centerChannelBg}}
                edges={['top', 'bottom']}
            >
                <DeckView
                    items={deck}
                    onClose={closeDeck}
                />
            </SafeAreaView>
        );
    }

    // Search and Account left the tab bar; they open as sheets (app/flow/constants.ts). Mentions and
    // Saved open from the Account sheet.
    const goTab = (screen: string) => DeviceEventEmitter.emit(Navigation.NAVIGATE_TO_TAB, {screen});

    // shortcut: no classification yet, so these three rows are always 0 and go nowhere. Wire them to
    // a triage source when Flow has one.
    const other = [
        {key: 'heads', label: intl.formatMessage({id: 'flow.today.heads_up', defaultMessage: 'Heads up'})},
        {key: 'promo', label: intl.formatMessage({id: 'flow.today.marketing', defaultMessage: 'Marketing and alerts'})},
        {key: 'none', label: intl.formatMessage({id: 'flow.today.no_action', defaultMessage: 'No action'})},
    ];

    return (
        <SafeAreaView
            style={styles.safe}
            edges={['top']}
            testID='today.screen'
        >
            <ScrollView
                contentContainerStyle={styles.content}
                contentInsetAdjustmentBehavior='automatic' // bottom inset for the floating tab bar
            >
                <View style={styles.toolbar}>
                    <Pressable
                        style={styles.glass}
                        onPress={() => goTab(Screens.SEARCH)}
                        accessibilityRole='button'
                        accessibilityLabel={intl.formatMessage({id: 'flow.today.search', defaultMessage: 'Search'})}
                        testID='today.search'
                    >
                        <Sym
                            sf='magnifyingglass'
                            icon='magnify'
                            size={20}
                            weight='medium'
                            color={c.label}
                        />
                    </Pressable>
                    <Pressable
                        onPress={() => goTab(Screens.ACCOUNT)}
                        accessibilityRole='button'
                        accessibilityLabel={intl.formatMessage({id: 'flow.today.account', defaultMessage: 'Account'})}
                        hitSlop={4}
                        testID='today.account'
                    >
                        <Me/>
                    </Pressable>
                </View>

                <View style={styles.title}>
                    <Text
                        style={styles.h1}
                        accessibilityRole='header'
                    >{intl.formatMessage({id: 'flow.today.title', defaultMessage: 'Today'})}</Text>
                    <Text style={styles.date}>{intl.formatDate(Date.now(), {weekday: 'short', day: 'numeric', month: 'short'})}</Text>
                    {readToday > 0 && <Text style={styles.read}>{intl.formatMessage({id: 'flow.today.read', defaultMessage: 'Read {n}'}, {n: readToday})}</Text>}
                </View>

                <CalendarRail/>

                <Pressable
                    style={({pressed}) => [styles.hero, pressed && styles.pressed]}
                    onPress={openDeck} // with nothing waiting it opens the deck on "You are all caught up."
                    accessibilityRole='button'
                    testID='today.needs_you'
                >
                    <View>
                        <Text style={styles.heroNum}>{needs.length}</Text>
                        <Text style={styles.heroLabel}>{intl.formatMessage({id: 'flow.today.needs_you', defaultMessage: 'Needs you'})}</Text>
                    </View>
                    {names.length ? (
                        <View style={styles.chips}>
                            {names.slice(0, 2).map((n) => (
                                <View
                                    key={n}
                                    style={styles.chip}
                                >
                                    <Avatar
                                        name={n}
                                        size={22}
                                    />
                                    <Text
                                        style={styles.chipText}
                                        numberOfLines={1}
                                    >{n.split(' ')[0]}</Text>
                                </View>
                            ))}
                            {names.length > 2 && (
                                <View style={[styles.chip, {paddingLeft: 10}]}>
                                    <Text style={styles.chipText}>{`+${names.length - 2}`}</Text>
                                </View>
                            )}
                        </View>
                    ) : (
                        <Text style={styles.calm}>{intl.formatMessage({id: 'flow.catch_up.caught_up', defaultMessage: 'You\'re all caught up.'})}</Text>
                    )}
                    <Chevron color={c.label3}/>
                </Pressable>

                {other.map((r) => (
                    <View
                        key={r.key}
                        style={styles.row}
                        testID={`today.${r.key}`}
                    >
                        <Text style={styles.rowNum}>{0}</Text>
                        <Text style={styles.rowText}>{r.label}</Text>
                        <Chevron color={c.label3}/>
                    </View>
                ))}
            </ScrollView>
        </SafeAreaView>
    );
}
