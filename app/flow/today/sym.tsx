// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {SymbolView, type SFSymbol} from 'expo-symbols';
import React from 'react';
import {Platform} from 'react-native';

import CompassIcon, {type CompassIconName} from '@components/compass_icon';

type Props = {sf: SFSymbol; icon: CompassIconName; size: number; color: string; weight?: 'regular' | 'medium' | 'semibold'};

/** An SF Symbol on iOS, so Today matches the system exactly; the app's icon font elsewhere. */
export default function Sym({sf, icon, size, color, weight = 'regular'}: Props) {
    if (Platform.OS !== 'ios') {
        return (
            <CompassIcon
                name={icon}
                size={size}
                color={color}
            />
        );
    }
    return (
        <SymbolView
            name={sf}
            size={size}
            tintColor={color}
            weight={weight}
            resizeMode='scaleAspectFit'
        />
    );
}
