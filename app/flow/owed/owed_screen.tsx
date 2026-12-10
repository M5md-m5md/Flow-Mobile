// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useMemo, useState} from 'react';
import {useIntl} from 'react-intl';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {usePalette, type Palette} from '../perch/palette';
import {OWED, type OwedItem, type TaskItem} from '../perch/sample';
import {Btn, BtnRow, Kv, Pop, useToast, useUi} from '../perch/ui';
import {getListStyles} from '../today/running';

type Seg = 'you' | 'them' | 'tasks';

export const getSegStyles = (p: Palette) => StyleSheet.create({
    seg: {flexDirection: 'row', gap: 4, backgroundColor: p.card2, borderRadius: 12, padding: 3, marginHorizontal: 20, marginTop: 8, marginBottom: 6},
    b: {flex: 1, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center'},
    on: {backgroundColor: p.card, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 2, shadowOffset: {width: 0, height: 1}},
    t: {fontSize: 14, fontWeight: '600', color: p.dim},
    tOn: {color: p.text},
    ph: {paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8},
    h1: {fontSize: 32, fontWeight: '700', letterSpacing: -1, color: p.text},
});

// shortcut: SAMPLE data (app/flow/perch/sample.ts). Tasks become monday items, the other two
// lists Perch's promise tracking, when Flow has those sources.
export default function OwedScreen() {
    const intl = useIntl();
    const p = usePalette();
    const {ui} = useUi();
    const list = useMemo(() => getListStyles(p), [p]);
    const seg = useMemo(() => getSegStyles(p), [p]);
    const insets = useSafeAreaInsets();
    const [tab, setTab] = useState<Seg>('you');
    const [open, setOpen] = useState<OwedItem | TaskItem | undefined>();
    const [done, setDone] = useState<string[]>([]);
    const {toast, show} = useToast(insets.bottom + 92);

    const sample = () => {
        setOpen(undefined);
        show(intl.formatMessage({id: 'flow.sample.not_sent', defaultMessage: 'Sample data. Nothing was sent.'}));
    };

    const SEGS: Array<[Seg, string]> = [
        ['you', intl.formatMessage({id: 'flow.owed.you', defaultMessage: 'You owe'})],
        ['them', intl.formatMessage({id: 'flow.owed.them', defaultMessage: 'Owed to you'})],
        ['tasks', intl.formatMessage({id: 'flow.owed.tasks', defaultMessage: 'Tasks'})],
    ];
    const items = (OWED[tab] as Array<OwedItem | TaskItem>).filter((o) => !done.includes(o.id));
    const isTask = (o: OwedItem | TaskItem): o is TaskItem => 'board' in o;

    return (
        <View
            style={{flex: 1, backgroundColor: p.canvas, paddingTop: insets.top}}
            testID='owed.screen'
        >
            <View style={seg.ph}>
                <Text
                    style={seg.h1}
                    accessibilityRole='header'
                >{intl.formatMessage({id: 'flow.owed.title', defaultMessage: 'Owed'})}</Text>
            </View>
            <View style={seg.seg}>
                {SEGS.map(([k, label]) => (
                    <Pressable
                        key={k}
                        style={[seg.b, tab === k && seg.on]}
                        onPress={() => setTab(k)}
                        accessibilityRole='tab'
                        accessibilityState={{selected: tab === k}}
                    >
                        <Text style={[seg.t, tab === k && seg.tOn]}>{label}</Text>
                    </Pressable>
                ))}
            </View>
            <ScrollView contentContainerStyle={{paddingBottom: insets.bottom + 180}}>
                {!items.length && <Text style={ui.empty}>{intl.formatMessage({id: 'flow.owed.clear', defaultMessage: 'All clear here.'})}</Text>}
                {items.map((o) => (
                    <Pressable
                        key={o.id}
                        style={list.li}
                        onPress={() => setOpen(o)}
                        accessibilityRole='button'
                    >
                        <View style={[list.dot, tab === 'you' && list.dotA]}/>
                        <View style={list.m}>
                            <Text style={list.t}>
                                {o.t}
                                {isTask(o) && <Text>{'  '}<Text style={list.tagm}>{' MONDAY '}</Text></Text>}
                            </Text>
                            <Text style={list.s}>{isTask(o) ? `${o.board} · ${o.status}` : o.s}</Text>
                        </View>
                        <Text style={[list.r, !isTask(o) && o.late && list.late]}>{o.due}</Text>
                    </Pressable>
                ))}
            </ScrollView>

            <Pop
                visible={Boolean(open)}
                onClose={() => setOpen(undefined)}
            >
                {open && isTask(open) && (
                    <>
                        <Text style={ui.k}>{`MONDAY TASK · ${open.board.toUpperCase()}`}</Text>
                        <Text style={ui.h3}>{open.t}</Text>
                        <View style={{marginTop: 12}}>
                            <Kv
                                k='Status'
                                v={open.status}
                            />
                            <Kv
                                k='Due'
                                v={open.due}
                            />
                            <Kv
                                k='From'
                                v={open.by}
                            />
                        </View>
                        <BtnRow>
                            <Btn
                                label='Open board'
                                onPress={sample}
                            />
                            <Btn
                                primary={true}
                                label='Update'
                                onPress={sample}
                            />
                        </BtnRow>
                    </>
                )}
                {open && !isTask(open) && (
                    <>
                        <Text style={ui.k}>{tab === 'you' ? 'YOU OWE' : 'OWED TO YOU'}</Text>
                        <Text style={ui.h3}>{open.t}</Text>
                        <Text style={[ui.quote, tab === 'them' && {borderLeftColor: p.line2}]}>{`“${open.quote}”`}</Text>
                        <Text style={ui.meta}>{`${open.when} · due ${open.due}`}</Text>
                        <View style={ui.sugg}>
                            <Text style={ui.suggK}>{'PERCH SUGGESTS'}</Text>
                            <Text style={ui.suggText}>{open.sugg}</Text>
                        </View>
                        <BtnRow>
                            {tab === 'you' ? (
                                <>
                                    <Btn
                                        label='Reply'
                                        onPress={sample}
                                    />
                                    <Btn
                                        primary={true}
                                        label='Done'
                                        onPress={() => {
                                            setDone((d) => [...d, open.id]);
                                            setOpen(undefined);
                                            show('Marked done');
                                        }}
                                    />
                                </>
                            ) : (
                                <>
                                    <Btn
                                        label={intl.formatMessage({id: 'flow.close', defaultMessage: 'Close'})}
                                        onPress={() => setOpen(undefined)}
                                    />
                                    <Btn
                                        primary={true}
                                        label='Nudge'
                                        onPress={sample}
                                    />
                                </>
                            )}
                        </BtnRow>
                    </>
                )}
            </Pop>
            {toast}
        </View>
    );
}
