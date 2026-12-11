// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import React from 'react';
import {StyleSheet, View} from 'react-native';

import {iosColors} from '../flow/today/ios';

type Props = {
    theme: Theme;
}

// Flow: the sign-in screens sit on the iOS grouped background, as the Today screen does,
// in place of upstream's hexagon pattern.
const Background = ({theme}: Props) => (
    <View style={[StyleSheet.absoluteFill, {backgroundColor: iosColors(theme).bg}]}/>
);

export default Background;
