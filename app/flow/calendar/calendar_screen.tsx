// Copyright (c) 2015-present Mattermost, Inc. All Rights Reserved.
// See LICENSE.txt for license information.

import DateTimePicker from '@react-native-community/datetimepicker';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {defineMessages, useIntl} from 'react-intl';
import {FlatList, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent} from 'react-native';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {scheduleOnRN} from 'react-native-worklets';

import {usePalette, type Palette} from '../perch/palette';
import {Btn, BtnRow, Kv, Pop, useToast, useUi} from '../perch/ui';
import {Rsvp, whenOf} from '../today/invites';
import Sym from '../today/sym';

import {dayOffset, dayStart, eventsOn, type CalEvent} from './events';
import {connectGoogle, disconnectGoogle, isConfigured, moveEvent} from './google_store';
import {useCalendar} from './use_calendar';

// The week strip: Monday first, 8 weeks back to 30 weeks ahead of this week.
const WEEKS_BACK = 8;
const WEEKS = 38;
const mondayOffset = () => -((new Date().getDay() + 6) % 7); // this week's Monday, as a day offset
const weekOf = (offset: number) => Math.floor((offset - mondayOffset()) / 7) + WEEKS_BACK;
const WD = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const messages = defineMessages({
    changeTime: {id: 'flow.calendar.change_time', defaultMessage: 'Change time'},
    save: {id: 'flow.calendar.save_time', defaultMessage: 'Save'},
    cancel: {id: 'flow.calendar.cancel', defaultMessage: 'Cancel'},
    moved: {id: 'flow.calendar.moved', defaultMessage: 'Moved. Guests were told.'},
    moveFailed: {id: 'flow.calendar.move_failed', defaultMessage: 'Could not change the time. Try again.'},
    sendsUpdates: {id: 'flow.calendar.sends_updates', defaultMessage: 'Guests get an update from Google Calendar. The length stays the same.'},
});

const getStyles = (p: Palette) => StyleSheet.create({
    calh: {flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 20, paddingRight: 16, paddingTop: 14, paddingBottom: 6},
    calmo: {flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, flexShrink: 1},
    calmoText: {fontSize: 30, fontWeight: '700', letterSpacing: -1, color: p.text},
    year: {color: p.faint, fontWeight: '500'},
    todaybtn: {marginLeft: 'auto', height: 36, paddingHorizontal: 16, borderRadius: 18, backgroundColor: p.greenTint, alignItems: 'center', justifyContent: 'center'},
    todaybtnText: {color: p.green, fontWeight: '600', fontSize: 15},
    menu: {width: 36, height: 36, borderRadius: 18, backgroundColor: p.card2, alignItems: 'center', justifyContent: 'center'},
    strip: {flexGrow: 0, borderBottomWidth: 1, borderBottomColor: p.line},
    wk: {flexDirection: 'row', paddingHorizontal: 10, paddingTop: 4, paddingBottom: 10},
    dd: {flex: 1, alignItems: 'center', gap: 4, paddingVertical: 4},
    wd: {fontSize: 12, fontWeight: '600', color: p.faint},
    dn: {width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center'},
    dnText: {fontSize: 17, fontWeight: '600', color: p.text},
    past: {color: p.faint, fontWeight: '500'},
    today: {color: p.green, fontWeight: '800'},
    sel: {backgroundColor: p.teal},
    selText: {color: p.onTeal},
    dt: {width: 5, height: 5, borderRadius: 3},
    connect: {marginHorizontal: 20, marginTop: 12, marginBottom: 4, padding: 16, borderRadius: 14, backgroundColor: p.greenTint2},
    connectT: {fontSize: 15, fontWeight: '600', color: p.green},
    connectS: {fontSize: 13.5, color: p.dim, marginTop: 4, lineHeight: 19},
    invrow: {flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 20, marginTop: 8, marginBottom: 4, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 14, backgroundColor: p.greenTint2},
    invDot: {width: 8, height: 8, borderRadius: 4, backgroundColor: p.green},
    invText: {flex: 1, color: p.green, fontWeight: '600', fontSize: 15},
    dayh: {paddingHorizontal: 20, paddingTop: 22, paddingBottom: 6, fontSize: 14, fontWeight: '700', color: p.text, borderBottomWidth: 1, borderBottomColor: p.line},
    dayhS: {color: p.faint, fontWeight: '500'},
    ev: {flexDirection: 'row', gap: 14, paddingVertical: 13, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: p.line, alignItems: 'flex-start'},
    evInv: {backgroundColor: p.greenTint2},
    tm: {width: 72, fontSize: 14, fontWeight: '600', color: p.dim},
    evBody: {flex: 1},
    t: {fontSize: 16, fontWeight: '600', color: p.text},
    tInv: {color: p.green},
    tPast: {color: p.faint, fontWeight: '500'},
    s: {fontSize: 13.5, color: p.faint, marginTop: 2},
    free: {flex: 1, fontSize: 15, fontWeight: '500', color: p.green},
    tag: {fontSize: 10, fontWeight: '700', letterSpacing: 0.6, color: p.dim},
    mhead: {flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6},
    mtitle: {flex: 1, fontSize: 20, fontWeight: '700', letterSpacing: -0.4, color: p.text, marginLeft: 4},
    mstep: {width: 40, height: 36, borderRadius: 18, backgroundColor: p.card2, alignItems: 'center', justifyContent: 'center'},
    mwd: {flexDirection: 'row', paddingHorizontal: 10, paddingTop: 14, paddingBottom: 6},
    mwdText: {flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700', color: p.faint},
    mgrid: {flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10},
    md: {width: `${100 / 7}%`, alignItems: 'center', gap: 3, paddingVertical: 4},
    mdn: {width: 42, height: 42, borderRadius: 21},
});

/** Calendar: the week strip, the day's agenda (swipe between days), the month view, and the Google connection. */
export default function CalendarScreen() {
    const intl = useIntl();
    const p = usePalette();
    const {ui} = useUi();
    const styles = useMemo(() => getStyles(p), [p]);
    const insets = useSafeAreaInsets();
    const {width} = useWindowDimensions();
    const [sel, setSel] = useState(0); // selected day, as an offset from today
    const [stripWeek, setStripWeek] = useState(weekOf(0));
    const [invOpen, setInvOpen] = useState(false);
    const [open, setOpen] = useState<CalEvent | undefined>();
    const [moveTo, setMoveTo] = useState<Date | undefined>(); // the new start while Change time is open
    const [busy, setBusy] = useState(false);
    const [menu, setMenu] = useState(false);
    const [month, setMonth] = useState<number | undefined>(); // month view: months from this month
    const strip = useRef<FlatList<number>>(null);
    const {toast, show} = useToast(insets.bottom + 92);
    const cal = useCalendar(dayStart(sel - 14), dayStart(sel + 28));

    const pick = useCallback((o: number) => {
        setSel(o);
        const w = weekOf(o);
        if (w >= 0 && w < WEEKS) {
            setStripWeek(w);
            strip.current?.scrollToIndex({index: w, animated: true});
        }
    }, []);

    useEffect(() => {
        if (open && !cal.events.some((e) => e.id === open.id)) {
            setOpen(undefined); // the event went away (disconnect, refetch)
        }
    }, [cal.events, open]);

    useEffect(() => setMoveTo(undefined), [open?.id]);

    const saveMove = async () => {
        if (!open || !moveTo) {
            return;
        }
        setBusy(true);
        const err = await moveEvent(open, moveTo.getTime());
        setBusy(false);
        setOpen(undefined);
        show(intl.formatMessage(err ? messages.moveFailed : messages.moved));
    };

    const labelDate = new Date(dayStart(mondayOffset() + ((stripWeek - WEEKS_BACK) * 7) + 3));
    const invites = cal.events.filter((e) => e.invite && dayOffset(e.end) >= 0);
    const items = eventsOn(cal.events, sel);
    const now = Date.now();
    const time = (ms: number) => intl.formatTime(ms, {hour: 'numeric', minute: '2-digit'});
    const dotOf = (o: number) => {
        const on = eventsOn(cal.events, o);
        if (on.some((e) => e.invite)) {
            return p.green;
        }
        return on.length ? p.line2 : 'transparent';
    };

    const swipe = Gesture.Pan().
        activeOffsetX([-20, 20]).
        failOffsetY([-12, 12]).
        onEnd((e) => {
            if (Math.abs(e.translationX) > 60) {
                scheduleOnRN(pick, sel + (e.translationX < 0 ? 1 : -1));
            }
        });

    const connect = async () => {
        if (!isConfigured()) {
            show(intl.formatMessage({id: 'flow.calendar.not_configured', defaultMessage: 'Google sign-in is not configured yet.'}));
            return;
        }
        if (await connectGoogle()) {
            show(intl.formatMessage({id: 'flow.calendar.connect_failed', defaultMessage: 'Could not connect Google Calendar.'}));
        }
    };

    const rel: Record<number, string> = {[-1]: 'Yesterday', 0: 'Today', 1: 'Tomorrow'};
    const dayName = intl.formatDate(dayStart(sel), {weekday: 'long', day: 'numeric', month: 'long'});

    const dayCell = (o: number, label: string | number, big?: boolean) => {
        const isSel = o === sel;
        return (
            <>
                <View style={[styles.dn, big && styles.mdn, isSel && styles.sel]}>
                    <Text style={[styles.dnText, o < 0 && styles.past, o === 0 && styles.today, isSel && styles.selText]}>{label}</Text>
                </View>
                <View style={[styles.dt, {backgroundColor: dotOf(o)}]}/>
            </>
        );
    };

    const week = ({item: w}: {item: number}) => {
        const monday = mondayOffset() + ((w - WEEKS_BACK) * 7);
        return (
            <View style={[styles.wk, {width}]}>
                {WD.map((wd, k) => {
                    const o = monday + k;
                    const d = new Date(dayStart(o));
                    return (
                        <Pressable
                            key={o}
                            style={styles.dd}
                            onPress={() => pick(o)}
                            accessibilityRole='button'
                            accessibilityLabel={intl.formatDate(d, {weekday: 'long', day: 'numeric', month: 'long'})}
                        >
                            <Text style={styles.wd}>{wd}</Text>
                            {dayCell(o, d.getDate())}
                        </Pressable>
                    );
                })}
            </View>
        );
    };

    const onStripEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => setStripWeek(Math.round(e.nativeEvent.contentOffset.x / width));

    let monthView = null;
    if (month !== undefined) {
        const first = new Date();
        first.setDate(1);
        first.setMonth(first.getMonth() + month);
        const lead = (first.getDay() + 6) % 7;
        const n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
        const cells = [
            ...Array.from({length: lead}, (_, k) => (
                <View
                    key={`l${k}`}
                    style={styles.md}
                />
            )),
            ...Array.from({length: n}, (_, i) => {
                const o = dayOffset(new Date(first.getFullYear(), first.getMonth(), i + 1).getTime());
                return (
                    <Pressable
                        key={`d${i}`}
                        style={styles.md}
                        onPress={() => {
                            setMonth(undefined);
                            pick(o);
                        }}
                        accessibilityRole='button'
                    >
                        {dayCell(o, i + 1, true)}
                    </Pressable>
                );
            }),
        ];
        const step = (k: number, sf: 'chevron.left' | 'chevron.right', label: string) => (
            <Pressable
                style={styles.mstep}
                onPress={() => setMonth((m) => (m ?? 0) + k)}
                accessibilityRole='button'
                accessibilityLabel={label}
            >
                <Sym
                    sf={sf}
                    icon={k < 0 ? 'chevron-left' : 'chevron-right'}
                    size={16}
                    weight='semibold'
                    color={p.dim}
                />
            </Pressable>
        );
        monthView = (
            <View style={{flex: 1, backgroundColor: p.canvas, paddingTop: insets.top}}>
                <View style={styles.mhead}>
                    <Pressable
                        style={styles.mstep}
                        onPress={() => setMonth(undefined)}
                        accessibilityRole='button'
                        accessibilityLabel='Close'
                    >
                        <Sym
                            sf='xmark'
                            icon='close'
                            size={16}
                            weight='semibold'
                            color={p.dim}
                        />
                    </Pressable>
                    <Text style={styles.mtitle}>
                        {intl.formatDate(first, {month: 'long'})}
                        <Text style={styles.year}>{` ${first.getFullYear()}`}</Text>
                    </Text>
                    {step(-1, 'chevron.left', 'Previous month')}
                    {step(1, 'chevron.right', 'Next month')}
                </View>
                <View style={styles.mwd}>
                    {WD.map((d, i) => (
                        <Text
                            key={String(i)}
                            style={styles.mwdText}
                        >{d}</Text>
                    ))}
                </View>
                <View style={styles.mgrid}>{cells}</View>
                <View style={{paddingHorizontal: 20, marginTop: 16, flexDirection: 'row'}}>
                    <Btn
                        label={intl.formatMessage({id: 'flow.calendar.today', defaultMessage: 'Today'})}
                        onPress={() => {
                            setMonth(undefined);
                            pick(0);
                        }}
                    />
                </View>
            </View>
        );
    }

    return (
        <View
            style={{flex: 1, backgroundColor: p.canvas, paddingTop: insets.top}}
            testID='calendar.screen'
        >
            <View style={styles.calh}>
                <Pressable
                    style={styles.calmo}
                    onPress={() => {
                        const d = new Date(dayStart(sel));
                        const t = new Date();
                        setMonth(((d.getFullYear() - t.getFullYear()) * 12) + (d.getMonth() - t.getMonth()));
                    }}
                    accessibilityRole='button'
                >
                    <Text
                        style={styles.calmoText}
                        numberOfLines={1}
                    >
                        {intl.formatDate(labelDate, {month: 'long'})}
                        <Text style={styles.year}>{` ${labelDate.getFullYear()}`}</Text>
                    </Text>
                    <Sym
                        sf='chevron.down'
                        icon='chevron-down'
                        size={18}
                        weight='semibold'
                        color={p.green}
                    />
                </Pressable>
                <Pressable
                    style={[styles.todaybtn, sel === 0 && {opacity: 0.45}]}
                    onPress={() => pick(0)}
                    accessibilityRole='button'
                >
                    <Text style={styles.todaybtnText}>{intl.formatMessage({id: 'flow.calendar.today', defaultMessage: 'Today'})}</Text>
                </Pressable>
                <Pressable
                    style={styles.menu}
                    onPress={() => setMenu(true)}
                    accessibilityRole='button'
                    accessibilityLabel={intl.formatMessage({id: 'flow.calendar.account', defaultMessage: 'Calendar account'})}
                    testID='calendar.menu'
                >
                    <Sym
                        sf='ellipsis'
                        icon='dots-horizontal'
                        size={18}
                        weight='semibold'
                        color={p.dim}
                    />
                </Pressable>
            </View>

            <FlatList
                ref={strip}
                style={styles.strip}
                data={Array.from({length: WEEKS}, (_, i) => i)}
                keyExtractor={String}
                renderItem={week}
                extraData={[sel, cal.events]}
                horizontal={true}
                pagingEnabled={true}
                showsHorizontalScrollIndicator={false}
                initialScrollIndex={weekOf(0)}
                getItemLayout={(_, i) => ({length: width, offset: width * i, index: i})}
                onMomentumScrollEnd={onStripEnd}
            />

            <GestureDetector gesture={swipe}>
                <ScrollView contentContainerStyle={{paddingBottom: insets.bottom + 180}}>
                    {cal.sample && cal.status !== 'loading' && (
                        <View style={styles.connect}>
                            <Text style={styles.connectT}>{intl.formatMessage({id: 'flow.calendar.connect', defaultMessage: 'Connect Google Calendar'})}</Text>
                            <Text style={styles.connectS}>{intl.formatMessage({id: 'flow.calendar.connect_body', defaultMessage: 'You are seeing sample events. Connect to see your own meetings and invites here and on Today, answer invites and move meetings.'})}</Text>
                            <BtnRow>
                                <Btn
                                    primary={true}
                                    label={intl.formatMessage({id: 'flow.calendar.connect', defaultMessage: 'Connect Google Calendar'})}
                                    onPress={connect}
                                    testID='calendar.connect'
                                />
                            </BtnRow>
                        </View>
                    )}
                    {invites.length > 0 && (
                        <Pressable
                            style={styles.invrow}
                            onPress={() => setInvOpen(!invOpen)}
                            accessibilityRole='button'
                        >
                            <View style={styles.invDot}/>
                            <Text style={styles.invText}>{intl.formatMessage({id: 'flow.calendar.invites', defaultMessage: '{n, plural, one {# invitation} other {# invitations}} waiting on you'}, {n: invites.length})}</Text>
                            <Text style={[styles.invText, {flex: 0, transform: [{rotate: invOpen ? '90deg' : '0deg'}]}]}>{'›'}</Text>
                        </Pressable>
                    )}
                    {invOpen && invites.map((e) => (
                        <Pressable
                            key={`inv:${e.id}`}
                            style={[styles.ev, {marginHorizontal: 20, paddingHorizontal: 4}]}
                            onPress={() => setOpen(e)}
                            accessibilityRole='button'
                        >
                            <View style={[styles.invDot, {marginTop: 7}]}/>
                            <View style={styles.evBody}>
                                <Text style={styles.t}>{e.title}</Text>
                                <Text style={styles.s}>{whenOf(intl, e)}</Text>
                            </View>
                        </Pressable>
                    ))}

                    <Text style={styles.dayh}>
                        {rel[sel] ? <>{rel[sel]}<Text style={styles.dayhS}>{` · ${dayName}`}</Text></> : dayName}
                        {cal.sample && <Text style={styles.tag}>{'   SAMPLE'}</Text>}
                    </Text>
                    {!items.length && (
                        <View style={styles.ev}>
                            <View style={styles.tm}/>
                            <Text style={styles.free}>{intl.formatMessage({id: 'flow.calendar.free_day', defaultMessage: 'Nothing booked. The whole day is yours.'})}</Text>
                        </View>
                    )}
                    {items.map((e) => {
                        const past = e.end < now;
                        return (
                            <Pressable
                                key={e.id}
                                style={[styles.ev, e.invite && styles.evInv]}
                                onPress={() => setOpen(e)}
                                accessibilityRole='button'
                            >
                                <Text style={[styles.tm, past && styles.tPast]}>{e.allDay ? 'All day' : time(e.start)}</Text>
                                <View style={styles.evBody}>
                                    <Text style={[styles.t, e.invite && styles.tInv, past && styles.tPast]}>{e.invite ? `${e.title} · reply needed` : e.title}</Text>
                                    <Text style={styles.s}>{[e.allDay ? '' : `${time(e.start)} to ${time(e.end)}`, e.who].filter(Boolean).join(' · ')}</Text>
                                </View>
                            </Pressable>
                        );
                    })}
                </ScrollView>
            </GestureDetector>

            <Pop
                visible={Boolean(open)}
                onClose={() => setOpen(undefined)}
            >
                {open && (
                    <>
                        <Text style={ui.k}>{(open.invite ? 'INVITATION' : intl.formatDate(open.start, {weekday: 'short', day: 'numeric', month: 'short'})).toUpperCase()}</Text>
                        <Text style={ui.h3}>{open.title}</Text>
                        <Text style={ui.meta}>{whenOf(intl, open)}</Text>
                        <View style={{marginTop: 12}}>
                            {Boolean(open.who) && (
                                <Kv
                                    k='Who'
                                    v={open.who}
                                />
                            )}
                            {Boolean(open.loc) && (
                                <Kv
                                    k='Where'
                                    v={open.loc!}
                                />
                            )}
                        </View>
                        {(open.invite || Boolean(open.rsvp)) && (
                            <Rsvp
                                event={open}
                                onDone={(m) => {
                                    setOpen(undefined);
                                    show(m);
                                }}
                            />
                        )}
                        {moveTo && (
                            <>
                                <DateTimePicker
                                    value={moveTo}
                                    mode='datetime'
                                    display='spinner'
                                    minuteInterval={5}
                                    onChange={(_, d) => d && setMoveTo(d)}
                                />
                                <Text style={ui.meta}>{intl.formatMessage(messages.sendsUpdates)}</Text>
                                <BtnRow>
                                    <Btn
                                        label={intl.formatMessage(messages.cancel)}
                                        onPress={() => setMoveTo(undefined)}
                                    />
                                    <Btn
                                        primary={true}
                                        label={intl.formatMessage(messages.save)}
                                        disabled={busy}
                                        onPress={saveMove}
                                    />
                                </BtnRow>
                            </>
                        )}
                        {!open.invite && !moveTo && (
                            <BtnRow>
                                <Btn
                                    label={intl.formatMessage({id: 'flow.close', defaultMessage: 'Close'})}
                                    onPress={() => setOpen(undefined)}
                                />
                                {open.editable && !open.allDay && !cal.sample && (
                                    <Btn
                                        label={intl.formatMessage(messages.changeTime)}
                                        onPress={() => setMoveTo(new Date(open.start))}
                                    />
                                )}
                                {Boolean(open.link) && !cal.sample && (
                                    <Btn
                                        primary={true}
                                        label={open.loc === 'Google Meet' ? 'Join' : 'Open'}
                                        onPress={() => {
                                            setOpen(undefined);
                                            Linking.openURL(open.link!);
                                        }}
                                    />
                                )}
                            </BtnRow>
                        )}
                    </>
                )}
            </Pop>

            <Pop
                visible={menu}
                onClose={() => setMenu(false)}
            >
                <Text style={ui.k}>{'GOOGLE CALENDAR'}</Text>
                <Text style={ui.h3}>
                    {cal.status === 'on' ? intl.formatMessage({id: 'flow.calendar.connected_as', defaultMessage: 'Connected as {email}'}, {email: cal.email ?? 'your Google account'}) : intl.formatMessage({id: 'flow.calendar.not_connected', defaultMessage: 'Not connected'})}
                </Text>
                <Text style={ui.meta}>{intl.formatMessage({id: 'flow.calendar.read_only', defaultMessage: 'Perch reads your primary calendar. It changes an event only when you answer an invite or change a time.'})}</Text>
                {Boolean(cal.error) && cal.status === 'on' && <Text style={ui.meta}>{intl.formatMessage({id: 'flow.calendar.error', defaultMessage: 'The last refresh failed. It retries when you come back to the app.'})}</Text>}
                <BtnRow>
                    <Btn
                        label={intl.formatMessage({id: 'flow.close', defaultMessage: 'Close'})}
                        onPress={() => setMenu(false)}
                    />
                    {cal.status === 'on' ? (
                        <Btn
                            danger={true}
                            label={intl.formatMessage({id: 'flow.calendar.disconnect', defaultMessage: 'Disconnect'})}
                            onPress={() => {
                                setMenu(false);
                                disconnectGoogle();
                            }}
                            testID='calendar.disconnect'
                        />
                    ) : (
                        <Btn
                            primary={true}
                            label={intl.formatMessage({id: 'flow.calendar.connect_short', defaultMessage: 'Connect'})}
                            onPress={() => {
                                setMenu(false);
                                setTimeout(connect, 350); // after the pop-up's Modal is gone
                            }}
                        />
                    )}
                </BtnRow>
            </Pop>

            <Modal
                visible={month !== undefined}
                animationType='slide'
                onRequestClose={() => setMonth(undefined)}
            >
                {monthView}
            </Modal>
            {toast}
        </View>
    );
}
