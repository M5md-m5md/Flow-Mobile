// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

// The iOS-type OAuth client from Google Cloud Console (Credentials > OAuth client ID > iOS), e.g.
// '1234567890-abcdef.apps.googleusercontent.com'. No client secret: the sign-in uses PKCE.
// Empty = not configured: the Connect button says so instead of opening Google.
// When it is set, also set the matching reversed id in ios/Mattermost/Info.plist CFBundleURLSchemes
// (the entry marked FLOW_GOOGLE_REVERSED_CLIENT_ID).
export const GOOGLE_IOS_CLIENT_ID = '437664779071-9m5gpb47loql2k6qg3rfm00jk0rnot1k.apps.googleusercontent.com';
