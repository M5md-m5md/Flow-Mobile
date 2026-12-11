// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useMemo} from 'react';
import {defineMessages, useIntl} from 'react-intl';
import {StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {usePalette, type Palette} from '../perch/palette';

const messages = defineMessages({
    title: {id: 'flow.owed.title', defaultMessage: 'Owed'},
    soonTitle: {id: 'flow.owed.soon.title', defaultMessage: 'Owed is coming soon'},
    soonBody: {id: 'flow.owed.soon.body', defaultMessage: 'This tab will show what you owe people and what they owe you, pulled from your messages and email.'},
});

export const getSegStyles = (p: Palette) => StyleSheet.create({
    seg: {flexDirection: 'row', gap: 4, backgroundColor: p.card2, borderRadius: 12, padding: 3, marginHorizontal: 20, marginTop: 8, marginBottom: 6},
    b: {flex: 1, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center'},
    on: {backgroundColor: p.card, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 2, shadowOffset: {width: 0, height: 1}},
    t: {fontSize: 14, fontWeight: '600', color: p.dim},
    tOn: {color: p.text},
    ph: {paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8},
    h1: {fontSize: 32, fontWeight: '700', letterSpacing: -1, color: p.text},
});

const getEmptyStyles = (p: Palette) => StyleSheet.create({
    wrap: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 8},
    t: {fontSize: 17, fontWeight: '600', color: p.text, textAlign: 'center'},
    s: {fontSize: 15, color: p.faint, textAlign: 'center'},
});

// Owed has no data source yet (it was SAMPLE data from app/flow/perch/sample.ts), so it shows
// a placeholder until Flow has promise tracking and monday tasks.
export default function OwedScreen() {
    const intl = useIntl();
    const p = usePalette();
    const seg = useMemo(() => getSegStyles(p), [p]);
    const empty = useMemo(() => getEmptyStyles(p), [p]);
    const insets = useSafeAreaInsets();

    return (
        <View
            style={{flex: 1, backgroundColor: p.canvas, paddingTop: insets.top}}
            testID='owed.screen'
        >
            <View style={seg.ph}>
                <Text
                    style={seg.h1}
                    accessibilityRole='header'
                >{intl.formatMessage(messages.title)}</Text>
            </View>
            <View style={[empty.wrap, {paddingBottom: insets.bottom + 92}]}>
                <Text style={empty.t}>{intl.formatMessage(messages.soonTitle)}</Text>
                <Text style={empty.s}>{intl.formatMessage(messages.soonBody)}</Text>
            </View>
        </View>
    );
}
