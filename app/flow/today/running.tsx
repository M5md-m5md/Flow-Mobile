// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useMemo, useState} from 'react';
import {defineMessages, useIntl} from 'react-intl';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {usePalette, type Palette} from '../perch/palette';
import {RUNNING, type RunItem} from '../perch/sample';
import {BackBtn, Btn, BtnRow, Kv, Pop, useToast, useUi} from '../perch/ui';

export const getListStyles = (p: Palette) => StyleSheet.create({
    dhead: {flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6},
    title: {fontSize: 20, fontWeight: '700', color: p.text},
    grp: {flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 6},
    grpB: {fontSize: 13, fontWeight: '700', color: p.text},
    grpN: {fontSize: 13, fontWeight: '700', color: p.faint},
    li: {flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 14, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: p.line},
    dot: {width: 8, height: 8, borderRadius: 4, marginTop: 7, backgroundColor: p.line2},
    dotG: {backgroundColor: p.green},
    dotA: {backgroundColor: p.amber},
    m: {flex: 1},
    t: {fontSize: 16, fontWeight: '600', lineHeight: 21, color: p.text},
    s: {fontSize: 14, color: p.dim, marginTop: 3, lineHeight: 19},
    r: {fontSize: 13, color: p.faint, marginTop: 2},
    late: {color: p.red, fontWeight: '600'},
    prog: {height: 4, backgroundColor: p.line, borderRadius: 2, marginTop: 8, overflow: 'hidden'},
    progI: {height: '100%', backgroundColor: p.green, borderRadius: 2},
    tagm: {fontSize: 10, fontWeight: '700', letterSpacing: 0.6, color: p.dim, backgroundColor: p.card2, borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden'},
});

// defineMessages keeps the ids static: babel-plugin-formatjs fails the release bundle on a dynamic {id, defaultMessage}.
const groupMessages = defineMessages({
    wait: {id: 'flow.running.wait', defaultMessage: 'Waiting on you'},
    run: {id: 'flow.running.run', defaultMessage: 'Running'},
    done: {id: 'flow.running.done', defaultMessage: 'Completed'},
});

const GROUPS: Array<RunItem['state']> = ['wait', 'run', 'done'];

/** Running, from Today's clock button: what Perch is doing. Sample data. */
export default function Running({onBack}: {onBack: () => void}) {
    const intl = useIntl();
    const p = usePalette();
    const {ui} = useUi();
    const styles = useMemo(() => getListStyles(p), [p]);
    const insets = useSafeAreaInsets();
    const [open, setOpen] = useState<RunItem | undefined>();
    const {toast, show} = useToast(insets.bottom + 30);
    const sample = () => {
        setOpen(undefined);
        show(intl.formatMessage({id: 'flow.sample.not_sent', defaultMessage: 'Sample data. Nothing was sent.'}));
    };
    const close = intl.formatMessage({id: 'flow.close', defaultMessage: 'Close'});

    return (
        <View style={{flex: 1, backgroundColor: p.canvas, paddingTop: insets.top}}>
            <View style={styles.dhead}>
                <BackBtn onPress={onBack}/>
                <Text style={styles.title}>{intl.formatMessage({id: 'flow.running.title', defaultMessage: 'Running'})}</Text>
            </View>
            <ScrollView contentContainerStyle={{paddingBottom: insets.bottom + 40}}>
                {GROUPS.map((state) => {
                    const list = RUNNING.filter((r) => r.state === state);
                    if (!list.length) {
                        return null;
                    }
                    return (
                        <View key={state}>
                            <View style={styles.grp}>
                                <Text style={styles.grpB}>{intl.formatMessage(groupMessages[state])}</Text>
                                <Text style={styles.grpN}>{list.length}</Text>
                            </View>
                            {list.map((r) => (
                                <Pressable
                                    key={r.id}
                                    style={styles.li}
                                    onPress={() => setOpen(r)}
                                    accessibilityRole='button'
                                >
                                    <View style={[styles.dot, r.state === 'wait' && styles.dotG]}/>
                                    <View style={styles.m}>
                                        <Text style={styles.t}>{r.t}</Text>
                                        <Text style={styles.s}>{r.s}</Text>
                                        {r.state === 'run' && <View style={styles.prog}><View style={[styles.progI, {width: `${r.p ?? 0}%`}]}/></View>}
                                    </View>
                                    <Text style={styles.r}>{r.src}</Text>
                                </Pressable>
                            ))}
                        </View>
                    );
                })}
            </ScrollView>

            <Pop
                visible={Boolean(open)}
                onClose={() => setOpen(undefined)}
            >
                {open?.state === 'wait' && (
                    <>
                        <Text style={ui.k}>{`WAITING ON YOU · ${open.src.toUpperCase()}`}</Text>
                        <Text style={ui.h3}>{open.hits}</Text>
                        <Text style={ui.meta}>{`${open.q} · ${open.origin}`}</Text>
                        <Text style={ui.cbox}>{open.text}</Text>
                        <BtnRow>
                            <Btn
                                danger={true}
                                label={intl.formatMessage({id: 'flow.cancel', defaultMessage: 'Cancel'})}
                                onPress={sample}
                            />
                            <Btn
                                primary={true}
                                label={intl.formatMessage({id: 'flow.send', defaultMessage: 'Send'})}
                                onPress={sample}
                            />
                        </BtnRow>
                    </>
                )}
                {open?.state === 'run' && (
                    <>
                        <Text style={ui.k}>{`RUNNING · ${open.src.toUpperCase()}`}</Text>
                        <Text style={ui.h3}>{open.t}</Text>
                        <Text style={ui.meta}>{open.s}</Text>
                        <View style={[styles.prog, {height: 6, marginTop: 16}]}><View style={[styles.progI, {width: `${open.p ?? 0}%`}]}/></View>
                        <Text style={ui.meta}>{`${open.p}% done. Perch will ask before anything is sent.`}</Text>
                        <BtnRow>
                            <Btn
                                danger={true}
                                label={intl.formatMessage({id: 'flow.stop', defaultMessage: 'Stop'})}
                                onPress={sample}
                            />
                            <Btn
                                primary={true}
                                label={close}
                                onPress={() => setOpen(undefined)}
                            />
                        </BtnRow>
                    </>
                )}
                {open?.state === 'done' && (
                    <>
                        <Text style={ui.k}>{`COMPLETED · ${open.src.toUpperCase()}`}</Text>
                        <Text style={ui.h3}>{open.t}</Text>
                        <Text style={[ui.cbox, {color: p.dim}]}>{open.text}</Text>
                        <View style={{marginTop: 12}}>
                            {open.trail?.map((t, i) => (
                                <Kv
                                    key={t}
                                    k={String(i + 1)}
                                    v={t}
                                />
                            ))}
                        </View>
                        <BtnRow>
                            <Btn
                                primary={true}
                                label={close}
                                onPress={() => setOpen(undefined)}
                            />
                        </BtnRow>
                    </>
                )}
            </Pop>
            {toast}
        </View>
    );
}
