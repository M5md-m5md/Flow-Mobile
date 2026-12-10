// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {useIntl} from 'react-intl';

import PlaceholderScreen from '../placeholder_screen';

// shortcut: no data yet. Wire to monday when Flow has the connection.
export default function TasksScreen() {
    const intl = useIntl();
    return (
        <PlaceholderScreen
            title={intl.formatMessage({id: 'flow.tasks.title', defaultMessage: 'Tasks'})}
            body={intl.formatMessage({id: 'flow.tasks.empty', defaultMessage: 'Tasks from monday will show here.'})}
            testID='tasks.screen'
        />
    );
}
