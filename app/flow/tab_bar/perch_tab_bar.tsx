// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useEffect, useState} from 'react';
import {useIntl} from 'react-intl';
import {DeviceEventEmitter, Pressable, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import CompassIcon, {type CompassIconName} from '@components/compass_icon';
import {Events, Navigation as NavigationConstants, Screens} from '@constants';
import Account from '@screens/home/tab_bar/account';
import Home from '@screens/home/tab_bar/home';
import {changeOpacity, makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';

import {TODAY} from '../constants';
import {useNeedsYou} from '../today/use_today';

import type {BottomTabBarProps} from '@react-navigation/bottom-tabs';

// The four tabs in the bar. Mentions and Saved stay as routes (reachable from Today) but leave the bar.
const BAR = [TODAY, Screens.CHANNEL_LIST, Screens.SEARCH, Screens.ACCOUNT] as string[];
const ICONS: Record<string, CompassIconName> = {
    [TODAY]: 'bell-outline',
    [Screens.CHANNEL_LIST]: 'forum-outline',
    [Screens.SEARCH]: 'magnify',
};

const getStyles = makeStyleSheetFromTheme((theme: Theme) => ({
    outer: {backgroundColor: theme.centerChannelBg, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 6},
    pill: {
        flexDirection: 'row',
        height: 56,
        borderRadius: 28,
        padding: 4,
        backgroundColor: changeOpacity(theme.centerChannelColor, 0.04),
        borderWidth: 1,
        borderColor: changeOpacity(theme.centerChannelColor, 0.08),
    },
    item: {flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 24},
    itemOn: {backgroundColor: changeOpacity(theme.centerChannelColor, 0.08)},
    label: {color: changeOpacity(theme.centerChannelColor, 0.56), ...typography('Body', 25, 'SemiBold'), marginTop: 2},
    labelOn: {color: theme.centerChannelColor},
    badge: {
        position: 'absolute',
        top: -4,
        right: -10,
        minWidth: 16,
        height: 16,
        borderRadius: 8,
        paddingHorizontal: 4,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.mentionBg,
    },
    badgeText: {color: theme.mentionColor, fontSize: 10, fontWeight: '700'},
    hidden: {display: 'none'},
}));

const byName = (name: string) => (r: {name: string}) => r.name === name;

function TabIcon({name, focused, theme, count}: {name: string; focused: boolean; theme: Theme; count?: number}) {
    const styles = getStyles(theme);
    if (name === Screens.ACCOUNT) {
        return (
            <Account
                isFocused={focused}
                theme={theme}
            />
        );
    }
    return (
        <View>
            <CompassIcon
                name={ICONS[name]}
                size={22}
                color={focused ? theme.centerChannelColor : changeOpacity(theme.centerChannelColor, 0.56)}
            />
            {Boolean(count) && (
                <View style={styles.badge}>
                    <Text style={styles.badgeText}>{count! > 99 ? '99+' : count}</Text>
                </View>
            )}
        </View>
    );
}

function PerchTabBar({state, descriptors, navigation, theme}: BottomTabBarProps & {theme: Theme}) {
    const styles = getStyles(theme);
    const intl = useIntl();
    const [visible, setVisible] = useState(true);
    const needs = useNeedsYou();

    // Same three events upstream's TabBar listens to (app/screens/home/tab_bar/index.tsx).
    useEffect(() => {
        const a = DeviceEventEmitter.addListener(Events.TAB_BAR_VISIBLE, (show) => setVisible(show !== false));
        const b = DeviceEventEmitter.addListener(NavigationConstants.NAVIGATION_HOME, () => navigation.navigate(Screens.HOME));
        const c = DeviceEventEmitter.addListener(NavigationConstants.NAVIGATE_TO_TAB, ({screen, params = {}}: {screen: string; params: object}) => {
            const route = state.routes[state.routes.findIndex(byName(screen))];
            if (!route) {
                return;
            }
            const event = navigation.emit({type: 'tabPress', target: route.key, canPreventDefault: true});
            if (!event.defaultPrevented) {
                navigation.navigate({params, name: route.name, merge: false});
            }
        });
        return () => {
            a.remove();
            b.remove();
            c.remove();
        };
    }, [navigation, state]);

    const labels: Record<string, string> = {
        [TODAY]: intl.formatMessage({id: 'flow.tab.today', defaultMessage: 'Today'}),
        [Screens.CHANNEL_LIST]: intl.formatMessage({id: 'flow.tab.chats', defaultMessage: 'Chats'}),
        [Screens.SEARCH]: intl.formatMessage({id: 'flow.tab.search', defaultMessage: 'Search'}),
        [Screens.ACCOUNT]: intl.formatMessage({id: 'flow.tab.you', defaultMessage: 'You'}),
    };
    const focusedName = state.routes[state.index]?.name;

    return (
        <SafeAreaView
            edges={['bottom']}
            style={[styles.outer, !visible && styles.hidden]}
        >
            {/* Upstream's Home tab icon keeps the app-icon badge in sync on iOS; it stays mounted, unseen. */}
            <View style={styles.hidden}>
                <Home
                    isFocused={false}
                    theme={theme}
                />
            </View>
            <View style={styles.pill}>
                {BAR.map((name) => {
                    const route = state.routes.find((r) => r.name === name);
                    if (!route) {
                        return null;
                    }
                    const focused = focusedName === name;
                    const onPress = () => {
                        const event = navigation.emit({type: 'tabPress', target: route.key, canPreventDefault: true});
                        DeviceEventEmitter.emit(NavigationConstants.TAB_PRESSED);
                        if (!focused && !event.defaultPrevented) {
                            navigation.navigate({name: route.name, params: {}, merge: false});
                        }
                    };
                    return (
                        <Pressable
                            key={name}
                            style={[styles.item, focused && styles.itemOn]}
                            onPress={onPress}
                            onLongPress={() => navigation.emit({type: 'tabLongPress', target: route.key})}
                            accessibilityRole='button'
                            accessibilityState={focused ? {selected: true} : {}}
                            accessibilityLabel={labels[name]}
                            testID={descriptors[route.key]?.options.tabBarButtonTestID}
                        >
                            <TabIcon
                                name={name}
                                focused={focused}
                                theme={theme}
                                count={name === TODAY ? needs.length : undefined}
                            />
                            <Text style={[styles.label, focused && styles.labelOn]}>{labels[name]}</Text>
                        </Pressable>
                    );
                })}
            </View>
        </SafeAreaView>
    );
}

export default PerchTabBar;
