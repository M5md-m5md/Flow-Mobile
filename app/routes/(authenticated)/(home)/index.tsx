// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {Redirect, useLocalSearchParams} from 'expo-router';

import {Launch} from '@constants';

export default function HomeIndex() {
    const params = useLocalSearchParams();

    // Flow: open on Today. A deep-link or notification launch still goes to channel_list, which
    // reads the launch props and opens the target.
    const toChannelList = params.launchType && params.launchType !== Launch.Normal;
    const pathname = toChannelList ? '/(authenticated)/(home)/channel_list' : '/(authenticated)/(home)/today';

    return <Redirect href={{pathname, params}}/>;
}
