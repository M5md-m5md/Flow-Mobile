// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.
import React from 'react';
import {type LayoutChangeEvent, type StyleProp, type TextStyle, View, type ViewStyle} from 'react-native';

import FormattedText from '@components/formatted_text';
import {useTheme} from '@context/theme';
import {changeOpacity, makeStyleSheetFromTheme} from '@utils/theme';

import {GROUP_RADIUS, iosColors} from '../../flow/today/ios';

import type {MessageDescriptor} from 'react-intl';

type SectionText = {
    id: string;
    defaultMessage: string;
    values?: MessageDescriptor;
}

type SettingBlockProps = {
    children: React.ReactNode;
    containerStyles?: StyleProp<ViewStyle>;
    disableFooter?: boolean;
    disableHeader?: boolean;
    footerStyles?: StyleProp<TextStyle>;
    footerText?: SectionText;
    headerStyles?: StyleProp<TextStyle>;
    headerText?: SectionText;
    onLayout?: (event: LayoutChangeEvent) => void;
};

const getStyleSheet = makeStyleSheetFromTheme((theme) => {
    return {
        container: {
            marginBottom: 24,
        },

        // Flow: a flat full-width section with hairlines (Majlis design)
        contentContainerStyle: {
            marginBottom: 0,
            backgroundColor: iosColors(theme).cell,
            borderRadius: GROUP_RADIUS,
            borderTopWidth: 0.5,
            borderBottomWidth: 0.5,
            borderColor: iosColors(theme).separator,
            paddingHorizontal: 16,
            overflow: 'hidden',
        },
        header: {
            color: changeOpacity(theme.centerChannelColor, 0.6),
            fontSize: 13,
            textTransform: 'uppercase',
            marginBottom: 6,
            marginTop: 8,
            paddingHorizontal: 16,
        },
        footer: {
            marginTop: 8,
            fontSize: 13,
            paddingHorizontal: 16,
            color: changeOpacity(theme.centerChannelColor, 0.6),
        },
    };
});

const SettingBlock = ({
    children, containerStyles, disableFooter, disableHeader,
    footerStyles, footerText, headerStyles, headerText, onLayout,
}: SettingBlockProps) => {
    const theme = useTheme();
    const styles = getStyleSheet(theme);

    return (
        <View
            style={styles.container}
            onLayout={onLayout}
        >
            {(headerText && !disableHeader) &&
            <FormattedText
                defaultMessage={headerText.defaultMessage}
                id={headerText.id}
                values={headerText.values}
                style={[styles.header, headerStyles]}
            />
            }
            <View style={[styles.contentContainerStyle, containerStyles]}>
                {children}
            </View>
            {(footerText && !disableFooter) &&
            <FormattedText
                defaultMessage={footerText.defaultMessage}
                id={footerText.id}
                style={[styles.footer, footerStyles]}
                values={footerText.values}
            />
            }
        </View>
    );
};

export default SettingBlock;
