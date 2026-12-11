// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useCallback, useEffect, useReducer, useRef, useState} from 'react';
import {useIntl} from 'react-intl';
import {Alert, AppState, BackHandler, DeviceEventEmitter, Pressable, Text, View, useWindowDimensions} from 'react-native';
import {KeyboardAvoidingView} from 'react-native-keyboard-controller';

import {switchToChannelById} from '@actions/remote/channel';
import {fetchAndSwitchToThread} from '@actions/remote/thread';
import CompassIcon from '@components/compass_icon';
import {Navigation, Screens} from '@constants';
import {useServerUrl} from '@context/server';
import {useTheme} from '@context/theme';
import {NavigationStore} from '@store/navigation_store';
import {changeOpacity, makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';

import {TODAY} from '../constants';

import {commitReads, hasQueuedReads, retryQueuedReads} from './actions';
import {initDeck, markAll, pendingRead, settle, swipe, undo, type DeckItem, type DeckState} from './deck';
import SwipeCard from './swipe_card';

type Props = {
    items: DeckItem[];
    onClose: (read: number) => void;
};

type Action = {type: 'swipe'; result: 'read' | 'later'} | {type: 'undo'} | {type: 'settle'} | {type: 'all'};

function reducer(s: DeckState, a: Action): DeckState {
    switch (a.type) {
        case 'swipe': return swipe(s, a.result);
        case 'undo': return undo(s);
        case 'settle': return settle(s);
        default: return markAll(s).state;
    }
}

const RETRY_MS = 30000;
const PAD = 16;

const getStyles = makeStyleSheetFromTheme((theme: Theme) => ({
    container: {flex: 1, paddingHorizontal: PAD, paddingTop: 8},
    bar: {flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 14},
    back: {
        width: 46,
        height: 34,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: changeOpacity(theme.centerChannelColor, 0.08),
    },
    titleBox: {flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingLeft: 6},
    title: {color: theme.centerChannelColor, ...typography('Body', 300, 'SemiBold')},
    progress: {color: changeOpacity(theme.centerChannelColor, 0.56), ...typography('Body', 75)},
    link: {color: theme.linkColor, ...typography('Body', 100, 'SemiBold')},
    deck: {flex: 1, marginBottom: 12},
    under: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        borderRadius: 20,
        backgroundColor: theme.centerChannelBg,
        borderWidth: 1,
        borderColor: changeOpacity(theme.centerChannelColor, 0.12),
    },
    d1: {transform: [{translateY: 14}, {scale: 0.96}]},
    d2: {transform: [{translateY: 28}, {scale: 0.92}], opacity: 0.65},
    front: {position: 'absolute', top: 0, left: 0, right: 0, bottom: 0},
    foot: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40, paddingBottom: 8},
    undo: {paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: changeOpacity(theme.centerChannelColor, 0.08)},
    undoText: {color: theme.centerChannelColor, ...typography('Body', 100, 'SemiBold')},
    quiet: {color: changeOpacity(theme.centerChannelColor, 0.56), ...typography('Body', 75)},
    done: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8},
    doneTitle: {color: theme.centerChannelColor, ...typography('Heading', 400, 'SemiBold')},
}));

// Opening a channel goes through upstream's switchToChannel, which pops to the Chats tab first.
// Bring the user back to Today (and the same card) when they leave that channel.
function returnToTodayAfter(screen: string) {
    let seen = false;
    const sub = NavigationStore.currentScreen$.subscribe((visible) => {
        if (visible === screen) {
            seen = true;
        } else if (seen) {
            sub.unsubscribe();
            if (visible === Screens.CHANNEL_LIST) {
                DeviceEventEmitter.emit(Navigation.NAVIGATE_TO_TAB, {screen: TODAY});
            }
        }
    });
}

/** Open a channel or thread from Today or the deck; a channel returns to Today when closed. */
export async function openConversation(serverUrl: string, channelId: string, rootId: string) {
    if (rootId) {
        fetchAndSwitchToThread(serverUrl, rootId);
        return;
    }
    await switchToChannelById(serverUrl, channelId);
    returnToTodayAfter(Screens.CHANNEL);
}

export default function DeckView({items, onClose}: Props) {
    const theme = useTheme();
    const styles = getStyles(theme);
    const intl = useIntl();
    const serverUrl = useServerUrl();
    const {width} = useWindowDimensions();
    const [state, dispatch] = useReducer(reducer, items, initDeck);
    const [queued, setQueued] = useState(false);
    const [moves, setMoves] = useState(0); // remounts the front card after every swipe / undo

    const stateRef = useRef(state);
    stateRef.current = state;

    const sendPending = useCallback(() => {
        const pending = pendingRead(stateRef.current);
        if (pending) {
            dispatch({type: 'settle'});
            commitReads(serverUrl, [pending]).then(() => setQueued(hasQueuedReads()));
        }
    }, [serverUrl]);

    const onSwiped = useCallback((result: 'read' | 'later') => {
        sendPending(); // the previous read is final once a new swipe replaces it
        dispatch({type: 'swipe', result});
        setMoves((n) => n + 1);
    }, [sendPending]);

    const close = useCallback(() => {
        sendPending();
        onClose(stateRef.current.read);
    }, [sendPending, onClose]);

    // Send the held read when the app goes to the background or the deck unmounts.
    useEffect(() => {
        const sub = AppState.addEventListener('change', (s) => s !== 'active' && sendPending());
        return () => {
            sub.remove();
            sendPending();
        };
    }, [sendPending]);

    useEffect(() => {
        const sub = BackHandler.addEventListener('hardwareBackPress', () => {
            close();
            return true;
        });
        return () => sub.remove();
    }, [close]);

    useEffect(() => {
        if (!queued) {
            return undefined;
        }
        const retry = async () => setQueued((await retryQueuedReads()) > 0);
        const id = setInterval(retry, RETRY_MS);
        return () => clearInterval(id);
    }, [queued]);

    const onMarkAll = useCallback(() => {
        Alert.alert(
            intl.formatMessage({id: 'flow.catch_up.mark_all_title', defaultMessage: 'Mark all read?'}),
            intl.formatMessage({id: 'flow.catch_up.mark_all_body', defaultMessage: 'Every card left in this deck is marked read.'}),
            [
                {text: intl.formatMessage({id: 'flow.catch_up.cancel', defaultMessage: 'Cancel'}), style: 'cancel'},
                {
                    text: intl.formatMessage({id: 'flow.catch_up.mark_all', defaultMessage: 'Mark all read'}),
                    onPress: () => {
                        const {toSend} = markAll(stateRef.current);
                        dispatch({type: 'all'});
                        commitReads(serverUrl, toSend).then(() => setQueued(hasQueuedReads()));
                    },
                },
            ],
        );
    }, [intl, serverUrl]);

    const onOpen = useCallback((channelId: string, rootId: string) => openConversation(serverUrl, channelId, rootId), [serverUrl]);

    const front = state.queue[0];
    const cardWidth = width - (PAD * 2);
    const kept = state.queue.length;

    // The card's reply box sits at the bottom: lift the deck above the keyboard so it stays visible.
    return (
        <KeyboardAvoidingView
            behavior='padding'
            style={styles.container}
            testID='catch_up.deck'
        >
            <View style={styles.bar}>
                <Pressable
                    style={styles.back}
                    onPress={close}
                    accessibilityRole='button'
                    accessibilityLabel={intl.formatMessage({id: 'flow.catch_up.back', defaultMessage: 'Back'})}
                    testID='catch_up.deck.back'
                >
                    <CompassIcon
                        name='chevron-left'
                        size={22}
                        color={theme.centerChannelColor}
                    />
                </Pressable>
                <View style={styles.titleBox}>
                    <Text style={styles.title}>{intl.formatMessage({id: 'flow.today.needs_you', defaultMessage: 'Needs you'})}</Text>
                    {Boolean(front) && (
                        <Text style={styles.progress}>
                            {intl.formatMessage({id: 'flow.catch_up.progress', defaultMessage: '{n} of {total}'}, {n: state.read + 1, total: state.total})}
                        </Text>
                    )}
                </View>
                {Boolean(front) && (
                    <Pressable
                        onPress={onMarkAll}
                        hitSlop={8}
                        testID='catch_up.deck.mark_all'
                    >
                        <Text style={styles.link}>{intl.formatMessage({id: 'flow.catch_up.mark_all', defaultMessage: 'Mark all read'})}</Text>
                    </Pressable>
                )}
            </View>

            {front ? (
                <View style={styles.deck}>
                    {state.queue.length > 2 && <View style={[styles.under, styles.d2]}/>}
                    {state.queue.length > 1 && <View style={[styles.under, styles.d1]}/>}
                    <View style={styles.front}>
                        <SwipeCard
                            key={`${front.key}:${moves}`}
                            item={front}
                            width={cardWidth}
                            onSwiped={onSwiped}
                            onOpen={onOpen}
                        />
                    </View>
                </View>
            ) : (
                <View
                    style={styles.done}
                    testID='catch_up.deck.done'
                >
                    <Text style={styles.doneTitle}>
                        {intl.formatMessage({id: 'flow.catch_up.caught_up', defaultMessage: 'You\'re all caught up.'})}
                    </Text>
                    {state.total > 0 && (
                        <Text style={styles.quiet}>
                            {intl.formatMessage({id: 'flow.catch_up.summary', defaultMessage: '{read} read, {kept} kept'}, {read: state.read, kept})}
                        </Text>
                    )}
                </View>
            )}

            <View style={styles.foot}>
                {state.last ? (
                    <Pressable
                        style={styles.undo}
                        onPress={() => {
                            dispatch({type: 'undo'});
                            setMoves((n) => n + 1);
                        }}
                        accessibilityRole='button'
                        testID='catch_up.deck.undo'
                    >
                        <Text style={styles.undoText}>{intl.formatMessage({id: 'flow.catch_up.undo', defaultMessage: 'Undo'})}</Text>
                    </Pressable>
                ) : <View/>}
                {queued && (
                    <Text style={styles.quiet}>
                        {intl.formatMessage({id: 'flow.catch_up.offline', defaultMessage: 'Will sync when online'})}
                    </Text>
                )}
            </View>
        </KeyboardAvoidingView>
    );
}
