// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {useDatabase} from '@nozbe/watermelondb/react';
import React, {Fragment, useCallback, useEffect, useMemo, useState} from 'react';
import {useIntl} from 'react-intl';
import {DeviceEventEmitter, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import CompassIcon, {type CompassIconName} from '@components/compass_icon';
import {Events, Navigation, Screens} from '@constants';
import {useTheme} from '@context/theme';
import {getCurrentTeamId} from '@queries/servers/system';
import {getIsCRTEnabled} from '@queries/servers/thread';

import DeckView from '../catch_up/deck_view';
import {fetchCatchUpItems} from '../catch_up/queries';

import CalendarRail from './calendar_rail';
import {groupStyles, iosColors} from './ios';
import {Me, NeedsRow, SummaryRow} from './needs_row';
import {splitNeeds} from './needs_rows';
import {useChips, useNeedsYou} from './use_today';

import type {DeckItem} from '../catch_up/deck';

type Colors = ReturnType<typeof iosColors>;

// Option A "Slack Activity, iOS native": an inset grouped list on the system font.
const getStyles = (c: Colors) => StyleSheet.create({
    safe: {flex: 1, backgroundColor: c.bg},
    content: {paddingBottom: 24},
    toolbar: {height: 52, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 10, paddingHorizontal: 16},
    glass: {width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.cell},
    title: {paddingHorizontal: 20, marginBottom: 16},
    h1: {fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: 0.4, color: c.label},
    sub: {flexDirection: 'row', justifyContent: 'space-between', marginTop: 1},
    date: {fontSize: 15, color: c.label2},
    read: {fontSize: 15, color: c.accent},
    rowInset: {marginLeft: 64},
    iconInset: {marginLeft: 58},
    empty: {flex: 1, fontSize: 17, color: c.label2},
    cta: {marginHorizontal: 16, marginTop: 16, height: 50, borderRadius: 25, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accent},
    ctaOff: {opacity: 0.4},
    ctaText: {fontSize: 17, fontWeight: '600', color: c.onAccent},
    links: {flexDirection: 'row', justifyContent: 'center', gap: 24, marginTop: 18},
    link: {fontSize: 15, color: c.accent},
});

export default function TodayScreen() {
    const theme = useTheme();
    const c = iosColors(theme);
    const styles = useMemo(() => getStyles(c), [theme]); // eslint-disable-line react-hooks/exhaustive-deps
    const g = groupStyles(c);
    const intl = useIntl();
    const database = useDatabase();
    const needs = useNeedsYou();
    const {rows, rest} = splitNeeds(needs);
    const restNames = useChips(rest, 6).map((x) => x.name);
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

    // Search, Account, Mentions and Saved left the tab bar; they open as sheets (app/flow/constants.ts).
    const goTab = (screen: string) => DeviceEventEmitter.emit(Navigation.NAVIGATE_TO_TAB, {screen});

    // shortcut: no classification yet, so these three rows are always 0 and go nowhere. Wire them to
    // a triage source when Flow has one.
    const other: Array<{key: string; icon: CompassIconName; color: string; label: string}> = [
        {key: 'heads', icon: 'bell-outline', color: c.orange, label: intl.formatMessage({id: 'flow.today.heads_up', defaultMessage: 'Heads up'})},
        {key: 'promo', icon: 'bullhorn-outline', color: c.purple, label: intl.formatMessage({id: 'flow.today.marketing', defaultMessage: 'Marketing and alerts'})},
        {key: 'none', icon: 'archive-outline', color: c.gray, label: intl.formatMessage({id: 'flow.today.no_action', defaultMessage: 'No action'})},
    ];

    return (
        <SafeAreaView
            style={styles.safe}
            edges={['top']}
            testID='today.screen'
        >
            <ScrollView contentContainerStyle={styles.content}>
                <View style={styles.toolbar}>
                    <Pressable
                        style={styles.glass}
                        onPress={() => goTab(Screens.SEARCH)}
                        accessibilityRole='button'
                        accessibilityLabel={intl.formatMessage({id: 'flow.today.search', defaultMessage: 'Search'})}
                        testID='today.search'
                    >
                        <CompassIcon
                            name='magnify'
                            size={22}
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
                    <View style={styles.sub}>
                        <Text style={styles.date}>{intl.formatDate(Date.now(), {weekday: 'long', month: 'long', day: 'numeric'})}</Text>
                        <Text style={styles.read}>{intl.formatMessage({id: 'flow.today.read', defaultMessage: 'Read {n}'}, {n: readToday})}</Text>
                    </View>
                </View>

                <CalendarRail/>

                <View style={g.groupHead}>
                    <Text style={g.groupHeadText}>{intl.formatMessage({id: 'flow.today.needs_you', defaultMessage: 'Needs you'})}</Text>
                    <Text style={g.groupHeadText}>{needs.length}</Text>
                </View>
                <View
                    style={g.group}
                    testID='today.needs_you'
                >
                    {rows.map((item, i) => (
                        <Fragment key={item.key}>
                            {i > 0 && <View style={[g.separator, styles.rowInset]}/>}
                            <NeedsRow item={item}/>
                        </Fragment>
                    ))}
                    {rest.length > 0 && (
                        <>
                            <View style={[g.separator, styles.rowInset]}/>
                            <SummaryRow
                                names={restNames}
                                onPress={openDeck}
                            />
                        </>
                    )}
                    {!needs.length && (
                        <View style={g.cell}>
                            <Text style={styles.empty}>{intl.formatMessage({id: 'flow.catch_up.caught_up', defaultMessage: 'You\'re all caught up.'})}</Text>
                        </View>
                    )}
                </View>

                <View style={g.groupHead}>
                    <Text style={g.groupHeadText}>{intl.formatMessage({id: 'flow.today.other', defaultMessage: 'Other'})}</Text>
                </View>
                <View style={g.group}>
                    {other.map((r, i) => (
                        <Fragment key={r.key}>
                            {i > 0 && <View style={[g.separator, styles.iconInset]}/>}
                            <View
                                style={g.cell}
                                testID={`today.${r.key}`}
                            >
                                <View style={[g.iconTile, {backgroundColor: r.color}]}>
                                    <CompassIcon
                                        name={r.icon}
                                        size={18}
                                        color='#FFFFFF'
                                    />
                                </View>
                                <Text style={g.cellText}>{r.label}</Text>
                                <Text style={g.cellValue}>{0}</Text>
                                <CompassIcon
                                    name='chevron-right'
                                    size={20}
                                    color={c.label3}
                                />
                            </View>
                        </Fragment>
                    ))}
                </View>

                <Pressable
                    style={[styles.cta, !needs.length && styles.ctaOff]}
                    onPress={openDeck}
                    disabled={!needs.length}
                    accessibilityRole='button'
                    testID='today.catch_up'
                >
                    <CompassIcon
                        name='layers-outline'
                        size={20}
                        color={c.onAccent}
                    />
                    <Text style={styles.ctaText}>{intl.formatMessage({id: 'flow.today.catch_up', defaultMessage: 'Catch up'})}</Text>
                </Pressable>

                {/* Mentions and Saved left the tab bar; this is their door now. */}
                <View style={styles.links}>
                    <Pressable onPress={() => goTab(Screens.MENTIONS)}>
                        <Text style={styles.link}>{intl.formatMessage({id: 'flow.today.recent_mentions', defaultMessage: 'Recent mentions'})}</Text>
                    </Pressable>
                    <Pressable onPress={() => goTab(Screens.SAVED_MESSAGES)}>
                        <Text style={styles.link}>{intl.formatMessage({id: 'flow.today.saved', defaultMessage: 'Saved'})}</Text>
                    </Pressable>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
