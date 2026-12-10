// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {NativeTabs} from 'expo-router/unstable-native-tabs';
import React from 'react';
import {useIntl} from 'react-intl';
import {DeviceEventEmitter, StyleSheet, View} from 'react-native';

import {Navigation as NavigationConstants, Screens} from '@constants';
import {useTheme} from '@context/theme';
import Home from '@screens/home/tab_bar/home';

import {TODAY} from '../../../flow/constants';
import {perchPalette} from '../../../flow/perch/palette';
import {owedLateCount} from '../../../flow/perch/sample';
import PlusButton from '../../../flow/tab_bar/plus_button';
import {useTabEvents} from '../../../flow/tab_bar/use_tab_events';
import {useNeedsYou, useUnreadChatCount} from '../../../flow/today/use_today';

const styles = StyleSheet.create({
    fill: {flex: 1},
    hidden: {display: 'none'},
});

// expo-router ignores Badge `hidden` when it has text, so a 0 count must not render the Badge at all.
const badge = (n: number) => (n > 99 ? '99+' : String(n));

// Flow: the system tab bar (UITabBar, Liquid Glass on iOS 26; Material bottom nav on Android) with
// Home, Messages, Owed, Calendar, and Search as the search-role tab iOS draws as the separate glass circle.
// Account, Mentions and Saved open as sheets (app/flow/constants.ts SHEETS). Every tab is mounted at
// launch (native tabs do not lazy-load), so channel_list still runs the shared home effects. The floating
// glass "+" sits above the bar (app/flow/tab_bar/plus_button.tsx).
export default function TabLayout() {
    const theme = useTheme();
    const intl = useIntl();
    const barHidden = useTabEvents();
    const needs = useNeedsYou().length;
    const unread = useUnreadChatCount();
    const late = owedLateCount();

    return (
        <View style={styles.fill}>
            <NativeTabs
                hidden={barHidden}
                tintColor={perchPalette(theme).green}
                backBehavior='none'
                screenListeners={{tabPress: () => DeviceEventEmitter.emit(NavigationConstants.TAB_PRESSED)}}
            >
                <NativeTabs.Trigger name={TODAY}>
                    <NativeTabs.Trigger.Icon
                        sf={{default: 'house', selected: 'house.fill'}}
                        md='home'
                    />
                    <NativeTabs.Trigger.Label>{intl.formatMessage({id: 'flow.tab.home', defaultMessage: 'Home'})}</NativeTabs.Trigger.Label>
                    {needs > 0 && <NativeTabs.Trigger.Badge>{badge(needs)}</NativeTabs.Trigger.Badge>}
                </NativeTabs.Trigger>
                <NativeTabs.Trigger name={Screens.CHANNEL_LIST}>
                    <NativeTabs.Trigger.Icon
                        sf={{default: 'bubble.left', selected: 'bubble.left.fill'}}
                        md='chat'
                    />
                    <NativeTabs.Trigger.Label>{intl.formatMessage({id: 'flow.tab.messages', defaultMessage: 'Messages'})}</NativeTabs.Trigger.Label>
                    {unread > 0 && <NativeTabs.Trigger.Badge>{badge(unread)}</NativeTabs.Trigger.Badge>}
                </NativeTabs.Trigger>
                <NativeTabs.Trigger name='owed'>
                    <NativeTabs.Trigger.Icon
                        sf='arrow.left.arrow.right'
                        md='swap_horiz'
                    />
                    <NativeTabs.Trigger.Label>{intl.formatMessage({id: 'flow.tab.owed', defaultMessage: 'Owed'})}</NativeTabs.Trigger.Label>
                    {late > 0 && <NativeTabs.Trigger.Badge>{badge(late)}</NativeTabs.Trigger.Badge>}
                </NativeTabs.Trigger>
                <NativeTabs.Trigger name='calendar'>
                    <NativeTabs.Trigger.Icon
                        sf='calendar'
                        md='calendar_month'
                    />
                    <NativeTabs.Trigger.Label>{intl.formatMessage({id: 'flow.tab.calendar', defaultMessage: 'Calendar'})}</NativeTabs.Trigger.Label>
                </NativeTabs.Trigger>
                <NativeTabs.Trigger
                    name={Screens.SEARCH}
                    role='search'
                >
                    <NativeTabs.Trigger.Icon
                        sf='magnifyingglass'
                        md='search'
                    />
                    <NativeTabs.Trigger.Label>{intl.formatMessage({id: 'flow.tab.search', defaultMessage: 'Search'})}</NativeTabs.Trigger.Label>
                </NativeTabs.Trigger>
            </NativeTabs>

            <PlusButton hidden={barHidden}/>

            {/* Upstream's Home tab icon keeps the iOS app-icon badge in sync; it stays mounted, unseen. */}
            <View style={styles.hidden}>
                <Home
                    isFocused={false}
                    theme={theme}
                />
            </View>
        </View>
    );
}
