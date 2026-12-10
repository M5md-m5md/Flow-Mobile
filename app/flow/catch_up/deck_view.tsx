// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode} from 'react';
import {useIntl} from 'react-intl';
import {AppState, BackHandler, DeviceEventEmitter, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions} from 'react-native';
import Animated, {FadeIn, FadeOut} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {switchToChannelById} from '@actions/remote/channel';
import {fetchAndSwitchToThread} from '@actions/remote/thread';
import {Navigation, Screens} from '@constants';
import {NavigationStore} from '@store/navigation_store';

import {TODAY} from '../constants';
import {usePalette, type Palette} from '../perch/palette';
import {BackBtn, Btn, BtnRow, Sheet, useToast, useUi} from '../perch/ui';
import Sym from '../today/sym';

import {initDeck, pendingRead, settle, swipe, undo, type DeckState} from './deck';
import SwipeCard from './swipe_card';

import type {CardMeta} from './card_face';

type Keyed = {key: string};

type Props<T extends Keyed> = {
    items: T[];
    scope: string; // NEEDS YOU, HEADS UP ...
    name: string; // "Needs you", for "Needs you is clear"
    renderFace: (item: T, onMeta: (m: CardMeta) => void) => ReactNode;

    /** Sends the reads that became final. Resolves true when some are queued for retry (offline). */
    commit?: (items: T[]) => Promise<boolean>;
    retry?: () => Promise<number>;

    /** Sends a typed reply. Resolves false on failure. Without it the reply is not sent (sample cards). */
    send?: (item: T, text: string) => Promise<boolean>;

    /** Marketing: "Clear all N" replaces the reply dock. */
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

const getStyles = (p: Palette) => StyleSheet.create({
    container: {flex: 1, backgroundColor: p.canvas},
    dhead: {flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6, zIndex: 5},
    scope: {fontSize: 11, fontWeight: '700', letterSpacing: 0.9, color: p.green, backgroundColor: p.greenTint, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, overflow: 'hidden'},
    src: {flexShrink: 1, fontSize: 11, fontWeight: '700', letterSpacing: 0.9, color: p.faint},
    ctr: {marginLeft: 'auto', fontSize: 13, fontWeight: '600', color: p.faint},
    stage: {flex: 1},
    under: {...StyleSheet.absoluteFillObject, backgroundColor: p.canvas, opacity: 0.9, transform: [{scale: 0.96}]},
    dock: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingTop: 12, paddingBottom: 18},
    reply: {width: 64, height: 64, borderRadius: 32, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center', shadowColor: p.teal, shadowOpacity: 0.32, shadowRadius: 9, shadowOffset: {width: 0, height: 6}},
    hint: {textAlign: 'center', fontSize: 12.5, color: p.faint, marginTop: -8},
    clearAll: {marginHorizontal: 20, marginTop: 12, marginBottom: 18, height: 56, borderRadius: 28, borderWidth: 1, borderColor: p.line2, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center'},
    clearAllText: {fontSize: 17, fontWeight: '600', color: p.dim},
    done: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30},
    ck: {width: 52, height: 52, borderRadius: 26, backgroundColor: p.greenTint, alignItems: 'center', justifyContent: 'center', marginBottom: 16},
    ckText: {color: p.green, fontSize: 24},
    doneH: {fontSize: 24, fontWeight: '700', letterSpacing: -0.5, color: p.text, textAlign: 'center'},
    doneP: {fontSize: 15, color: p.dim, marginTop: 6, textAlign: 'center'},
    doneBtn: {width: 220, marginTop: 22, flexDirection: 'row'},
    queued: {textAlign: 'center', fontSize: 12.5, color: p.faint, paddingBottom: 6},

    // the reply confirm, over the stage
    confirm: {...StyleSheet.absoluteFillObject, backgroundColor: p.canvas, zIndex: 8},
    cf: {flex: 1, paddingHorizontal: 20, paddingTop: 10},
    cl: {fontSize: 11, fontWeight: '700', letterSpacing: 1.2, color: p.faint, marginTop: 8},
    cto: {fontSize: 13.5, color: p.faint, marginTop: 9},
    cbtns: {flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 18},
    cEdit: {width: 84, height: 56, borderRadius: 28, backgroundColor: p.card, borderWidth: 1, borderColor: p.line2, alignItems: 'center', justifyContent: 'center'},
    cEditText: {fontSize: 15, fontWeight: '600', color: p.dim},
    cSend: {flex: 1, height: 56, borderRadius: 28, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center'},
    cSendText: {fontSize: 17, fontWeight: '600', color: p.onTeal},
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

/** The design's card deck: one card is the screen. Right = read, left = later, Undo in the toast. */
export default function DeckView<T extends Keyed>({items, scope, name, renderFace, commit, retry, send, onClearAll, onClose}: Props<T>) {
    const intl = useIntl();
    const p = usePalette();
    const {ui} = useUi();
    const styles = useMemo(() => getStyles(p), [p]);
    const insets = useSafeAreaInsets();
    const {width} = useWindowDimensions();
    const [state, dispatch] = useReducer(reducer<T>, items, initDeck);
    const [queued, setQueued] = useState(false);
    const [moves, setMoves] = useState(0); // remounts the front card after every swipe / undo
    const [meta, setMeta] = useState<CardMeta>({src: '', who: ''});
    const [draft, setDraft] = useState<string | undefined>(); // the compose sheet is open
    const [confirm, setConfirm] = useState<string | undefined>(); // the text waiting for Send
    const [sending, setSending] = useState(false);
    const {toast, show} = useToast(insets.bottom + 92);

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
        const undoAction = {label: intl.formatMessage({id: 'flow.catch_up.undo', defaultMessage: 'Undo'}), onPress: onUndo};
        show(result === 'read' ? intl.formatMessage({id: 'flow.deck.read_toast', defaultMessage: 'Read'}) : intl.formatMessage({id: 'flow.deck.later_toast', defaultMessage: 'Later · back of the deck'}), undoAction);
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
    const under = state.queue[1];

    const onSend = useCallback(async () => {
        if (!front || !confirm) {
            return;
        }
        if (!send) {
            setConfirm(undefined);
            show(intl.formatMessage({id: 'flow.deck.sample_not_sent', defaultMessage: 'Sample card. Nothing was sent.'}));
            return;
        }
        setSending(true);
        const ok = await send(front, confirm);
        setSending(false);
        if (!ok) {
            show(intl.formatMessage({id: 'flow.deck.send_failed', defaultMessage: 'Not sent. Try again.'}));
            return;
        }
        setConfirm(undefined);
        sendPending();
        dispatch({type: 'swipe', result: 'read'}); // replied = read
        setMoves((n) => n + 1);
        show(intl.formatMessage({id: 'flow.deck.sent', defaultMessage: 'Sent to {who}'}, {who: meta.who}));
    }, [front, confirm, send, show, intl, sendPending, meta.who]);

    const dock = onClearAll ? (
        <Pressable
            style={styles.clearAll}
            onPress={onClearAll}
            accessibilityRole='button'
            testID='catch_up.deck.clear_all'
        >
            <Text style={styles.clearAllText}>{intl.formatMessage({id: 'flow.deck.clear_all', defaultMessage: 'Clear all {n}'}, {n: state.queue.length})}</Text>
        </Pressable>
    ) : (
        <>
            <View style={styles.dock}>
                <Pressable
                    style={styles.reply}
                    onPress={() => setDraft('')}
                    accessibilityRole='button'
                    accessibilityLabel={intl.formatMessage({id: 'flow.deck.reply', defaultMessage: 'Reply'})}
                    testID='catch_up.card.reply'
                >
                    <Sym
                        sf='keyboard'
                        icon='keyboard-outline'
                        size={26}
                        color={p.onTeal}
                    />
                </Pressable>
            </View>
            <Text style={styles.hint}>{intl.formatMessage({id: 'flow.deck.hint', defaultMessage: 'Tap to reply · swipe right for read, left for later'})}</Text>
        </>
    );

    return (
        <View
            style={[styles.container, {paddingTop: insets.top, paddingBottom: insets.bottom}]}
            testID='catch_up.deck'
        >
            <View style={styles.dhead}>
                <BackBtn onPress={close}/>
                <Text style={styles.scope}>{scope}</Text>
                {Boolean(front) && (
                    <Text
                        style={styles.src}
                        numberOfLines={1}
                    >{meta.src}</Text>
                )}
                {Boolean(front) && (
                    <Text style={styles.ctr}>
                        {intl.formatMessage({id: 'flow.catch_up.progress', defaultMessage: '{n} of {total}'}, {n: Math.min(state.read + 1, state.total), total: state.total})}
                    </Text>
                )}
            </View>

            {front ? (
                <View style={styles.stage}>
                    {Boolean(under) && (
                        <View
                            style={styles.under}
                            pointerEvents='none'
                        >
                            {renderFace(under!, () => undefined)}
                        </View>
                    )}
                    <View style={StyleSheet.absoluteFill}>
                        <SwipeCard
                            key={`${front.key}:${moves}`}
                            width={width}
                            onSwiped={onSwiped}
                            dock={dock}
                        >
                            {renderFace(front, setMeta)}
                        </SwipeCard>
                    </View>
                </View>
            ) : (
                <View
                    style={styles.done}
                    testID='catch_up.deck.done'
                >
                    <View style={styles.ck}><Text style={styles.ckText}>{'✓'}</Text></View>
                    <Text style={styles.doneH}>{intl.formatMessage({id: 'flow.deck.clear', defaultMessage: '{name} is clear'}, {name})}</Text>
                    <Text style={styles.doneP}>{intl.formatMessage({id: 'flow.deck.clear_body', defaultMessage: 'Nothing left in this deck.'})}</Text>
                    <View style={styles.doneBtn}>
                        <Btn
                            primary={true}
                            label={intl.formatMessage({id: 'flow.deck.back_today', defaultMessage: 'Back to Today'})}
                            onPress={close}
                        />
                    </View>
                </View>
            )}
            {queued && <Text style={styles.queued}>{intl.formatMessage({id: 'flow.catch_up.offline', defaultMessage: 'Will sync when online'})}</Text>}

            {confirm !== undefined && (
                <Animated.View
                    entering={FadeIn.duration(260)}
                    exiting={FadeOut.duration(200)}
                    style={[styles.confirm, {paddingTop: insets.top, paddingBottom: insets.bottom}]}
                >
                    <View style={styles.dhead}>
                        <BackBtn onPress={() => setConfirm(undefined)}/>
                        <Text
                            style={styles.src}
                            numberOfLines={1}
                        >{intl.formatMessage({id: 'flow.deck.reply_to', defaultMessage: 'REPLY TO {who}'}, {who: meta.who.toUpperCase()})}</Text>
                    </View>
                    <View style={styles.cf}>
                        <Text style={styles.cl}>{intl.formatMessage({id: 'flow.deck.will_send', defaultMessage: 'WILL SEND'})}</Text>
                        <Text style={ui.cbox}>{confirm}</Text>
                        <Text style={styles.cto}>{intl.formatMessage({id: 'flow.deck.to', defaultMessage: 'To {who}'}, {who: meta.who})}</Text>
                    </View>
                    <View style={styles.cbtns}>
                        <Pressable
                            style={styles.cEdit}
                            onPress={() => {
                                setDraft(confirm);
                                setConfirm(undefined);
                            }}
                            accessibilityRole='button'
                        >
                            <Text style={styles.cEditText}>{intl.formatMessage({id: 'flow.deck.edit', defaultMessage: 'Edit'})}</Text>
                        </Pressable>
                        <Pressable
                            style={[styles.cSend, sending && {opacity: 0.5}]}
                            onPress={onSend}
                            disabled={sending}
                            accessibilityRole='button'
                            testID='catch_up.confirm.send'
                        >
                            <Text style={styles.cSendText}>{intl.formatMessage({id: 'flow.deck.send', defaultMessage: 'Send'})}</Text>
                        </Pressable>
                    </View>
                </Animated.View>
            )}

            <Sheet
                visible={draft !== undefined}
                onClose={() => setDraft(undefined)}
            >
                <Text style={ui.stitle}>{intl.formatMessage({id: 'flow.deck.reply_to', defaultMessage: 'REPLY TO {who}'}, {who: meta.who.toUpperCase()})}</Text>
                <TextInput
                    style={ui.input}
                    value={draft}
                    onChangeText={setDraft}
                    multiline={true}
                    autoFocus={true}
                    placeholder={intl.formatMessage({id: 'flow.deck.compose_placeholder', defaultMessage: 'Write your reply…'})}
                    placeholderTextColor={p.faint}
                    testID='catch_up.card.input'
                />
                <BtnRow>
                    <Btn
                        label={intl.formatMessage({id: 'flow.catch_up.cancel', defaultMessage: 'Cancel'})}
                        onPress={() => setDraft(undefined)}
                    />
                    <Btn
                        primary={true}
                        disabled={!draft?.trim()}
                        label={intl.formatMessage({id: 'flow.deck.continue', defaultMessage: 'Continue'})}
                        onPress={() => {
                            setConfirm(draft!.trim());
                            setDraft(undefined);
                        }}
                    />
                </BtnRow>
            </Sheet>
            {toast}
        </View>
    );
}
