// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {StackActions, useNavigation} from '@react-navigation/native';
import {useEffect, useState} from 'react';
import {DeviceEventEmitter} from 'react-native';

import {Events, Navigation as NavigationConstants, Screens} from '@constants';

import {SHEETS} from '../constants';

/**
 * The three events upstream's JS TabBar listened to (app/screens/home/tab_bar/index.tsx). The native
 * tab bar has no JS component, so the (home) layout listens here. `navigation` is the parent stack's.
 * Returns whether the bar should be hidden.
 */
export function useTabEvents() {
    const navigation = useNavigation();
    const [hidden, setHidden] = useState(false);

    useEffect(() => {
        const subs = [
            DeviceEventEmitter.addListener(Events.TAB_BAR_VISIBLE, (show) => setHidden(show === false)),
            DeviceEventEmitter.addListener(NavigationConstants.NAVIGATION_HOME, () => navigation.navigate(Screens.HOME as never)),
            DeviceEventEmitter.addListener(NavigationConstants.NAVIGATE_TO_TAB, ({screen, params = {}}: {screen: string; params?: object}) => {
                if (SHEETS[screen]) {
                    navigation.navigate(...([SHEETS[screen], params] as never));
                    return;
                }

                // popTo closes a sheet (search, account) left over the tabs, then switches tab.
                navigation.dispatch(StackActions.popTo(Screens.HOME, {screen, params}));
            }),
        ];
        return () => subs.forEach((s) => s.remove());
    }, [navigation]);

    return hidden;
}
