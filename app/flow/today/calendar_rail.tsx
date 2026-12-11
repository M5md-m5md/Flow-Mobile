// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useMemo, useState} from 'react';
import {useIntl} from 'react-intl';
import {Pressable, StyleSheet, Text, View} from 'react-native';

import {eventsOn, hourOf, type CalEvent} from '../calendar/events';
import {usePalette, type Palette} from '../perch/palette';

import {railLabels, railPct} from './rail';

const LABEL_SIZE = 12;

const getStyles = (p: Palette) => StyleSheet.create({
    rail: {paddingHorizontal: 20, paddingTop: 14},
    track: {height: 30},
    ln: {position: 'absolute', left: 0, right: 0, top: 14, height: 2, borderRadius: 1, backgroundColor: p.line},
    blk: {position: 'absolute', top: 8, height: 14, borderRadius: 7, minWidth: 22, backgroundColor: p.railBusy},
    next: {backgroundColor: p.railNext},
    inv: {backgroundColor: p.canvas, borderWidth: 2, borderColor: p.green},
    sel: {position: 'absolute', top: -4, left: -4, right: -4, bottom: -4, borderRadius: 11, borderWidth: 2, borderColor: p.teal}, // the design's outline, offset 2
    pin: {position: 'absolute', top: -10, width: 18, height: 18, marginLeft: -9, borderRadius: 9, backgroundColor: p.green, alignItems: 'center', justifyContent: 'center'},
    pinText: {color: '#FFFFFF', fontSize: 11, fontWeight: '800'},
    now: {position: 'absolute', top: 0, width: 2, height: 30, marginLeft: -1, borderRadius: 1, backgroundColor: p.text},
    labels: {height: 18, marginTop: 4},
    label: {position: 'absolute', width: 60, marginLeft: -30, textAlign: 'center', fontSize: LABEL_SIZE, color: p.faint},
    labelB: {color: p.text, fontWeight: '700'},
    labelG: {color: p.green, fontWeight: '700'},
    sum: {fontSize: 15, paddingTop: 10, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: p.line, color: p.text},
    sumB: {fontWeight: '600'},
    sumS: {color: p.faint},
});

const short = (intl: ReturnType<typeof useIntl>, ms: number) => intl.formatTime(ms, {hour: 'numeric', minute: '2-digit'}).replace(/\s?[AP]M$/i, '');

/** Today's 7 AM to 8 PM rail: grey blocks, the next one darker, an unanswered invite outlined, the now line. */
export default function CalendarRail({events}: {events: CalEvent[]}) {
    const intl = useIntl();
    const p = usePalette();
    const styles = useMemo(() => getStyles(p), [p]);
    const [sel, setSel] = useState<string | undefined>();
    const [width, setWidth] = useState(0);
    const now = Date.now();
    const blocks = eventsOn(events, 0, now).filter((e) => !e.allDay);
    const next = blocks.find((e) => !e.invite && e.start > now);
    const inv = blocks.find((e) => e.invite);
    const labels = railLabels(width, hourOf(now), next && {h: hourOf(next.start), txt: short(intl, next.start)}, inv && {h: hourOf(inv.start), txt: short(intl, inv.start)}, LABEL_SIZE);
    const selected = blocks.find((b) => b.id === sel);
    const freeAfter = blocks.filter((b) => !b.invite).reduce((m, b) => Math.max(m, b.end), 0);
    const time = (ms: number) => intl.formatTime(ms, {hour: 'numeric', minute: '2-digit'});

    let sum;
    if (selected) {
        sum = (
            <>
                <Text style={styles.sumB}>{selected.title}</Text>
                <Text style={styles.sumS}>{` · ${short(intl, selected.start)} to ${time(selected.end)}${selected.who ? ` · ${selected.who}` : ''}`}</Text>
            </>
        );
    } else if (next) {
        sum = (
            <>
                <Text style={styles.sumB}>{`${next.title} ${time(next.start)}`}</Text>
                <Text style={styles.sumS}>{` · ${intl.formatMessage({id: 'flow.today.free_after', defaultMessage: 'free after {time}'}, {time: short(intl, freeAfter)})}`}</Text>
            </>
        );
    } else {
        sum = <Text style={styles.sumS}>{intl.formatMessage({id: 'flow.today.free_all_day', defaultMessage: 'Nothing left today · free all day'})}</Text>;
    }

    return (
        <View
            style={styles.rail}
            testID='today.calendar_rail'
        >
            <View style={styles.track}>
                <View style={styles.ln}/>
                {blocks.map((b) => {
                    const left = railPct(hourOf(b.start));
                    const right = railPct(hourOf(b.end));
                    return (
                        <React.Fragment key={b.id}>
                            <Pressable
                                style={[
                                    styles.blk,
                                    b === next && styles.next,
                                    b.invite && styles.inv,
                                    {left: `${left}%`, width: `${Math.max(0, right - left)}%`},
                                ]}
                                hitSlop={{top: 12, bottom: 12}}
                                onPress={() => setSel(sel === b.id ? undefined : b.id)}
                                accessibilityRole='button'
                                accessibilityLabel={b.title}
                            >
                                {sel === b.id && <View style={styles.sel}/>}
                            </Pressable>
                            {b.invite && (
                                <View
                                    style={[styles.pin, {left: `${(left + right) / 2}%`}]}
                                    pointerEvents='none'
                                >
                                    <Text style={styles.pinText}>{'?'}</Text>
                                </View>
                            )}
                        </React.Fragment>
                    );
                })}
                <View style={[styles.now, {left: `${railPct(hourOf(now))}%`}]}/>
            </View>
            <View
                style={styles.labels}
                onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
            >
                {labels.map((l) => (
                    <Text
                        key={`${l.txt}:${l.h}`}
                        numberOfLines={1}
                        style={[styles.label, {left: l.x}, l.cls === 'b' && styles.labelB, l.cls === 'g' && styles.labelG]}
                    >{l.txt}</Text>
                ))}
            </View>
            <Text
                style={styles.sum}
                numberOfLines={1}
            >{sum}</Text>
        </View>
    );
}
