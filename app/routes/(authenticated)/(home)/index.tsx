// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {router, useLocalSearchParams} from 'expo-router';
import React, {useEffect} from 'react';

import {Launch} from '@constants';

import TodayScreen from '../../../flow/today/today_screen';

// Flow: index is the Home tab (Today) and where the app opens. Native tabs cannot focus a hidden
// route, so this is no longer a bare redirect. A deep-link or notification launch still goes to
// channel_list, which reads the launch props and opens the target. Any other launch type (add-server
// after a login, for one) stays on Home.
export default function HomeIndex() {
    const params = useLocalSearchParams();
    const launch = JSON.stringify(params);

    useEffect(() => {
        if (params.launchType === Launch.DeepLink || params.launchType === Launch.Notification) {
            router.navigate({pathname: '/(authenticated)/(home)/channel_list', params});
        }

        // Keyed on the params' content, so a re-render of Today does not jump to the channel list again.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [launch]);

    return <TodayScreen/>;
}
