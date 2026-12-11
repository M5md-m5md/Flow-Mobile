// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode} from 'react';
import {defineMessages, useIntl} from 'react-intl';
import {AppState, BackHandler, DeviceEventEmitter, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {switchToChannelById} from '@actions/remote/channel';
import {fetchAndSwitchToThread} from '@actions/remote/thread';
import {Navigation, Screens} from '@constants';
import {NavigationStore} from '@store/navigation_store';

import {TODAY} from '../constants';
import {usePalette, type Palette} from '../perch/palette';
import {BackBtn, useToast} from '../perch/ui';
import Sym from '../today/sym';

import {Pic, type CardMeta} from './card_face';
import Composer from './composer';
import {initDeck, pendingRead, remaining, settle, swipe, undo, type DeckState} from './deck';
import SwipeCard, {type SwipeCardHandle} from './swipe_card';

type Keyed = {key: string};

type Props<T extends Keyed> = {
    items: T[];
    renderFace: (item: T, onMeta: (m: CardMeta) => void) => ReactNode;

    /** Sends the reads that became final. Resolves true when some are queued for retry (offline). */
    commit?: (items: T[]) => Promise<boolean>;
    retry?: () => Promise<number>;

    /** Posts a message into the card's conversation. Resolves false on failure. Without it there is no composer (sample cards). */
    send?: (item: T, text: string) => Promise<boolean>;

    /** Marketing: "Clear all" in the top bar. */
    onClearAll?: () => void;
    onClose: (read: number) => void;
};

type Action = {type: 'swipe'; result: 'read' | 'later'} | {type: 'undo'} | {type: 'settle'};

function reducer<T>(s: DeckState<T>, a: Action): DeckState<T> {
    switch (a.type) {
        case 'swipe': return swipe(s, a.result);
        case 'undo': return undo(s);
        default: return settle(s);
    }
}

const RETRY_MS = 30000;
const DONE_MS = 1400; // the caught-up screen, then back

const messages = defineMessages({
    left: {id: 'flow.deck.left', defaultMessage: '{n} Left'},
    keepUnread: {id: 'flow.deck.keep_unread', defaultMessage: 'Keep Unread'},
    markRead: {id: 'flow.deck.mark_read', defaultMessage: 'Mark as Read'},
    open: {id: 'flow.deck.open_full', defaultMessage: 'Open the full conversation'},
    clearAll: {id: 'flow.deck.clear_all_short', defaultMessage: 'Clear all'},
    undo: {id: 'flow.catch_up.undo', defaultMessage: 'Undo'},
    readToast: {id: 'flow.deck.read_toast', defaultMessage: 'Read'},
    unreadToast: {id: 'flow.deck.unread_toast', defaultMessage: 'Kept unread'},
    sent: {id: 'flow.deck.sent', defaultMessage: 'Sent to {who}'},
    sendFailed: {id: 'flow.deck.send_failed', defaultMessage: 'Not sent. Try again.'},
    caughtUp: {id: 'flow.deck.caught_up', defaultMessage: 'You\'re all caught up'},
    offline: {id: 'flow.catch_up.offline', defaultMessage: 'Will sync when online'},
});

const getStyles = (p: Palette) => StyleSheet.create({
    container: {flex: 1, backgroundColor: p.canvas},
    top: {height: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12},
    side: {width: 80, flexDirection: 'row'},
    title: {flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '700', color: p.text},
    clearAll: {marginLeft: 'auto', fontSize: 15, fontWeight: '600', color: p.dim},
    stage: {flex: 1, marginHorizontal: 12, marginTop: 4},
    card: {flex: 1, borderRadius: 30, borderWidth: 1, borderColor: p.line2, backgroundColor: p.card, overflow: 'hidden'},
    under: {...StyleSheet.absoluteFillObject, transform: [{scale: 0.96}], opacity: 0.6},
    head: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: p.line2},
    headName: {flexShrink: 1, fontSize: 17, fontWeight: '700', color: p.text},
    face: {flex: 1},
    btns: {flexDirection: 'row', gap: 12, paddingHorizontal: 12, paddingTop: 14, paddingBottom: 8},
    btn: {flex: 1, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center'},
    keep: {backgroundColor: p.card2},
    keepText: {fontSize: 17, fontWeight: '600', color: p.text},
    mark: {backgroundColor: p.teal},
    markText: {fontSize: 17, fontWeight: '600', color: p.onTeal},
    done: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30},
    ck: {width: 52, height: 52, borderRadius: 26, backgroundColor: p.greenTint, alignItems: 'center', justifyContent: 'center', marginBottom: 16},
    ckText: {color: p.green, fontSize: 24},
    doneH: {fontSize: 24, fontWeight: '700', letterSpacing: -0.5, color: p.text, textAlign: 'center'},
    queued: {textAlign: 'center', fontSize: 12.5, color: p.faint, paddingBottom: 6},
});

// Opening a channel goes through upstream's switchToChannel, which pops to the Messages tab first.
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

/** Open a channel or thread from the deck; a channel returns to Today when closed. */
export async function openConversation(serverUrl: string, channelId: string, rootId: string) {
    if (rootId) {
        fetchAndSwitchToThread(serverUrl, rootId);
        return;
    }
    await switchToChannelById(serverUrl, channelId);
    returnToTodayAfter(Screens.CHANNEL);
}

/**
 * Catch up, laid out like Slack's: "{n} Left", one card per conversation (header, the messages,
 * a composer), and Keep Unread / Mark as Read under it. Swipe right = Mark as Read, left = Keep
 * Unread. A read is held for Undo until the next card goes, then sent.
 */
export default function DeckView<T extends Keyed>({items, renderFace, commit, retry, send, onClearAll, onClose}: Props<T>) {
    const intl = useIntl();
    const p = usePalette();
    const styles = useMemo(() => getStyles(p), [p]);
    const insets = useSafeAreaInsets();
    const {width} = useWindowDimensions();
    const [state, dispatch] = useReducer(reducer<T>, items, initDeck);
    const [queued, setQueued] = useState(false);
    const [moves, setMoves] = useState(0); // remounts the front card after every swipe / undo
    const [meta, setMeta] = useState<CardMeta>({who: ''});
    const {toast, show} = useToast(insets.bottom + 96);
    const card = useRef<SwipeCardHandle>(null);
    const sentTo = useRef<string | undefined>(undefined);

    const stateRef = useRef(state);
    stateRef.current = state;

    const sendPending = useCallback(() => {
        const pending = pendingRead(stateRef.current);
        if (pending) {
            dispatch({type: 'settle'});
            commit?.([pending]).then(setQueued);
        }
    }, [commit]);

    const onUndo = useCallback(() => {
        dispatch({type: 'undo'});
        setMoves((n) => n + 1);
    }, []);

    const onSwiped = useCallback((result: 'read' | 'later') => {
        sendPending(); // the previous read is final once a new swipe replaces it
        dispatch({type: 'swipe', result});
        setMoves((n) => n + 1);
        setMeta({who: ''});
        if (sentTo.current) {
            show(intl.formatMessage(messages.sent, {who: sentTo.current}));
            sentTo.current = undefined;
            return;
        }
        show(intl.formatMessage(result === 'read' ? messages.readToast : messages.unreadToast), {label: intl.formatMessage(messages.undo), onPress: onUndo});
    }, [sendPending, intl, show, onUndo]);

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
        if (!queued || !retry) {
            return undefined;
        }
        const id = setInterval(async () => setQueued((await retry()) > 0), RETRY_MS);
        return () => clearInterval(id);
    }, [queued, retry]);

    const front = state.queue[0];
    const left = remaining(state);

    // All caught up: a moment on the end screen, then back.
    useEffect(() => {
        if (front) {
            return undefined;
        }
        const id = setTimeout(close, DONE_MS);
        return () => clearTimeout(id);
    }, [front, close]);

    const onSend = useCallback(async (text: string) => {
        if (!front || !send) {
            return false;
        }
        const ok = await send(front, text);
        if (!ok) {
            show(intl.formatMessage(messages.sendFailed));
            return false;
        }
        sentTo.current = meta.who;
        card.current?.fling('read'); // replied = read
        return true;
    }, [front, send, show, intl, meta.who]);

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            testID='catch_up.deck'
        >
            <View style={[styles.container, {paddingTop: insets.top, paddingBottom: insets.bottom}]}>
                <View style={styles.top}>
                    <View style={styles.side}><BackBtn onPress={close}/></View>
                    <Text
                        style={styles.title}
                        accessibilityRole='header'
                    >{front ? intl.formatMessage(messages.left, {n: left}) : ''}</Text>
                    <View style={styles.side}>
                        {Boolean(onClearAll && front) && (
                            <Text
                                style={styles.clearAll}
                                onPress={onClearAll}
                                accessibilityRole='button'
                                testID='catch_up.deck.clear_all'
                            >{intl.formatMessage(messages.clearAll)}</Text>
                        )}
                    </View>
                </View>

                {front ? (
                    <>
                        <View style={styles.stage}>
                            {left > 1 && (
                                <View
                                    style={[styles.card, styles.under]}
                                    pointerEvents='none'
                                />
                            )}
                            <View style={StyleSheet.absoluteFill}>
                                <SwipeCard
                                    key={`${front.key}:${moves}`}
                                    ref={card}
                                    width={width}
                                    onSwiped={onSwiped}
                                >
                                    <View style={styles.card}>
                                        <Pressable
                                            style={styles.head}
                                            onPress={meta.open}
                                            disabled={!meta.open}
                                            accessibilityRole='button'
                                            accessibilityHint={intl.formatMessage(messages.open)}
                                            testID='catch_up.card.open'
                                        >
                                            {Boolean(meta.who) && (
                                                <Pic
                                                    user={meta.user}
                                                    name={meta.who}
                                                    size={26}
                                                />
                                            )}
                                            <Text
                                                style={styles.headName}
                                                numberOfLines={1}
                                            >{meta.who}</Text>
                                            {Boolean(meta.open) && (
                                                <Sym
                                                    sf='chevron.down'
                                                    icon='chevron-down'
                                                    size={13}
                                                    weight='semibold'
                                                    color={p.dim}
                                                />
                                            )}
                                        </Pressable>
                                        <View style={styles.face}>{renderFace(front, setMeta)}</View>
                                        {Boolean(send) && (
                                            <Composer
                                                who={meta.who}
                                                onSend={onSend}
                                                onPlus={meta.open}
                                            />
                                        )}
                                    </View>
                                </SwipeCard>
                            </View>
                        </View>
                        <View style={styles.btns}>
                            <Pressable
                                style={[styles.btn, styles.keep]}
                                onPress={() => card.current?.fling('later')}
                                accessibilityRole='button'
                                testID='catch_up.deck.keep_unread'
                            >
                                <Text style={styles.keepText}>{intl.formatMessage(messages.keepUnread)}</Text>
                            </Pressable>
                            <Pressable
                                style={[styles.btn, styles.mark]}
                                onPress={() => card.current?.fling('read')}
                                accessibilityRole='button'
                                testID='catch_up.deck.mark_read'
                            >
                                <Text style={styles.markText}>{intl.formatMessage(messages.markRead)}</Text>
                            </Pressable>
                        </View>
                    </>
                ) : (
                    <View
                        style={styles.done}
                        testID='catch_up.deck.done'
                    >
                        <View style={styles.ck}><Text style={styles.ckText}>{'✓'}</Text></View>
                        <Text style={styles.doneH}>{intl.formatMessage(messages.caughtUp)}</Text>
                    </View>
                )}
                {queued && <Text style={styles.queued}>{intl.formatMessage(messages.offline)}</Text>}
                {toast}
            </View>
        </KeyboardAvoidingView>
    );
}
