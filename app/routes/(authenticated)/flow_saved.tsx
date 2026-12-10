// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {Stack} from 'expo-router';
import React from 'react';

import SavedMessages from '@screens/home/saved_messages';

// Flow: this screen left the tab bar and opens as a sheet over the tabs (app/flow/constants.ts SHEETS).
export default function SavedMessagesSheet() {
    return (
        <>
            <Stack.Screen options={{presentation: 'modal'}}/>
            <SavedMessages/>
        </>
    );
}
