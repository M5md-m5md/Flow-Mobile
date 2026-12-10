// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {GlassView, isLiquidGlassAvailable} from 'expo-glass-effect';
import React, {useMemo, useState} from 'react';
import {useIntl} from 'react-intl';
import {Platform, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {Screens} from '@constants';
import {navigateToScreen} from '@screens/navigation';

import {usePalette, type Palette} from '../perch/palette';
import {Btn, BtnRow, Kv, Sheet, useToast, useUi} from '../perch/ui';
import Sym from '../today/sym';

type Kind = 'message' | 'meeting' | 'request';

// The system bar's metrics, copied so the + stacks on the search circle: same diameter, same centre x,
// one bar-gap above it. UIKit exposes none of them and react-native-screens / expo-router set none, so
// these are Apple's iOS 26 iPhone values (UI kit / measured, not read from code): the floating pill is
// 62pt tall, the search-role tab a 62pt circle, both 21pt in from the screen's side and bottom edges (on a
// home-indicator iPhone the bar frame is still 49 + 34 = 83 and the pill is its top 62), and 12pt between
// pill and circle. The pill floats inside the home-indicator inset, so the iOS offset ignores the inset.
// Android: Material 3 navigation bar (80dp, on top of the system inset) and FAB (56dp, 16dp margins).
const BAR = Platform.select({
    ios: {size: 62, margin: 21, barHeight: 62, gap: 12, addsInset: false},
    default: {size: 56, margin: 16, barHeight: 80, gap: 16, addsInset: true},
});
const SIZE = BAR.size;
const plusBottom = (insetBottom: number) => (BAR.addsInset ? insetBottom : BAR.margin) + BAR.barHeight + BAR.gap;

const getStyles = (p: Palette) => StyleSheet.create({
    wrap: {position: 'absolute', right: BAR.margin},
    glass: {width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden'},
    solid: {backgroundColor: p.teal, shadowColor: p.teal, shadowOpacity: 0.32, shadowRadius: 9, shadowOffset: {width: 0, height: 6}},
    kinds: {flexDirection: 'row', gap: 4, backgroundColor: p.card2, borderRadius: 12, padding: 3, marginBottom: 12},
    kind: {flex: 1, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center'},
    kindOn: {backgroundColor: p.card, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 2, shadowOffset: {width: 0, height: 1}},
    kindText: {fontSize: 14, fontWeight: '600', color: p.dim},
    kindTextOn: {color: p.text},
    plan: {backgroundColor: p.card, borderWidth: 1, borderColor: p.line, borderRadius: 16, padding: 16},
    h: {fontSize: 20, fontWeight: '700', letterSpacing: -0.4, marginTop: 4, color: p.text},
    cq: {fontSize: 16, lineHeight: 23, color: p.dim, fontStyle: 'italic', marginTop: 8},
});

/**
 * The floating "+" above the tab bar, like Slack's compose button on iOS 26: a Liquid Glass circle
 * (expo-glass-effect, UIGlassEffect) tinted with Perch's accent. Before iOS 26 it is a solid circle.
 * It opens the "new" sheet: New message (upstream's create-DM screen), New meeting, New request.
 * Typing only; the voice capture in the design is out of scope here.
 */
export default function PlusButton({hidden}: {hidden: boolean}) {
    const intl = useIntl();
    const p = usePalette();
    const {ui} = useUi();
    const styles = useMemo(() => getStyles(p), [p]);
    const insets = useSafeAreaInsets();
    const [open, setOpen] = useState(false);
    const [kind, setKind] = useState<Kind>('request');
    const [text, setText] = useState('');
    const [plan, setPlan] = useState(false);
    const {toast, show} = useToast(plusBottom(insets.bottom) + SIZE + BAR.gap);
    const glass = isLiquidGlassAvailable();

    const close = () => {
        setOpen(false);
        setPlan(false);
    };

    const pick = (k: Kind) => {
        if (k === 'message') {
            close();
            setTimeout(() => navigateToScreen(Screens.CREATE_DIRECT_MESSAGE), 350); // after the sheet's Modal is gone
            return;
        }
        setKind(k);
    };

    const KINDS: Array<[Kind, string]> = [
        ['message', intl.formatMessage({id: 'flow.plus.message', defaultMessage: 'New message'})],
        ['meeting', intl.formatMessage({id: 'flow.plus.meeting', defaultMessage: 'New meeting'})],
        ['request', intl.formatMessage({id: 'flow.plus.request', defaultMessage: 'New request'})],
    ];
    const kindName = KINDS.find(([k]) => k === kind)![1];

    const icon = (
        <Sym
            sf='plus'
            icon='plus'
            size={24}
            weight='semibold'
            color={p.onTeal}
        />
    );

    return (
        <>
            {!hidden && (
                <Pressable
                    style={[styles.wrap, {bottom: plusBottom(insets.bottom)}]}
                    onPress={() => {
                        setText('');
                        setOpen(true);
                    }}
                    accessibilityRole='button'
                    accessibilityLabel={intl.formatMessage({id: 'flow.plus.label', defaultMessage: 'Tell Perch something'})}
                    testID='flow.plus'
                >
                    {glass ? (
                        <GlassView
                            style={styles.glass}
                            glassEffectStyle='regular'
                            tintColor={p.teal}
                            isInteractive={true}
                        >
                            {icon}
                        </GlassView>
                    ) : (
                        <View style={[styles.glass, styles.solid]}>{icon}</View>
                    )}
                </Pressable>
            )}
            {toast}

            <Sheet
                visible={open}
                onClose={close}
            >
                {plan ? (
                    <>
                        <Text style={ui.stitle}>{intl.formatMessage({id: 'flow.plus.you_said', defaultMessage: 'YOU SAID'})}</Text>
                        <View style={styles.plan}>
                            <Text style={ui.k}>{'PLAN'}</Text>
                            <Text style={styles.h}>{kindName}</Text>
                            <Text style={styles.cq}>{`“${text.trim()}”`}</Text>
                            {kind === 'meeting' && (
                                <View style={{marginTop: 8}}>
                                    <Kv
                                        k='Where'
                                        v='Google Meet, link created on send'
                                    />
                                </View>
                            )}
                            <Text style={[ui.meta, {fontSize: 13}]}>{intl.formatMessage({id: 'flow.plus.will_ask', defaultMessage: 'Perch will work this out and ask before anything is sent.'})}</Text>
                        </View>
                        <BtnRow>
                            <Btn
                                label={intl.formatMessage({id: 'flow.deck.edit', defaultMessage: 'Edit'})}
                                onPress={() => setPlan(false)}
                            />
                            <Btn
                                primary={true}
                                label={intl.formatMessage({id: 'flow.plus.create', defaultMessage: 'Create'})}
                                onPress={() => {
                                    close();
                                    show(intl.formatMessage({id: 'flow.plus.created', defaultMessage: 'Sample: added to Running. Nothing was sent.'}));
                                }}
                            />
                        </BtnRow>
                        <Text style={ui.fine}>{intl.formatMessage({id: 'flow.plus.fine', defaultMessage: 'Nothing reaches your calendar, Slack or mail until you tap Create'})}</Text>
                    </>
                ) : (
                    <>
                        <Text style={ui.stitle}>{intl.formatMessage({id: 'flow.plus.title', defaultMessage: 'TELL PERCH'})}</Text>
                        <View style={styles.kinds}>
                            {KINDS.map(([k, label]) => (
                                <Pressable
                                    key={k}
                                    style={[styles.kind, kind === k && styles.kindOn]}
                                    onPress={() => pick(k)}
                                    accessibilityRole='button'
                                    testID={`flow.plus.${k}`}
                                >
                                    <Text style={[styles.kindText, kind === k && styles.kindTextOn]}>{label}</Text>
                                </Pressable>
                            ))}
                        </View>
                        <TextInput
                            style={ui.input}
                            value={text}
                            onChangeText={setText}
                            multiline={true}
                            autoFocus={true}
                            placeholder={intl.formatMessage({id: 'flow.plus.placeholder', defaultMessage: 'Say what to do…'})}
                            placeholderTextColor={p.faint}
                        />
                        <BtnRow>
                            <Btn
                                label={intl.formatMessage({id: 'flow.catch_up.cancel', defaultMessage: 'Cancel'})}
                                onPress={close}
                            />
                            <Btn
                                primary={true}
                                disabled={!text.trim()}
                                label={intl.formatMessage({id: 'flow.deck.continue', defaultMessage: 'Continue'})}
                                onPress={() => setPlan(true)}
                            />
                        </BtnRow>
                    </>
                )}
            </Sheet>
        </>
    );
}
