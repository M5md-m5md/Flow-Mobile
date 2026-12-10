// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {Text, View} from 'react-native';

import ProfilePicture from '@components/profile_picture';
import {makeStyleSheetFromTheme} from '@utils/theme';

import type UserModel from '@typings/database/models/servers/user';

type Props = {
    user: UserModel;
    showFullName: boolean;
    theme: Theme;
};

const getStyleSheet = makeStyleSheetFromTheme((theme: Theme) => {
    return {
        container: {
            backgroundColor: theme.sidebarBg,
            paddingBottom: 20,
            top: 0,
            paddingTop: 22,
            paddingLeft: 20,
        },
        statusStyle: {
            right: 10,
            bottom: 10,
            borderColor: theme.sidebarBg,
            backgroundColor: theme.sidebarBg,
        },
        textFullName: {
            fontSize: 28,
            lineHeight: 36,
            color: theme.sidebarText,
            fontFamily: 'Metropolis-SemiBold',
            marginTop: 16,
        },
    };
});

// Flow: the name only, never the @username (the account keeps one server-side).
const AccountUserInfo = ({user, theme}: Props) => {
    const styles = getStyleSheet(theme);
    const fullName = `${user.firstName} ${user.lastName}`.trim();
    const nickName = user.nickname ? ` (${user.nickname})` : '';
    const title = fullName ? `${fullName}${nickName}` : user.nickname;
    const accountUserInfoTestId = `account.user_info.${user.id}`;

    return (
        <View style={styles.container}>
            <ProfilePicture
                size={120}
                iconSize={28}
                showStatus={true}
                author={user}
                statusStyle={styles.statusStyle}
                statusSize={24}
                testID={`${accountUserInfoTestId}.profile_picture`}
            />
            {Boolean(title) &&
            <Text
                style={styles.textFullName}
                testID={`${accountUserInfoTestId}.display_name`}
            >
                {title}
            </Text>
            }
        </View>
    );
};

export default AccountUserInfo;
