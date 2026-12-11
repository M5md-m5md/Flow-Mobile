// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import fontelloConfig from '@mattermost/compass-icons/config.json';
import {createIconSet, type IconComponent} from '@react-native-vector-icons/common';
import {SymbolView} from 'expo-symbols';
import React, {forwardRef} from 'react';
import {Platform, StyleSheet, View, type TextStyle, type ViewStyle} from 'react-native';

import {compassGlyphMap} from '@assets/compassGlyphMap';

import {SF_SYMBOLS} from '../../flow/sf_symbols';

export type CompassIconName = keyof typeof compassGlyphMap;

function createCompassIcons(): IconComponent<Record<CompassIconName, number>> {
    const glyphMap: Record<string, number> = {};
    fontelloConfig.glyphs.forEach((glyph) => {
        glyphMap[glyph.css] = glyph.code;
    });

    const fontFamily = fontelloConfig.name || 'compass-icons';
    const fontFileName = 'compass-icons.ttf';

    return createIconSet<Record<CompassIconName, number>>(glyphMap as Record<CompassIconName, number>, {
        postScriptName: fontFamily,
        fontFileName: fontFileName || `${fontFamily}.ttf`,
    });
}

const CompassFont = createCompassIcons();

type Props = React.ComponentProps<typeof CompassFont>;

const TEXT_ONLY_KEYS = ['color', 'fontSize', 'fontFamily', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'textAlign', 'textAlignVertical', 'textDecorationLine', 'includeFontPadding'];

// Flow: on iOS, draw the matching SF Symbol (app/flow/sf_symbols.ts) so the whole app uses one icon set.
const SymbolIcon = forwardRef<View, Props>(({name, size = 12, color, style, testID}, ref) => {
    const flat = (StyleSheet.flatten(style) || {}) as TextStyle;
    const viewStyle = Object.fromEntries(Object.entries(flat).filter(([k]) => !TEXT_ONLY_KEYS.includes(k))) as ViewStyle;
    const box = flat.fontSize ?? size;
    return (
        <View
            ref={ref}
            style={[{width: box, height: box, alignItems: 'center', justifyContent: 'center'}, viewStyle]}
            testID={testID}
        >
            <SymbolView
                name={SF_SYMBOLS[name as string]!}
                size={box * 0.9} // SF Symbols fill their box more than the compass glyphs do
                tintColor={(color ?? flat.color) as string | undefined}
                resizeMode='scaleAspectFit'
            />
        </View>
    );
});
SymbolIcon.displayName = 'CompassIcon';

const CompassIconView = forwardRef<View, Props>((props, ref) => {
    if (Platform.OS === 'ios' && SF_SYMBOLS[props.name as string]) {
        return (
            <SymbolIcon
                {...props}
                ref={ref}
            />
        );
    }
    return <CompassFont {...props}/>;
});
CompassIconView.displayName = 'CompassIcon';

const CompassIcon = CompassIconView as unknown as typeof CompassFont;

// Keep the icon set's static helpers (getImageSource, getImageSourceSync…), which stay font-based.
Object.assign(CompassIcon, CompassFont);

export default CompassIcon;
