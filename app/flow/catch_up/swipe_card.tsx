// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {type ReactNode} from 'react';
import {useIntl} from 'react-intl';
import {StyleSheet, View} from 'react-native';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import Animated, {
    Easing,
    interpolate,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import {usePalette} from '../perch/palette';

import {swipeResult} from './deck';

type Props = {
    width: number;
    onSwiped: (result: 'read' | 'later') => void;
    children: ReactNode; // the card body: the swipe surface
    dock?: ReactNode; // below the body, outside the gesture; fades while dragging
};

// Perch's SwipeCardLayout: the axis is decided once, past the touch slop, with a 1.2x bias.
const SLOP = 10;
const BIAS = 1.2;
const STAMP_AT = 90; // the design's stamps reach full opacity at 90 pt
const EASE = Easing.bezier(0.2, 0.8, 0.25, 1);

const styles = StyleSheet.create({
    card: {flex: 1},
    body: {flex: 1},
    stamp: {position: 'absolute', top: 58, fontSize: 15, fontWeight: '800', letterSpacing: 1.8, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10, borderWidth: 2.5},
});

/** The front card: drag right for read, left for later. Neither sends anything. */
export default function SwipeCard({width, onSwiped, children, dock}: Props) {
    const p = usePalette();
    const intl = useIntl();
    const reduceMotion = useReducedMotion();

    const tx = useSharedValue(0);
    const startX = useSharedValue(0);
    const startY = useSharedValue(0);

    const pan = Gesture.Pan().
        manualActivation(true).
        onTouchesDown((e) => {
            startX.value = e.allTouches[0].absoluteX;
            startY.value = e.allTouches[0].absoluteY;
        }).
        onTouchesMove((e, manager) => {
            const dx = Math.abs(e.allTouches[0].absoluteX - startX.value);
            const dy = Math.abs(e.allTouches[0].absoluteY - startY.value);
            if (dx > SLOP && dx > dy * BIAS) {
                manager.activate();
            } else if (dy > SLOP && dy > dx * BIAS) {
                manager.fail(); // vertical belongs to the thread's scroll, for the rest of this gesture
            }
        }).
        onUpdate((e) => {
            tx.value = e.translationX;
        }).
        onEnd(() => {
            const result = swipeResult(tx.value, width);
            if (result === 'cancel') {
                tx.value = withTiming(0, {duration: reduceMotion ? 0 : 320, easing: EASE});
                return;
            }
            const target = (result === 'read' ? 1 : -1) * width * 1.3;
            tx.value = withTiming(target, {duration: reduceMotion ? 0 : 260, easing: EASE}, (done) => {
                if (done) {
                    scheduleOnRN(onSwiped, result);
                }
            });
        });

    const cardStyle = useAnimatedStyle(() => ({
        opacity: interpolate(Math.abs(tx.value), [width * 0.6, width * 1.3], [1, 0], 'clamp'),
        transform: [
            {translateX: tx.value},
            {rotate: `${reduceMotion ? 0 : tx.value / 24}deg`},
        ],
    }));
    const readStyle = useAnimatedStyle(() => ({opacity: interpolate(tx.value, [0, STAMP_AT], [0, 1], 'clamp')}));
    const laterStyle = useAnimatedStyle(() => ({opacity: interpolate(tx.value, [-STAMP_AT, 0], [1, 0], 'clamp')}));
    const dockStyle = useAnimatedStyle(() => ({opacity: interpolate(Math.abs(tx.value), [0, 60], [1, 0], 'clamp')}));

    return (
        <Animated.View style={[styles.card, {backgroundColor: p.canvas}, cardStyle]}>
            <GestureDetector gesture={pan}>
                <View style={styles.body}>{children}</View>
            </GestureDetector>
            {Boolean(dock) && <Animated.View style={dockStyle}>{dock}</Animated.View>}
            <Animated.Text
                pointerEvents='none'
                style={[styles.stamp, {left: 20, color: p.green, borderColor: p.green, transform: [{rotate: '-8deg'}]}, readStyle]}
            >
                {intl.formatMessage({id: 'flow.catch_up.read', defaultMessage: 'READ'})}
            </Animated.Text>
            <Animated.Text
                pointerEvents='none'
                style={[styles.stamp, {right: 20, color: p.amber, borderColor: p.amber, transform: [{rotate: '8deg'}]}, laterStyle]}
            >
                {intl.formatMessage({id: 'flow.catch_up.later', defaultMessage: 'LATER'})}
            </Animated.Text>
        </Animated.View>
    );
}
