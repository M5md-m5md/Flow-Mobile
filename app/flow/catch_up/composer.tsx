// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React, {useMemo, useRef, useState} from 'react';
import {defineMessages, useIntl} from 'react-intl';
import {Pressable, StyleSheet, TextInput, View} from 'react-native';

import {usePalette, type Palette} from '../perch/palette';
import Sym from '../today/sym';

const messages = defineMessages({
    placeholder: {id: 'flow.deck.message_who', defaultMessage: 'Message {who}'},
    attach: {id: 'flow.deck.attach', defaultMessage: 'Open the conversation to attach a file'},
    dictate: {id: 'flow.deck.dictate', defaultMessage: 'Type or dictate a message'},
    send: {id: 'flow.deck.send', defaultMessage: 'Send'},
});

const getStyles = (p: Palette) => StyleSheet.create({
    box: {flexDirection: 'row', alignItems: 'flex-end', gap: 6, margin: 10, marginTop: 6, padding: 5, borderRadius: 26, borderWidth: 1, borderColor: p.line2, backgroundColor: p.canvas},
    round: {width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center'},
    plus: {backgroundColor: p.card2},
    send: {backgroundColor: p.teal},
    input: {flex: 1, minHeight: 38, maxHeight: 120, paddingTop: 9, paddingBottom: 9, fontSize: 16, color: p.text},
});

type Props = {
    who: string;
    onSend: (text: string) => Promise<boolean>; // the Send tap is the confirmation
    onPlus?: () => void;
};

/** The card's composer: "+" at left, the mic (or Send, once there is text) at right. */
export default function Composer({who, onSend, onPlus}: Props) {
    const intl = useIntl();
    const p = usePalette();
    const styles = useMemo(() => getStyles(p), [p]);
    const input = useRef<TextInput>(null);
    const [text, setText] = useState('');
    const [sending, setSending] = useState(false);
    const trimmed = text.trim();

    const send = async () => {
        setSending(true);
        const ok = await onSend(trimmed);
        setSending(false);
        if (ok) {
            setText('');
        }
    };

    return (
        <View style={styles.box}>
            <Pressable
                style={[styles.round, styles.plus]}
                onPress={onPlus}
                disabled={!onPlus}
                accessibilityRole='button'
                accessibilityLabel={intl.formatMessage(messages.attach)}
                testID='catch_up.composer.plus'
            >
                <Sym
                    sf='plus'
                    icon='plus'
                    size={18}
                    weight='medium'
                    color={p.dim}
                />
            </Pressable>
            <TextInput
                ref={input}
                style={styles.input}
                value={text}
                onChangeText={setText}
                multiline={true}
                placeholder={intl.formatMessage(messages.placeholder, {who})}
                placeholderTextColor={p.faint}
                testID='catch_up.card.input'
            />
            {trimmed ? (
                <Pressable
                    style={[styles.round, styles.send, sending && {opacity: 0.5}]}
                    onPress={send}
                    disabled={sending}
                    accessibilityRole='button'
                    accessibilityLabel={intl.formatMessage(messages.send)}
                    testID='catch_up.composer.send'
                >
                    <Sym
                        sf='arrow.up'
                        icon='send'
                        size={18}
                        weight='semibold'
                        color={p.onTeal}
                    />
                </Pressable>
            ) : (

                // shortcut: no in-app speech-to-text yet; the mic opens the keyboard, whose dictation key does the work.
                <Pressable
                    style={styles.round}
                    onPress={() => input.current?.focus()}
                    accessibilityRole='button'
                    accessibilityLabel={intl.formatMessage(messages.dictate)}
                    testID='catch_up.composer.mic'
                >
                    <Sym
                        sf='mic'
                        icon='microphone'
                        size={20}
                        color={p.dim}
                    />
                </Pressable>
            )}
        </View>
    );
}
