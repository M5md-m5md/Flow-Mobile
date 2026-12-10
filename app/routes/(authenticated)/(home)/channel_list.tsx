// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {StyleSheet, View} from 'react-native';

import {usePropsFromParams} from '@hooks/props_from_params';
import ChannelList from '@screens/home/channel_list';
import {useHomeScreenEffects} from '@screens/home/hooks/use_home_effects';

import MessagesScreen from '../../../flow/messages/messages_screen';

import type {LaunchProps} from '@typings/launch';

// Flow: the Messages tab shows Flow's Messages list. Upstream's ChannelList stays mounted but hidden,
// so its effects (team selection, ToS, current user refetch, back handler, app review) still run.
const styles = StyleSheet.create({hidden: {display: 'none'}});

export default function HomeTab() {
    const props = usePropsFromParams<LaunchProps>();

    // Run all the shared Home screen effects
    useHomeScreenEffects(props);

    return (
        <>
            <View style={styles.hidden}>
                <ChannelList {...props}/>
            </View>
            <MessagesScreen/>
        </>
    );
}
