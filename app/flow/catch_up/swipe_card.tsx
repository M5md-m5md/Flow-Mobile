// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useCallback, useState} from 'react';
import {useIntl} from 'react-intl';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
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

import {createPost} from '@actions/remote/post';
import CompassIcon from '@components/compass_icon';
import {useServerUrl} from '@context/server';
import {useTheme} from '@context/theme';
import DatabaseManager from '@database/manager';
import {getCurrentUserId} from '@queries/servers/system';
import {changeOpacity, makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';

import CardFace from './card_face';
import {COMMIT_FRACTION, swipeResult, type DeckItem} from './deck';
import {useCard} from './use_card';

type Props = {
    item: DeckItem;
    width: number;
    onSwiped: (result: 'read' | 'later') => void;
    onOpen: (channelId: string, rootId: string) => void;
};

// Perch's SwipeCardLayout: the axis is decided once, past the touch slop, with a 1.2x bias.
const SLOP = 10;
const BIAS = 1.2;

const getStyles = makeStyleSheetFromTheme((theme: Theme) => ({
    card: {
        flex: 1,
        borderRadius: 20,
        backgroundColor: theme.centerChannelBg,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: changeOpacity(theme.centerChannelColor, 0.16),
        overflow: 'hidden',
    },
    cardHigh: {borderColor: theme.onlineIndicator, borderWidth: 1.5},
    body: {flex: 1},
    composer: {flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 12},
    input: {
        flex: 1,
        minHeight: 40,
        maxHeight: 120,
        borderRadius: 14,
        paddingHorizontal: 12,
        paddingVertical: 9,
        backgroundColor: changeOpacity(theme.centerChannelColor, 0.06),
        color: theme.centerChannelColor,
        ...typography('Body', 100),
    },
    send: {width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.buttonBg},
    sendOff: {backgroundColor: changeOpacity(theme.centerChannelColor, 0.16)},
    sent: {color: changeOpacity(theme.centerChannelColor, 0.56), ...typography('Body', 75), paddingHorizontal: 16},
    badge: {
        position: 'absolute',
        top: 64,
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 8,
        borderWidth: 2,
        ...typography('Body', 200, 'SemiBold'),
    },
}));

export default function SwipeCard({item, width, onSwiped, onOpen}: Props) {
    const theme = useTheme();
    const styles = getStyles(theme);
    const intl = useIntl();
    const serverUrl = useServerUrl();
    const data = useCard(serverUrl, item);
    const reduceMotion = useReducedMotion();
    const [text, setText] = useState('');
    const [sent, setSent] = useState(0);

    const tx = useSharedValue(0);
    const startX = useSharedValue(0);
    const startY = useSharedValue(0);

    const finish = useCallback((result: 'read' | 'later') => onSwiped(result), [onSwiped]);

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
                tx.value = withTiming(0, {duration: reduceMotion ? 0 : 180, easing: Easing.out(Easing.quad)});
                return;
            }
            const target = (result === 'read' ? 1 : -1) * width * 1.3;
            tx.value = withTiming(target, {duration: reduceMotion ? 0 : 190, easing: Easing.out(Easing.quad)}, (done) => {
                if (done) {
                    scheduleOnRN(finish, result);
                }
            });
        });

    const cardStyle = useAnimatedStyle(() => ({
        opacity: interpolate(Math.abs(tx.value), [width, width * 1.3], [1, 0], 'clamp'),
        transform: [
            {translateX: tx.value},
            {rotate: `${reduceMotion ? 0 : tx.value / 28}deg`},
        ],
    }));

    // Badge and wash opacity track |dx| / (0.30 x width); the wash tops out at 0.22.
    const readStyle = useAnimatedStyle(() => ({opacity: interpolate(tx.value, [0, width * COMMIT_FRACTION], [0, 1], 'clamp')}));
    const laterStyle = useAnimatedStyle(() => ({opacity: interpolate(tx.value, [-width * COMMIT_FRACTION, 0], [1, 0], 'clamp')}));
    const readWash = useAnimatedStyle(() => ({opacity: interpolate(tx.value, [0, width * COMMIT_FRACTION], [0, 0.22], 'clamp')}));
    const laterWash = useAnimatedStyle(() => ({opacity: interpolate(tx.value, [-width * COMMIT_FRACTION, 0], [0.22, 0], 'clamp')}));

    const open = useCallback(() => {
        if (data) {
            onOpen(data.channelId, data.rootId);
        }
    }, [data, onOpen]);

    const send = useCallback(async () => {
        const message = text.trim();
        const database = DatabaseManager.serverDatabases[serverUrl]?.database;
        if (!message || !data || !database) {
            return;
        }
        setText('');
        const userId = await getCurrentUserId(database);
        const {error} = await createPost(serverUrl, {user_id: userId, channel_id: data.channelId, root_id: data.rootId, message} as Post);
        if (error) {
            setText(message); // keep what was typed
        } else {
            setSent((n) => n + 1);
        }
    }, [text, data, serverUrl]);

    const canSend = Boolean(text.trim()) && Boolean(data);
    const green = theme.onlineIndicator;
    const amber = theme.awayIndicator;

    return (
        <Animated.View style={[styles.card, item.mentions > 0 && styles.cardHigh, cardStyle]}>
            <GestureDetector gesture={pan}>
                <View style={styles.body}>
                    <CardFace
                        data={data}
                        mentions={item.mentions}
                        onOpen={open}
                    />
                </View>
            </GestureDetector>
            {sent > 0 && (
                <Text style={styles.sent}>
                    {intl.formatMessage({id: 'flow.catch_up.sent', defaultMessage: 'Reply sent. Swipe when you are done.'})}
                </Text>
            )}

            {/* Outside the GestureDetector: a touch that starts on the composer never moves the card. */}
            <View style={styles.composer}>
                <TextInput
                    style={styles.input}
                    value={text}
                    onChangeText={setText}
                    multiline={true}
                    placeholder={intl.formatMessage({id: 'flow.catch_up.reply', defaultMessage: 'Reply…'})}
                    placeholderTextColor={changeOpacity(theme.centerChannelColor, 0.48)}
                    testID='catch_up.card.input'
                />
                <Pressable
                    style={[styles.send, !canSend && styles.sendOff]}
                    onPress={send}
                    disabled={!canSend}
                    accessibilityRole='button'
                    accessibilityLabel={intl.formatMessage({id: 'flow.catch_up.send', defaultMessage: 'Send'})}
                    testID='catch_up.card.send'
                >
                    <CompassIcon
                        name='send'
                        size={18}
                        color={theme.buttonColor}
                    />
                </Pressable>
            </View>

            <Animated.View
                pointerEvents='none'
                style={[StyleSheet.absoluteFill, {backgroundColor: green}, readWash]}
            />
            <Animated.View
                pointerEvents='none'
                style={[StyleSheet.absoluteFill, {backgroundColor: amber}, laterWash]}
            />
            <Animated.Text
                pointerEvents='none'
                style={[styles.badge, {left: 20, color: green, borderColor: green, transform: [{rotate: '-12deg'}]}, readStyle]}
            >
                {intl.formatMessage({id: 'flow.catch_up.read', defaultMessage: 'READ'})}
            </Animated.Text>
            <Animated.Text
                pointerEvents='none'
                style={[styles.badge, {right: 20, color: amber, borderColor: amber, transform: [{rotate: '12deg'}]}, laterStyle]}
            >
                {intl.formatMessage({id: 'flow.catch_up.later', defaultMessage: 'LATER'})}
            </Animated.Text>
        </Animated.View>
    );
}
