// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useMemo} from 'react';
import {StyleSheet, Text, View} from 'react-native';

import CompassIcon from '@components/compass_icon';
import {useTheme} from '@context/theme';

import {groupStyles, iosColors} from './ios';

// shortcut: STATIC placeholder, hard-coded and wired to nothing. Replace EVENTS / NOW / NEXT /
// INVITES with a calendar source when there is one; the layout already takes minutes-since-midnight.
const h = (hour: number, min = 0) => (hour * 60) + min;
const DAY_START = h(8);
const DAY_END = h(21);
type Tone = 'blue' | 'indigo' | 'orange' | 'teal';
const EVENTS: Array<{from: number; to: number; tone?: Tone; invite?: boolean}> = [
    {from: h(9), to: h(9, 30), tone: 'blue'},
    {from: h(11), to: h(12), tone: 'indigo'},
    {from: h(13, 30), to: h(14, 15), tone: 'orange'},
    {from: h(15, 30), to: h(16), tone: 'teal'},
    {from: h(16, 30), to: h(17, 15), invite: true},
];
const NOW = h(8, 52);
const NEXT = 'Standup at 9 AM';
const NEXT_IN = 'in 8 min';
const INVITES = 2;
const AXIS = ['8 AM', '11', '2 PM', '5', '9 PM'];

const pct = (min: number) => `${((min - DAY_START) / (DAY_END - DAY_START)) * 100}%` as const;

/** Today's calendar card: the 8 AM–9 PM rail, the next meeting, and the invites row. */
export default function CalendarRail() {
    const theme = useTheme();
    const c = iosColors(theme);
    const g = groupStyles(c);
    const styles = useMemo(() => StyleSheet.create({
        cal: {paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12},
        rail: {height: 30},
        track: {position: 'absolute', left: 0, right: 0, top: 14, height: 2, borderRadius: 1, backgroundColor: c.fill},
        ev: {position: 'absolute', top: 5, height: 20, borderRadius: 6},
        invite: {borderWidth: 1.5, borderColor: c.green},
        now: {position: 'absolute', top: 0, width: 2, height: 30, borderRadius: 1, backgroundColor: c.red},
        nowDot: {position: 'absolute', top: -3, left: -3, width: 8, height: 8, borderRadius: 4, backgroundColor: c.red},
        axis: {flexDirection: 'row', justifyContent: 'space-between', marginTop: 6},
        axisText: {fontSize: 11, color: c.label2, fontVariant: ['tabular-nums']},
        next: {fontSize: 15, fontWeight: '600', color: c.label, marginTop: 10},
        nextIn: {fontWeight: '400', color: c.label2},
        inset: {marginLeft: 16},
    }), [c.fill, c.green, c.red, c.label, c.label2]);

    return (
        <View
            style={g.group}
            testID='today.calendar_rail'
        >
            <View style={styles.cal}>
                <View style={styles.rail}>
                    <View style={styles.track}/>
                    {EVENTS.map((e) => (
                        <View
                            key={e.from}
                            style={[
                                styles.ev,
                                {left: pct(e.from), width: pct(DAY_START + (e.to - e.from))},
                                e.invite ? styles.invite : {backgroundColor: e.tone === 'blue' ? c.accent : c[e.tone!]},
                            ]}
                        />
                    ))}
                    <View style={[styles.now, {left: pct(NOW)}]}>
                        <View style={styles.nowDot}/>
                    </View>
                </View>
                <View style={styles.axis}>
                    {AXIS.map((t) => (
                        <Text
                            key={t}
                            style={styles.axisText}
                        >{t}</Text>
                    ))}
                </View>
                <Text style={styles.next}>
                    {NEXT}
                    <Text style={styles.nextIn}>{` · ${NEXT_IN}`}</Text>
                </Text>
            </View>
            <View style={[g.separator, styles.inset]}/>
            <View style={g.cell}>
                <View style={[g.iconTile, {backgroundColor: c.green}]}>
                    <CompassIcon
                        name='calendar-outline'
                        size={18}
                        color='#FFFFFF'
                    />
                </View>
                <Text style={g.cellText}>{`${INVITES} meeting invites waiting`}</Text>
                <CompassIcon
                    name='chevron-right'
                    size={20}
                    color={c.label3}
                />
            </View>
        </View>
    );
}
