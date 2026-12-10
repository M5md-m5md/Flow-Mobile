// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {useIntl} from 'react-intl';
import {ActivityIndicator, Pressable, Text, View} from 'react-native';
import {ScrollView} from 'react-native-gesture-handler';

import CompassIcon from '@components/compass_icon';
import ProfilePicture from '@components/profile_picture';
import {useTheme} from '@context/theme';
import {changeOpacity, makeStyleSheetFromTheme} from '@utils/theme';
import {typography} from '@utils/typography';

import type {CardData} from './use_card';

type Props = {
    data: CardData | null | undefined;
    mentions: number;
    onOpen: () => void;
};

const getStyles = makeStyleSheetFromTheme((theme: Theme) => ({
    header: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, gap: 10},
    tile: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: changeOpacity(theme.centerChannelColor, 0.08),
    },
    tileText: {color: theme.centerChannelColor, ...typography('Body', 100, 'SemiBold')},
    titleBox: {flex: 1},
    title: {color: theme.centerChannelColor, ...typography('Body', 200, 'SemiBold')},
    meta: {color: changeOpacity(theme.centerChannelColor, 0.56), ...typography('Body', 75)},
    kicker: {color: theme.onlineIndicator, ...typography('Body', 75, 'SemiBold'), paddingHorizontal: 16, paddingBottom: 6},
    thread: {flex: 1},
    threadContent: {paddingHorizontal: 16, paddingBottom: 12},
    earlier: {color: changeOpacity(theme.centerChannelColor, 0.48), ...typography('Body', 75), marginBottom: 8},
    newRule: {flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: 6},
    newLine: {flex: 1, height: 1, backgroundColor: theme.onlineIndicator},
    newText: {color: theme.onlineIndicator, ...typography('Body', 50, 'SemiBold')},
    row: {flexDirection: 'row', gap: 10, paddingVertical: 6},
    rowBody: {flex: 1},
    author: {color: theme.centerChannelColor, ...typography('Body', 100, 'SemiBold')},
    message: {color: changeOpacity(theme.centerChannelColor, 0.8), ...typography('Body', 100)},
    newest: {borderTopWidth: 1, borderTopColor: changeOpacity(theme.centerChannelColor, 0.08)},
    newestText: {color: theme.centerChannelColor},
    center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
}));

function Tile({data, styles, theme}: {data: CardData; styles: ReturnType<typeof getStyles>; theme: Theme}) {
    if (data.tile === 'dm' && data.dmUser) {
        return (
            <ProfilePicture
                author={data.dmUser}
                size={40}
                showStatus={false}
            />
        );
    }
    if (data.tile === 'gm') {
        const initials = data.channelName.split(',').slice(0, 2).map((n) => n.trim()[0]?.toUpperCase() ?? '').join('');
        return <View style={styles.tile}><Text style={styles.tileText}>{initials}</Text></View>;
    }
    return (
        <View style={styles.tile}>
            <CompassIcon
                name={data.tile === 'thread' ? 'message-text-outline' : 'pound'}
                size={20}
                color={changeOpacity(theme.centerChannelColor, 0.72)}
            />
        </View>
    );
}

export default function CardFace({data, mentions, onOpen}: Props) {
    const theme = useTheme();
    const styles = getStyles(theme);
    const intl = useIntl();

    const time = data ? intl.formatTime(data.lastAt, {hour: 'numeric', minute: '2-digit'}) : '';
    let meta = '';
    if (data?.tile === 'dm') {
        meta = intl.formatMessage({id: 'flow.catch_up.meta_dm', defaultMessage: 'Direct message · {time}'}, {time});
    } else if (data?.tile === 'gm') {
        meta = intl.formatMessage({id: 'flow.catch_up.meta_gm', defaultMessage: 'Group · {time}'}, {time});
    } else if (data?.tile === 'thread') {
        meta = intl.formatMessage({id: 'flow.catch_up.meta_thread', defaultMessage: 'Reply in {channel} · {time}'}, {channel: data.channelName, time});
    } else if (data) {
        meta = intl.formatMessage({id: 'flow.catch_up.meta_channel', defaultMessage: '{count} new · last {time}'}, {count: data.newCount, time});
    }

    const firstNew = data?.messages.findIndex((m) => m.isNew) ?? -1;

    return (
        <>
            <View style={styles.header}>
                {Boolean(data) && (
                    <Tile
                        data={data!}
                        styles={styles}
                        theme={theme}
                    />
                )}
                <Pressable
                    style={styles.titleBox}
                    onPress={onOpen}
                    accessibilityRole='button'
                    testID='catch_up.card.open'
                >
                    <Text
                        style={styles.title}
                        numberOfLines={1}
                    >{data?.title ?? ' '}</Text>
                    <Text
                        style={styles.meta}
                        numberOfLines={1}
                    >{meta}</Text>
                </Pressable>
            </View>
            {mentions > 0 && (
                <Text style={styles.kicker}>
                    {intl.formatMessage({id: 'flow.catch_up.mention', defaultMessage: '@you'})}
                </Text>
            )}
            {data === undefined && (
                <View style={styles.center}>
                    <ActivityIndicator color={changeOpacity(theme.centerChannelColor, 0.32)}/>
                </View>
            )}
            {Boolean(data) && (
                <ScrollView
                    style={styles.thread}
                    contentContainerStyle={styles.threadContent}
                >
                    {data!.earlier > 0 && (
                        <Text style={styles.earlier}>
                            {intl.formatMessage({id: 'flow.catch_up.earlier', defaultMessage: '+{count} earlier'}, {count: data!.earlier})}
                        </Text>
                    )}
                    {data!.messages.map((m, i) => {
                        const newest = i === data!.messages.length - 1;
                        return (
                            <React.Fragment key={m.id}>
                                {i === firstNew && (
                                    <View style={styles.newRule}>
                                        <Text style={styles.newText}>
                                            {intl.formatMessage({id: 'flow.catch_up.new', defaultMessage: 'NEW'})}
                                        </Text>
                                        <View style={styles.newLine}/>
                                    </View>
                                )}
                                <Pressable
                                    style={[styles.row, newest && i > 0 && styles.newest]}
                                    onPress={onOpen}
                                >
                                    <ProfilePicture
                                        author={m.author}
                                        size={28}
                                        showStatus={false}
                                    />
                                    <View style={styles.rowBody}>
                                        <Text style={styles.author}>{m.authorName}</Text>
                                        <Text
                                            style={[styles.message, newest && styles.newestText]}
                                            numberOfLines={newest ? 8 : 3}
                                        >{m.message}</Text>
                                    </View>
                                </Pressable>
                            </React.Fragment>
                        );
                    })}
                </ScrollView>
            )}
        </>
    );
}
