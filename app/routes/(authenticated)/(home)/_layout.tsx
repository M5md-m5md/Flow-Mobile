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
import {useTabEvents} from '../../../flow/tab_bar/use_tab_events';
import {iosColors} from '../../../flow/today/ios';
import {useNeedsYou, useUnreadDmCount} from '../../../flow/today/use_today';

const styles = StyleSheet.create({
    fill: {flex: 1},
    hidden: {display: 'none'},
});

// expo-router ignores Badge `hidden` when it has text, so a 0 count must not render the Badge at all.
const badge = (n: number) => (n > 99 ? '99+' : String(n));

// Flow: the system tab bar (UITabBar, Liquid Glass on iOS 26; Material bottom nav on Android) with
// Home, DMs, Tasks, Calendar. Search, Account, Mentions and Saved left the bar and open as sheets
// (app/flow/constants.ts SHEETS). Every tab is mounted at launch (native tabs do not lazy-load), so
// channel_list still runs the shared home effects (SecurityManager, deep links, team/channel alerts).
export default function TabLayout() {
    const theme = useTheme();
    const intl = useIntl();
    const barHidden = useTabEvents();
    const needs = useNeedsYou().length;
    const dms = useUnreadDmCount();

    return (
        <View style={styles.fill}>
            <NativeTabs
                hidden={barHidden}
                tintColor={iosColors(theme).blue}
                backBehavior='none'
                screenListeners={{tabPress: () => DeviceEventEmitter.emit(NavigationConstants.TAB_PRESSED)}}
            >
                <NativeTabs.Trigger name={TODAY}>
                    <NativeTabs.Trigger.Icon
                        sf='house.fill'
                        md='home'
                    />
                    <NativeTabs.Trigger.Label>{intl.formatMessage({id: 'flow.tab.home', defaultMessage: 'Home'})}</NativeTabs.Trigger.Label>
                    {needs > 0 && <NativeTabs.Trigger.Badge>{badge(needs)}</NativeTabs.Trigger.Badge>}
                </NativeTabs.Trigger>
                <NativeTabs.Trigger name={Screens.CHANNEL_LIST}>
                    <NativeTabs.Trigger.Icon
                        sf={{default: 'bubble.left.and.bubble.right', selected: 'bubble.left.and.bubble.right.fill'}}
                        md='chat'
                    />
                    <NativeTabs.Trigger.Label>{intl.formatMessage({id: 'flow.tab.dms', defaultMessage: 'DMs'})}</NativeTabs.Trigger.Label>
                    {dms > 0 && <NativeTabs.Trigger.Badge>{badge(dms)}</NativeTabs.Trigger.Badge>}
                </NativeTabs.Trigger>
                <NativeTabs.Trigger name='tasks'>
                    <NativeTabs.Trigger.Icon
                        sf='checklist'
                        md='checklist'
                    />
                    <NativeTabs.Trigger.Label>{intl.formatMessage({id: 'flow.tab.tasks', defaultMessage: 'Tasks'})}</NativeTabs.Trigger.Label>
                </NativeTabs.Trigger>
                <NativeTabs.Trigger name='calendar'>
                    <NativeTabs.Trigger.Icon
                        sf='calendar'
                        md='calendar_month'
                    />
                    <NativeTabs.Trigger.Label>{intl.formatMessage({id: 'flow.tab.calendar', defaultMessage: 'Calendar'})}</NativeTabs.Trigger.Label>
                </NativeTabs.Trigger>
            </NativeTabs>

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
