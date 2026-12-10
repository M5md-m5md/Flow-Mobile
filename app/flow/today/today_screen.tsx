// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {useDatabase} from '@nozbe/watermelondb/react';
import React, {useCallback, useEffect, useState} from 'react';
import {useIntl} from 'react-intl';
import {DeviceEventEmitter, Pressable, ScrollView, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import CompassIcon from '@components/compass_icon';
import {Events, Navigation, Screens} from '@constants';
import {useTheme} from '@context/theme';
import {getCurrentTeamId} from '@queries/servers/system';
import {getIsCRTEnabled} from '@queries/servers/thread';
import Avatar from '@screens/home/tab_bar/account';
import {changeOpacity, makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';

import DeckView from '../catch_up/deck_view';
import {fetchCatchUpItems} from '../catch_up/queries';

import CalendarRail from './calendar_rail';
import {useChips, useNeedsYou} from './use_today';

import type {DeckItem} from '../catch_up/deck';

const getStyles = makeStyleSheetFromTheme((theme: Theme) => {
    const line = changeOpacity(theme.centerChannelColor, 0.08);
    const faint = changeOpacity(theme.centerChannelColor, 0.48);
    return {
        safe: {flex: 1, backgroundColor: theme.centerChannelBg},
        content: {paddingHorizontal: 16, paddingBottom: 24},
        head: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12},
        h1: {color: theme.centerChannelColor, ...typography('Heading', 700, 'SemiBold')},
        readLink: {color: faint, ...typography('Body', 100)},
        headRight: {flexDirection: 'row', alignItems: 'center', gap: 14},
        when: {color: faint, ...typography('Body', 75, 'SemiBold'), marginTop: 4, marginBottom: 18},
        row: {flexDirection: 'row', alignItems: 'center', gap: 15, paddingVertical: 19, borderBottomWidth: 1, borderBottomColor: line},
        n: {width: 34, color: theme.centerChannelColor, ...typography('Heading', 600, 'SemiBold')},
        nQuiet: {color: faint, ...typography('Heading', 400, 'SemiBold')},
        body: {flex: 1},
        label: {color: theme.centerChannelColor, ...typography('Body', 200, 'SemiBold')},
        labelQuiet: {color: changeOpacity(theme.centerChannelColor, 0.64), ...typography('Body', 100, 'SemiBold')},
        green: {color: theme.onlineIndicator},
        dim: {color: faint},
        chevron: {color: faint, fontSize: 17},
        hidden: {opacity: 0},
        chips: {flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 11},
        chip: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingLeft: 4,
            paddingRight: 11,
            paddingVertical: 4,
            borderRadius: 999,
            backgroundColor: changeOpacity(theme.centerChannelColor, 0.08),
        },
        av: {width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: changeOpacity(theme.centerChannelColor, 0.16)},
        avText: {color: theme.centerChannelColor, fontSize: 7.5, fontWeight: '700'},
        chipText: {color: changeOpacity(theme.centerChannelColor, 0.72), ...typography('Body', 75, 'SemiBold')},
        sources: {flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 14},
        source: {flexDirection: 'row', gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: line},
        sourceText: {color: changeOpacity(theme.centerChannelColor, 0.72), ...typography('Body', 75, 'SemiBold')},
        sourceCount: {color: faint, ...typography('Body', 75)},
        catchUp: {height: 52, borderRadius: 17, marginTop: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.buttonBg},
        catchUpOff: {opacity: 0.4},
        catchUpText: {color: theme.buttonColor, ...typography('Body', 200, 'SemiBold')},
        links: {flexDirection: 'row', justifyContent: 'center', gap: 24, marginTop: 18},
        link: {color: theme.linkColor, ...typography('Body', 100)},
    };
});

const initials = (name: string) => name.replace(/^[#@]/, '').split(/[\s,._-]+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

export default function TodayScreen() {
    const theme = useTheme();
    const styles = getStyles(theme);
    const intl = useIntl();
    const database = useDatabase();
    const needs = useNeedsYou();
    const chips = useChips(needs);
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
                style={styles.safe}
                edges={['top', 'bottom']}
            >
                <DeckView
                    items={deck}
                    onClose={closeDeck}
                />
            </SafeAreaView>
        );
    }

    const mentions = needs.filter((i) => i.mentions > 0).length;
    const threads = needs.filter((i) => i.kind === 'thread').length;
    const sources = [
        {label: intl.formatMessage({id: 'flow.today.mentions', defaultMessage: 'Mentions'}), n: mentions},
        {label: intl.formatMessage({id: 'flow.today.conversations', defaultMessage: 'Channels and DMs'}), n: needs.length - threads},
        {label: intl.formatMessage({id: 'flow.today.threads', defaultMessage: 'Threads'}), n: threads},
    ].filter((s) => s.n > 0);

    // shortcut: no classification yet, so these three rows are always empty. Wire them to a
    // triage source when Flow has one.
    const quietRows = [
        {key: 'heads', label: intl.formatMessage({id: 'flow.today.heads_up', defaultMessage: 'Heads up'}), quiet: false},
        {key: 'promo', label: intl.formatMessage({id: 'flow.today.marketing', defaultMessage: 'Marketing and alerts'}), quiet: true},
        {key: 'none', label: intl.formatMessage({id: 'flow.today.no_action', defaultMessage: 'No action'}), quiet: false},
    ];

    const goTab = (screen: string) => DeviceEventEmitter.emit(Navigation.NAVIGATE_TO_TAB, {screen});

    return (
        <SafeAreaView
            style={styles.safe}
            edges={['top']}
            testID='today.screen'
        >
            <ScrollView contentContainerStyle={styles.content}>
                <View style={styles.head}>
                    <Text style={styles.h1}>{intl.formatMessage({id: 'flow.today.title', defaultMessage: 'Today'})}</Text>
                    <View style={styles.headRight}>
                        <Text style={styles.readLink}>
                            {intl.formatMessage({id: 'flow.today.read', defaultMessage: 'Read {n}'}, {n: readToday})}
                        </Text>
                        {/* Search and Account left the tab bar; they open as sheets from here. */}
                        <Pressable
                            onPress={() => goTab(Screens.SEARCH)}
                            accessibilityRole='button'
                            accessibilityLabel={intl.formatMessage({id: 'flow.today.search', defaultMessage: 'Search'})}
                            hitSlop={8}
                            testID='today.search'
                        >
                            <CompassIcon
                                name='magnify'
                                size={24}
                                color={theme.centerChannelColor}
                            />
                        </Pressable>
                        <Pressable
                            onPress={() => goTab(Screens.ACCOUNT)}
                            accessibilityRole='button'
                            accessibilityLabel={intl.formatMessage({id: 'flow.today.account', defaultMessage: 'Account'})}
                            hitSlop={8}
                            testID='today.account'
                        >
                            <Avatar
                                isFocused={false}
                                theme={theme}
                            />
                        </Pressable>
                    </View>
                </View>
                <Text style={styles.when}>{intl.formatDate(Date.now(), {weekday: 'long', month: 'long', day: 'numeric'})}</Text>

                <CalendarRail/>

                <Pressable
                    style={styles.row}
                    onPress={openDeck}
                    disabled={!needs.length}
                    accessibilityRole='button'
                    testID='today.needs_you'
                >
                    <Text style={[styles.n, needs.length ? styles.green : styles.dim]}>{needs.length}</Text>
                    <View style={styles.body}>
                        <Text style={[styles.label, needs.length ? styles.green : styles.dim]}>
                            {intl.formatMessage({id: 'flow.today.needs_you', defaultMessage: 'Needs you'})}
                        </Text>
                        {chips.length > 0 && (
                            <View style={styles.chips}>
                                {chips.map((c) => (
                                    <View
                                        key={c.key}
                                        style={styles.chip}
                                    >
                                        <View style={styles.av}><Text style={styles.avText}>{initials(c.name)}</Text></View>
                                        <Text
                                            style={styles.chipText}
                                            numberOfLines={1}
                                        >{c.name}</Text>
                                    </View>
                                ))}
                            </View>
                        )}
                    </View>
                    <Text style={[styles.chevron, !needs.length && styles.hidden]}>{'›'}</Text>
                </Pressable>

                {quietRows.map((r) => (
                    <View
                        key={r.key}
                        style={styles.row}
                        testID={`today.${r.key}`}
                    >
                        <Text style={[styles.n, styles.dim, r.quiet && styles.nQuiet]}>{0}</Text>
                        <Text style={[styles.body, r.quiet ? styles.labelQuiet : styles.label, styles.dim]}>{r.label}</Text>
                    </View>
                ))}

                {sources.length > 0 && (
                    <View style={styles.sources}>
                        {sources.map((s) => (
                            <View
                                key={s.label}
                                style={styles.source}
                            >
                                <Text style={styles.sourceText}>{s.label}</Text>
                                <Text style={styles.sourceCount}>{s.n}</Text>
                            </View>
                        ))}
                    </View>
                )}

                <Pressable
                    style={[styles.catchUp, !needs.length && styles.catchUpOff]}
                    onPress={openDeck}
                    disabled={!needs.length}
                    accessibilityRole='button'
                    testID='today.catch_up'
                >
                    <Text style={styles.catchUpText}>
                        {needs.length ? intl.formatMessage({id: 'flow.today.catch_up', defaultMessage: 'Catch up'}) : intl.formatMessage({id: 'flow.catch_up.caught_up', defaultMessage: 'You\'re all caught up.'})}
                    </Text>
                </Pressable>

                {/* Mentions and Saved left the tab bar; this is their door now. */}
                <View style={styles.links}>
                    <Pressable onPress={() => goTab(Screens.MENTIONS)}>
                        <Text style={styles.link}>{intl.formatMessage({id: 'flow.today.recent_mentions', defaultMessage: 'Recent mentions'})}</Text>
                    </Pressable>
                    <Pressable onPress={() => goTab(Screens.SAVED_MESSAGES)}>
                        <Text style={styles.link}>{intl.formatMessage({id: 'flow.today.saved', defaultMessage: 'Saved'})}</Text>
                    </Pressable>
                    <Pressable onPress={() => goTab(Screens.CHANNEL_LIST)}>
                        <Text style={styles.link}>{intl.formatMessage({id: 'flow.today.all_chats', defaultMessage: 'All chats'})}</Text>
                    </Pressable>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
