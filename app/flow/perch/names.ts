// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

// People by name, like Slack: "First Last", else the nickname, else the username. Flow's own screens
// use this whatever the server's TeammateNameDisplay says; the upstream screens still follow it.

import {Q, type Database} from '@nozbe/watermelondb';

import {General, Preferences} from '@constants';
import {MM_TABLES} from '@constants/database';
import {displayUsername, getFullName, getUserIdFromChannelName} from '@utils/user';

import type ChannelModel from '@typings/database/models/servers/channel';
import type ChannelMembershipModel from '@typings/database/models/servers/channel_membership';
import type UserModel from '@typings/database/models/servers/user';

const {SERVER: {CHANNEL_MEMBERSHIP, USER}} = MM_TABLES;

type Person = Pick<UserModel, 'firstName' | 'lastName' | 'nickname' | 'username'>;

/** "First Last", else the nickname, else the username. Empty for an unknown user. */
export const personName = (u?: Person) => {
    if (!u) {
        return '';
    }
    return (!getFullName(u as UserModel) && u.nickname) || displayUsername(u as UserModel, undefined, Preferences.DISPLAY_PREFER_FULL_NAME, false);
};

/** "Sara El Amin" -> "Sara A."; a one-word name stays as it is. */
export const shortName = (name: string) => {
    const [first, ...rest] = name.trim().split(/\s+/);
    const last = rest[rest.length - 1];
    return last ? `${first} ${last[0].toUpperCase()}.` : first;
};

/** Distinct senders (in the order given) as short names: all of them up to max + 1, else max and a count. */
export const fromSummary = (names: string[], max = 2) => {
    const all = [...new Set(names.filter(Boolean))];
    const shown = all.length > max + 1 ? all.slice(0, max) : all;
    return {all, shown: shown.map(shortName), others: all.length - shown.length};
};

const MENTION = /@([a-z0-9][a-z0-9._-]*[a-z0-9_]|[a-z0-9])/gi;

/** The usernames a text @-mentions, lower case. */
export const mentionsIn = (text: string) => [...text.matchAll(MENTION)].map((m) => m[1].toLowerCase());

/** "@alice" -> "@Alice Smith" for each known user; unknown names and @here / @channel stay. */
export const withNames = (text: string, byUsername: Map<string, Person>) => text.replace(MENTION, (m, name: string) => {
    const u = byUsername.get(name.toLowerCase());
    return u ? `@${personName(u)}` : m;
});

/** The users a set of texts mentions, keyed by lower-case username. */
export async function mentionedUsers(database: Database, texts: string[]) {
    const names = [...new Set(texts.flatMap(mentionsIn))];
    const users = names.length ? await database.get<UserModel>(USER).query(Q.where('username', Q.oneOf(names))).fetch() : [];
    return new Map<string, Person>(users.map((u) => [u.username.toLowerCase(), u]));
}

/**
 * Names for channels: a DM is the other person, a group its people (comma-separated), by personName.
 * Other channels, and DMs or groups whose people are not on the device yet, keep display_name.
 */
export async function channelNames(database: Database, channels: ChannelModel[], me: string) {
    const out = new Map<string, string>();
    const dmOther = new Map<string, string>();
    const gmIds: string[] = [];
    for (const c of channels) {
        out.set(c.id, c.displayName || c.name);
        if (c.type === General.DM_CHANNEL) {
            dmOther.set(c.id, getUserIdFromChannelName(me, c.name));
        } else if (c.type === General.GM_CHANNEL) {
            gmIds.push(c.id);
        }
    }
    const members = gmIds.length ? await database.get<ChannelMembershipModel>(CHANNEL_MEMBERSHIP).query(Q.where('channel_id', Q.oneOf(gmIds))).fetch() : [];
    const ids = [...new Set([...dmOther.values(), ...members.map((m) => m.userId)])];
    if (!ids.length) {
        return out;
    }
    const users = new Map((await database.get<UserModel>(USER).query(Q.where('id', Q.oneOf(ids))).fetch()).map((u) => [u.id, u]));
    for (const [channelId, userId] of dmOther) {
        const name = personName(users.get(userId));
        if (name) {
            out.set(channelId, name);
        }
    }
    const gm = new Map<string, string[]>(); // '' = a member not on the device yet
    for (const m of members) {
        if (m.userId !== me) {
            gm.set(m.channelId, [...(gm.get(m.channelId) ?? []), personName(users.get(m.userId))]);
        }
    }
    for (const [channelId, names] of gm) {
        if (names.every(Boolean)) {
            out.set(channelId, names.sort((a, b) => a.localeCompare(b)).join(', '));
        }
    }
    return out;
}
