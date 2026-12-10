// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {useIntl} from 'react-intl';

import PlaceholderScreen from '../placeholder_screen';

// shortcut: no data and no connect flow yet. Wire to Google Calendar when Flow has the connection.
export default function CalendarScreen() {
    const intl = useIntl();
    return (
        <PlaceholderScreen
            title={intl.formatMessage({id: 'flow.calendar.title', defaultMessage: 'Calendar'})}
            body={intl.formatMessage({id: 'flow.calendar.empty', defaultMessage: 'Your Google Calendar will show here.'})}
            disabledAction={intl.formatMessage({id: 'flow.calendar.connect_soon', defaultMessage: 'Connect Google Calendar · Coming soon'})}
            testID='calendar.screen'
        />
    );
}
