// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import {useTheme} from '@context/theme';

import {LARGE_TITLE, iosColors} from './today/ios';

// Same frame as Today: grouped background, toolbar height above a large title.
const getStyles = (c: ReturnType<typeof iosColors>) => StyleSheet.create({
    safe: {flex: 1, backgroundColor: c.bg},
    h1: {...LARGE_TITLE, color: c.label, paddingHorizontal: 20, paddingTop: 52},
    empty: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 16},
    body: {fontSize: 17, color: c.label2, textAlign: 'center'},
    button: {paddingHorizontal: 20, minHeight: 50, paddingVertical: 12, justifyContent: 'center', borderRadius: 25, backgroundColor: c.cell},
    buttonText: {fontSize: 15, fontWeight: '600', color: c.label2, textAlign: 'center'},
});

type Props = {
    title: string;
    body: string;
    disabledAction?: string; // a button that does nothing yet
    testID: string;
};

/** A tab with nothing in it yet: a title and a quiet line. */
export default function PlaceholderScreen({title, body, disabledAction, testID}: Props) {
    const styles = getStyles(iosColors(useTheme()));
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
