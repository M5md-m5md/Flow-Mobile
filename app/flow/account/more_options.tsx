// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {useIntl} from 'react-intl';
import {DeviceEventEmitter} from 'react-native';

import OptionItem from '@components/option_item';
import {Navigation, Screens} from '@constants';

// Recent mentions and Saved left the tab bar and Today; the Account sheet is their door now.
// Each opens its own sheet (app/flow/constants.ts SHEETS) over this one.
const open = (screen: string) => DeviceEventEmitter.emit(Navigation.NAVIGATE_TO_TAB, {screen});

const MoreOptions = () => {
    const intl = useIntl();
    return (
        <>
            <OptionItem
                action={() => open(Screens.MENTIONS)}
                icon='at'
                label={intl.formatMessage({id: 'flow.today.recent_mentions', defaultMessage: 'Recent mentions'})}
                testID='account.recent_mentions.option'
                type='default'
            />
            <OptionItem
                action={() => open(Screens.SAVED_MESSAGES)}
                icon='bookmark-outline'
                label={intl.formatMessage({id: 'flow.today.saved', defaultMessage: 'Saved'})}
                testID='account.saved.option'
                type='default'
            />
        </>
    );
};

export default MoreOptions;
