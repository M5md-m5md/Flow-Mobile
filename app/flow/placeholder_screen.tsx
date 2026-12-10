// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {Pressable, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import {useTheme} from '@context/theme';
import {changeOpacity, makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';

const getStyles = makeStyleSheetFromTheme((theme: Theme) => ({
    safe: {flex: 1, backgroundColor: theme.centerChannelBg},
    h1: {color: theme.centerChannelColor, ...typography('Heading', 700, 'SemiBold'), paddingHorizontal: 16, paddingTop: 12},
    empty: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 16},
    body: {color: changeOpacity(theme.centerChannelColor, 0.56), ...typography('Body', 200), textAlign: 'center'},
    button: {paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, backgroundColor: changeOpacity(theme.centerChannelColor, 0.08)},
    buttonText: {color: changeOpacity(theme.centerChannelColor, 0.48), ...typography('Body', 100, 'SemiBold')},
}));

type Props = {
    title: string;
    body: string;
    disabledAction?: string; // a button that does nothing yet
    testID: string;
};

/** A tab with nothing in it yet: a title and a quiet line. */
export default function PlaceholderScreen({title, body, disabledAction, testID}: Props) {
    const styles = getStyles(useTheme());
    return (
        <SafeAreaView
            style={styles.safe}
            edges={['top']}
            testID={testID}
        >
            <Text
                style={styles.h1}
                accessibilityRole='header'
            >{title}</Text>
            <View style={styles.empty}>
                <Text style={styles.body}>{body}</Text>
                {Boolean(disabledAction) && (
                    <Pressable
                        style={styles.button}
                        disabled={true}
                        accessibilityRole='button'
                        accessibilityState={{disabled: true}}
                    >
                        <Text style={styles.buttonText}>{disabledAction}</Text>
                    </Pressable>
                )}
            </View>
        </SafeAreaView>
    );
}
