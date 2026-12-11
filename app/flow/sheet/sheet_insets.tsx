// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {type PropsWithChildren, useMemo} from 'react';
import {SafeAreaInsetsContext, useSafeAreaInsets} from 'react-native-safe-area-context';

// Flow: a page sheet starts below the status bar, so the screen's top inset must be 0 or its header
// leaves an empty band at the top of the sheet.
export default function SheetInsets({children}: PropsWithChildren) {
    const insets = useSafeAreaInsets();
    const value = useMemo(() => ({...insets, top: 0}), [insets]);
    return (
        <SafeAreaInsetsContext.Provider value={value}>
            {children}
        </SafeAreaInsetsContext.Provider>
    );
}
