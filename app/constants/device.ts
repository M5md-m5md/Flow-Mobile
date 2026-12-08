// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import {isTablet} from '@utils/helpers';

export default {
    IS_TABLET: isTablet(),
    // TODO(flow): push is not wired yet. The app holds no push proxy URL: the Flow server
    // sends to EmailSettings.PushNotificationServer, which must become OUR mattermost-push-proxy
    // (APNs key for the Flow bundle id under "apple_rn", our own Firebase project under
    // "android_rn"), and android/app/google-services.json must be replaced with ours.
    // Mattermost's hosted proxy cannot deliver to this bundle id.
    PUSH_NOTIFY_ANDROID_REACT_NATIVE: 'android_rn',
    PUSH_NOTIFY_APPLE_REACT_NATIVE: 'apple_rn',
};
