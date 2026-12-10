// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

// Small pieces shared by the Perch screens, drawn from perch-iphone.html: the initials avatar, the
// back pill, buttons, the bottom sheet, the centred pop-up, key/value rows and the toast.

import React, {useCallback, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle} from 'react-native';
import Animated, {FadeIn, FadeOut, SlideInDown, ZoomIn} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import Sym from '../today/sym';

import {usePalette, type Palette} from './palette';

export const getUi = (p: Palette) => StyleSheet.create({
    av: {borderRadius: 999, backgroundColor: p.av, alignItems: 'center', justifyContent: 'center'},
    avText: {color: p.dim, fontWeight: '700'},
    back: {width: 44, height: 36, borderRadius: 18, backgroundColor: p.card2, alignItems: 'center', justifyContent: 'center'},
    chev: {color: p.faint, fontSize: 22, marginLeft: 'auto', paddingLeft: 2},
    btnRow: {flexDirection: 'row', gap: 10, marginTop: 14},
    btn: {flex: 1, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: p.card, borderWidth: 1, borderColor: p.line2},
    btnP: {backgroundColor: p.teal, borderColor: p.teal},
    btnText: {fontSize: 16, fontWeight: '600', color: p.dim},
    btnTextP: {color: p.onTeal},
    btnTextDanger: {color: p.stop},
    scrim: {flex: 1, backgroundColor: p.scrim},
    sheet: {position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: p.canvas, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 18, maxHeight: '88%'},
    popWrap: {flex: 1, justifyContent: 'center', paddingHorizontal: 16},
    pop: {maxHeight: '78%', backgroundColor: p.canvas, borderRadius: 24, padding: 20},
    k: {fontSize: 11, fontWeight: '700', letterSpacing: 1.1, color: p.faint},
    h3: {fontSize: 21, fontWeight: '700', letterSpacing: -0.4, marginTop: 6, lineHeight: 26, color: p.text},
    meta: {fontSize: 14, color: p.faint, marginTop: 6},
    stitle: {fontSize: 13, fontWeight: '700', letterSpacing: 1, color: p.faint, marginBottom: 10},
    kv: {flexDirection: 'row', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: p.line},
    kvKey: {width: 64, fontSize: 15, color: p.faint},
    kvVal: {flex: 1, fontSize: 15, fontWeight: '600', color: p.text},
    quote: {borderLeftWidth: 3, borderLeftColor: p.green, paddingVertical: 4, paddingLeft: 12, marginTop: 14, fontSize: 16, lineHeight: 23, fontStyle: 'italic', color: p.text},
    sugg: {backgroundColor: p.greenTint, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, marginTop: 14},
    suggK: {fontSize: 11, fontWeight: '700', letterSpacing: 1.1, color: p.green, marginBottom: 4},
    suggText: {fontSize: 14.5, lineHeight: 21, color: p.green},
    cbox: {backgroundColor: p.card, borderWidth: 1, borderColor: p.line, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 15, marginTop: 12, fontSize: 16, lineHeight: 24, color: p.text},
    input: {backgroundColor: p.card, borderWidth: 1, borderColor: p.green, borderRadius: 14, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, fontSize: 16, lineHeight: 23, color: p.text, minHeight: 110, textAlignVertical: 'top'},
    fine: {fontSize: 12.5, color: p.faint, textAlign: 'center', marginTop: 10},
    toast: {position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: p.teal, borderRadius: 999, paddingVertical: 11, paddingHorizontal: 18, maxWidth: '90%'},
    toastText: {color: p.onTeal, fontSize: 14, fontWeight: '600'},
    toastAct: {color: p.onTeal, fontSize: 14, fontWeight: '800', textDecorationLine: 'underline'},
    empty: {paddingVertical: 40, paddingHorizontal: 20, textAlign: 'center', color: p.faint, fontSize: 15},
});

export function useUi() {
    const p = usePalette();
    return {p, ui: useMemo(() => getUi(p), [p])};
}

/** The design's grey initials disc. */
export function Av({name, size, style}: {name: string; size: number; style?: StyleProp<ViewStyle>}) {
    const {ui} = useUi();
    const ini = name.replace(/^[#@]/, '').split(/[\s,._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
    return (
        <View style={[ui.av, {width: size, height: size}, style]}>
            <Text style={[ui.avText, {fontSize: Math.round(size * 0.38)}]}>{ini || name.slice(0, 1)}</Text>
        </View>
    );
}

export function Chev() {
    const {ui} = useUi();
    return <Text style={ui.chev}>{'›'}</Text>;
}

export function BackBtn({onPress, label = 'Back'}: {onPress: () => void; label?: string}) {
    const {p, ui} = useUi();
    return (
        <Pressable
            style={ui.back}
            onPress={onPress}
            hitSlop={6}
            accessibilityRole='button'
            accessibilityLabel={label}
        >
            <Sym
                sf='chevron.left'
                icon='chevron-left'
                size={17}
                weight='semibold'
                color={p.dim}
            />
        </Pressable>
    );
}

type BtnProps = {label: string; onPress: () => void; primary?: boolean; danger?: boolean; disabled?: boolean; testID?: string};

export function Btn({label, onPress, primary, danger, disabled, testID}: BtnProps) {
    const {ui} = useUi();
    return (
        <Pressable
            style={[ui.btn, primary && ui.btnP, disabled && {opacity: 0.4}]}
            onPress={onPress}
            disabled={disabled}
            accessibilityRole='button'
            testID={testID}
        >
            <Text style={[ui.btnText, primary && ui.btnTextP, danger && ui.btnTextDanger]}>{label}</Text>
        </Pressable>
    );
}

export function BtnRow({children}: {children: ReactNode}) {
    const {ui} = useUi();
    return <View style={ui.btnRow}>{children}</View>;
}

export function Kv({k, v}: {k: string; v: string}) {
    const {ui} = useUi();
    return (
        <View style={ui.kv}>
            <Text style={ui.kvKey}>{k}</Text>
            <Text style={ui.kvVal}>{v}</Text>
        </View>
    );
}

/** The design's bottom sheet: a scrim, and a canvas panel that rises from the bottom. */
export function Sheet({visible, onClose, children}: {visible: boolean; onClose: () => void; children: ReactNode}) {
    const {ui} = useUi();
    const insets = useSafeAreaInsets();
    return (
        <Modal
            visible={visible}
            transparent={true}
            animationType='fade'
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                style={StyleSheet.absoluteFill}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <Pressable
                    style={ui.scrim}
                    onPress={onClose}
                    accessibilityLabel='Close'
                />
                <Animated.View
                    entering={SlideInDown.duration(220)}
                    style={[ui.sheet, {paddingBottom: insets.bottom + 18}]}
                >
                    {children}
                </Animated.View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

/** The design's centred pop-up card. */
export function Pop({visible, onClose, children}: {visible: boolean; onClose: () => void; children: ReactNode}) {
    const {ui} = useUi();
    return (
        <Modal
            visible={visible}
            transparent={true}
            animationType='fade'
            onRequestClose={onClose}
        >
            <View style={[ui.scrim, ui.popWrap]}>
                <Pressable
                    style={StyleSheet.absoluteFill}
                    onPress={onClose}
                    accessibilityLabel='Close'
                />
                <Animated.View
                    entering={ZoomIn.duration(200)}
                    style={ui.pop}
                >
                    <ScrollView bounces={false}>{children}</ScrollView>
                </Animated.View>
            </View>
        </Modal>
    );
}

type ToastMsg = {text: string; action?: {label: string; onPress: () => void}};

/** The design's teal toast pill. Returns the node to render and `show`. */
export function useToast(bottom: number) {
    const {ui} = useUi();
    const [msg, setMsg] = useState<ToastMsg | undefined>();
    const timer = useRef<NodeJS.Timeout>(undefined);
    const show = useCallback((text: string, action?: ToastMsg['action']) => {
        clearTimeout(timer.current);
        setMsg({text, action});
        timer.current = setTimeout(() => setMsg(undefined), action ? 4000 : 2200);
    }, []);
    useEffect(() => () => clearTimeout(timer.current), []);
    const node = msg ? (
        <Animated.View
            entering={FadeIn.duration(200)}
            exiting={FadeOut.duration(200)}
            style={[ui.toast, {bottom}]}
            pointerEvents='box-none'
        >
            <Text
                style={ui.toastText}
                numberOfLines={1}
            >{msg.text}</Text>
            {msg.action && (
                <Text
                    style={ui.toastAct}
                    onPress={() => {
                        setMsg(undefined);
                        msg.action!.onPress();
                    }}
                    accessibilityRole='button'
                >{msg.action.label}</Text>
            )}
        </Animated.View>
    ) : null;
    return {toast: node, show};
}
