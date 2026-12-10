// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {withDatabase, withObservables} from '@nozbe/watermelondb/react';
import React, {useMemo} from 'react';
import {useIntl} from 'react-intl';
import {Pressable, StyleSheet, Text, View} from 'react-native';

import CompassIcon from '@components/compass_icon';
import ProfilePicture from '@components/profile_picture';
import {useServerUrl} from '@context/server';
import {useTheme} from '@context/theme';
import {observeCurrentUser} from '@queries/servers/user';

import {openConversation} from '../catch_up/deck_view';
import {useCard} from '../catch_up/use_card';

import {groupStyles, iosColors} from './ios';
import {ago, discColor, initials} from './needs_rows';

import type {DeckItem} from '../catch_up/deck';
import type {WithDatabaseArgs} from '@typings/database/database';
import type UserModel from '@typings/database/models/servers/user';

type Colors = ReturnType<typeof iosColors>;

const getStyles = (c: Colors) => StyleSheet.create({
    msg: {flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16, paddingVertical: 10, minHeight: 64},
    body: {flex: 1, minWidth: 0},
    top: {flexDirection: 'row', alignItems: 'baseline', gap: 8},
    name: {flex: 1, fontSize: 16, fontWeight: '600', color: c.label},
    ctx: {fontSize: 14, fontWeight: '400', color: c.label2},
    when: {fontSize: 14, color: c.label2, fontVariant: ['tabular-nums']},
    preview: {fontSize: 15, color: c.label, marginTop: 1},
    dot: {width: 10, height: 10, borderRadius: 5, marginTop: 6, backgroundColor: c.accent},
    stack: {flexDirection: 'row', width: 40},
    stacked: {borderWidth: 2, borderColor: c.cell},
    more: {flex: 1, fontSize: 16, color: c.accent},
    pressed: {backgroundColor: c.fill},
});

function Disc({name, size}: {name: string; size: number}) {
    return (
        <View style={{width: size, height: size, borderRadius: size * 0.28, alignItems: 'center', justifyContent: 'center', backgroundColor: discColor(name)}}>
            <Text style={{color: '#FFFFFF', fontWeight: '600', fontSize: Math.round(size * 0.38)}}>{initials(name)}</Text>
        </View>
    );
}

/** One person or channel that needs you: avatar, name, source, time, unread dot, latest message. */
export function NeedsRow({item}: {item: DeckItem}) {
    const theme = useTheme();
    const intl = useIntl();
    const serverUrl = useServerUrl();
    const c = iosColors(theme);
    const styles = useMemo(() => getStyles(c), [theme]); // eslint-disable-line react-hooks/exhaustive-deps

    // Reload when the item gains a message, not on every emission of the live list.
    const stable = useMemo(() => item, [item.key, item.lastAt]); // eslint-disable-line react-hooks/exhaustive-deps
    const data = useCard(serverUrl, stable);

    const last = data?.messages[data.messages.length - 1];
    const name = data?.tile === 'dm' ? data.channelName : (last?.authorName || data?.channelName || '');
    let ctx = '';
    if (data?.tile === 'dm') {
        ctx = intl.formatMessage({id: 'flow.today.dm', defaultMessage: 'Direct message'});
    } else if (data?.tile === 'gm') {
        ctx = intl.formatMessage({id: 'flow.today.gm', defaultMessage: 'Group message'});
    } else if (data?.tile === 'thread') {
        ctx = intl.formatMessage({id: 'flow.today.thread_in', defaultMessage: 'Thread · #{channel}'}, {channel: data.channelName});
    } else if (data) {
        ctx = `#${data.channelName}`;
    }
    const author = data?.tile === 'dm' ? data.dmUser : last?.author;

    return (
        <Pressable
            style={({pressed}) => [styles.msg, pressed && styles.pressed]}
            onPress={() => data && openConversation(serverUrl, data.channelId, data.rootId)}
            accessibilityRole='button'
            testID={`today.needs_row.${item.key}`}
        >
            {author ? (
                <ProfilePicture
                    author={author}
                    size={40}
                    showStatus={false}
                />
            ) : (
                <Disc
                    name={name || '?'}
                    size={40}
                />
            )}
            <View style={styles.body}>
                <View style={styles.top}>
                    <Text
                        style={styles.name}
                        numberOfLines={1}
                    >
                        {name}
                        {Boolean(ctx) && <Text style={styles.ctx}>{`  ${ctx}`}</Text>}
                    </Text>
                    <Text style={styles.when}>{ago(data?.lastAt ?? item.lastAt, Date.now())}</Text>
                </View>
                <Text
                    style={styles.preview}
                    numberOfLines={1}
                >{last?.message.split('\n')[0] ?? ''}</Text>
            </View>
            <View style={styles.dot}/>
        </Pressable>
    );
}

/** The rest of Needs you in one row: small overlapping avatars and the names. Opens the deck. */
export function SummaryRow({names: all, onPress}: {names: string[]; onPress: () => void}) {
    const names = [...new Set(all)]; // two threads in one channel give the same name
    const theme = useTheme();
    const c = iosColors(theme);
    const styles = useMemo(() => getStyles(c), [theme]); // eslint-disable-line react-hooks/exhaustive-deps
    const g = groupStyles(c);
    return (
        <Pressable
            style={({pressed}) => [g.cell, pressed && styles.pressed]}
            onPress={onPress}
            accessibilityRole='button'
            testID='today.needs_more'
        >
            <View style={styles.stack}>
                {names.slice(0, 3).map((n, i) => (
                    <View
                        key={n}
                        style={[styles.stacked, {marginLeft: i ? -17 : 0, borderRadius: 8}]}
                    >
                        <Disc
                            name={n}
                            size={24}
                        />
                    </View>
                ))}
            </View>
            <Text
                style={styles.more}
                numberOfLines={1}
            >{names.join(', ')}</Text>
            <CompassIcon
                name='chevron-right'
                size={20}
                color={c.label3}
            />
        </Pressable>
    );
}

/** The signed-in user's picture, for the Today header. */
const MeAvatar = ({currentUser}: {currentUser?: UserModel}) => (
    <ProfilePicture
        author={currentUser}
        size={36}
        showStatus={false}
    />
);

export const Me = withDatabase(withObservables([], ({database}: WithDatabaseArgs) => ({
    currentUser: observeCurrentUser(database),
}))(MeAvatar));
