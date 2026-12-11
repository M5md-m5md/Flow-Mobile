// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {ScrollView, View} from 'react-native';
import {type Edge, SafeAreaView} from 'react-native-safe-area-context';

import {useTheme} from '@context/theme';
import {makeStyleSheetFromTheme} from '@utils/theme';

import {GROUP_RADIUS, iosColors} from '../../flow/today/ios';

import SettingBlock from './block';

const edges: Edge[] = ['left', 'right', 'bottom'];

const getStyleSheet = makeStyleSheetFromTheme((theme) => {
    return {
        container: {
            flex: 1,
            backgroundColor: iosColors(theme).bg, // Flow: iOS grouped background, as the Today screen
        },
        group: {
            backgroundColor: iosColors(theme).cell,
            borderRadius: GROUP_RADIUS,
            borderTopWidth: 0.5,
            borderBottomWidth: 0.5,
            borderColor: iosColors(theme).separator,
            paddingHorizontal: 16,
            overflow: 'hidden',
        },

        // Padding on scroll content, not the ScrollView frame, so the scroll indicator stays at the safe-area edge.
        contentContainerStyle: {
            marginTop: 16,
            flexGrow: 1,
            paddingBottom: 24,
        },
    };
});

type SettingContainerProps = {
    children: React.ReactNode;
    testID?: string;

    /** Flow: false for screens with their own layout (About), which are not a list of rows. */
    grouped?: boolean;
};

const SettingContainer = ({children, testID, grouped = true}: SettingContainerProps) => {
    const theme = useTheme();
    const styles = getStyleSheet(theme);

    // Screens made of SettingBlocks get one rounded group per block; other screens get one group for all rows.
    const hasBlocks = React.Children.toArray(children).some((c) => React.isValidElement(c) && c.type === SettingBlock);
    const content = grouped && !hasBlocks ? <View style={styles.group}>{children}</View> : children;

    return (
        <SafeAreaView
            edges={edges}
            style={styles.container}
            testID={`${testID}.screen`}
        >
            <ScrollView
                contentContainerStyle={styles.contentContainerStyle}
                alwaysBounceVertical={false}
                testID={`${testID}.scroll_view`}
            >
                {content}
            </ScrollView>
        </SafeAreaView>
    );
};

export default SettingContainer;
