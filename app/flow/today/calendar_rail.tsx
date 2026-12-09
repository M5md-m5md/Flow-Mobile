// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {Text, View} from 'react-native';

import {useTheme} from '@context/theme';
import {changeOpacity, makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';

// shortcut: STATIC placeholder, hard-coded and wired to nothing. Replace EVENTS / INVITES with a
// calendar source when there is one; the layout below already takes minutes-since-midnight.
const h = (hour: number, min = 0) => (hour * 60) + min;
const DAY_START = h(8);
const DAY_END = h(21);
const EVENTS: Array<{from: number; to: number; pending?: boolean}> = [
    {from: h(9), to: h(9, 30)},
    {from: h(10), to: h(10, 45)},
    {from: h(14), to: h(14, 30)},
    {from: h(16, 30), to: h(17, 15), pending: true},
];
const NOW = h(8, 15);
const NEXT = 'Standup at 9 AM';
const INVITES = 2;

const getStyles = makeStyleSheetFromTheme((theme: Theme) => ({
    rail: {paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: changeOpacity(theme.centerChannelColor, 0.08)},
    track: {height: 44, position: 'relative'},
    line: {position: 'absolute', left: 0, right: 0, top: 20, height: 4, borderRadius: 2, backgroundColor: changeOpacity(theme.centerChannelColor, 0.08)},
    block: {position: 'absolute', top: 11, height: 22, borderRadius: 7, backgroundColor: changeOpacity(theme.centerChannelColor, 0.24)},
    pending: {backgroundColor: 'transparent', borderWidth: 1.5, borderColor: theme.onlineIndicator},
    pin: {
        position: 'absolute',
        top: -8,
        width: 18,
        height: 18,
        borderRadius: 9,
        marginLeft: -9,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.onlineIndicator,
    },
    pinText: {color: theme.centerChannelBg, fontSize: 10, fontWeight: '800'},
    now: {position: 'absolute', top: 2, bottom: 2, width: 2, borderRadius: 1, backgroundColor: theme.centerChannelColor},
    axis: {flexDirection: 'row', justifyContent: 'space-between', marginTop: 4},
    axisText: {color: changeOpacity(theme.centerChannelColor, 0.48), ...typography('Body', 25)},
    next: {color: theme.centerChannelColor, ...typography('Body', 100, 'SemiBold'), marginTop: 14},
    invites: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        marginTop: 14,
        paddingHorizontal: 13,
        paddingVertical: 11,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.onlineIndicator,
        backgroundColor: changeOpacity(theme.onlineIndicator, 0.12),
    },
    dot: {width: 7, height: 7, borderRadius: 4, backgroundColor: theme.onlineIndicator},
    invitesChevron: {color: theme.onlineIndicator, fontSize: 15},
    invitesText: {flex: 1, color: theme.onlineIndicator, ...typography('Body', 100, 'SemiBold')},
}));

const pct = (min: number) => `${((min - DAY_START) / (DAY_END - DAY_START)) * 100}%` as const;

export default function CalendarRail() {
    const theme = useTheme();
    const styles = getStyles(theme);

    return (
        <View
            style={styles.rail}
            testID='today.calendar_rail'
        >
            <View style={styles.track}>
                <View style={styles.line}/>
                {EVENTS.map((e) => (
                    <View
                        key={e.from}
                        style={[styles.block, e.pending && styles.pending, {left: pct(e.from), width: pct(DAY_START + (e.to - e.from))}]}
                    />
                ))}
                {EVENTS.filter((e) => e.pending).map((e) => (
                    <View
                        key={`pin${e.from}`}
                        style={[styles.pin, {left: pct((e.from + e.to) / 2)}]}
                    >
                        <Text style={styles.pinText}>{'?'}</Text>
                    </View>
                ))}
                <View style={[styles.now, {left: pct(NOW)}]}/>
            </View>
            <View style={styles.axis}>
                {['8 AM', '12:30 PM', '4:30 PM', '9 PM'].map((t) => (
                    <Text
                        key={t}
                        style={styles.axisText}
                    >{t}</Text>
                ))}
            </View>
            <Text style={styles.next}>{NEXT}</Text>
            <View style={styles.invites}>
                <View style={styles.dot}/>
                <Text style={styles.invitesText}>{`${INVITES} meeting invites waiting`}</Text>
                <Text style={styles.invitesChevron}>{'›'}</Text>
            </View>
        </View>
    );
}
