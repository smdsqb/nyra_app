/**
 * Owner Share — THE hub that turns Dad's phone into Nyra's home base.
 * Three responsibilities, all explicitly permitted:
 *   1. Contacts — pick from the phone's address book, mirror to Nyra + family list.
 *   2. WiFi allowance — hand Nyra a network + password (secure storage only on this phone).
 *   3. Live location — foreground location shared to Nyra (direct link) and family
 *      (as events in the family feed) while the toggle is on.
 * Graceful on desktop/web: contacts unavailable in browsers → honest message.
 */

import React, { useEffect, useRef, useState } from "react";
import { Platform, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import * as Contacts from "expo-contacts";
import * as Location from "expo-location";
import { MiniMap } from "../../components/MiniMap";
import { useApp } from "../../store/app";
import { useContacts, useNotify, usePostEvent } from "../../api/hooks";
import { makeClient } from "../../api/client";
import { prettyPhone, toE164 } from "../../logic/phone";
import { Banner, Button, Card, Field, Input, Screen, SectionTitle, SettingRow, Text } from "../../theme/ui";
import { space } from "../../theme/tokens";
import type { Contact } from "../../api/types";

const SHARE_INTERVAL_MS = 15000; // every 15 s while the toggle is on

export function OwnerShareScreen() {
  const app = useApp();
  const { data: familyList, refetch, isFetching } = useContacts(app.baseUrl);
  const postEvent = usePostEvent(app.baseUrl);
  const notify = useNotify(app.baseUrl);

  // ---- contacts from the phone ----
  const [phoneContacts, setPhoneContacts] = useState<Array<{ id: string; name: string; phone: string | null }>>([]);
  const [contactsState, setContactsState] = useState<"idle" | "granted" | "denied" | "unsupported" | "empty">("idle");
  const [shared, setShared] = useState<Array<{ id: string; name: string; relation: string; phone: string | null; fromPhone: boolean }>>([]);
  const [manualName, setManualName] = useState("");
  const [manualPhone, setManualPhone] = useState("");

  useEffect(() => {
    (async () => {
      const stored = await app.getSharedContacts();
      if (stored) setShared(stored);
      if (Platform.OS === "web") {
        setContactsState("unsupported");
        return;
      }
      try {
        const perm = await Contacts.getPermissionsAsync();
        if (!perm.granted) {
          setContactsState(perm.canAskAgain ? "idle" : "denied");
          return;
        }
        await loadPhoneContacts();
      } catch {
        setContactsState("unsupported");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadPhoneContacts = async () => {
    const book = await Contacts.getContactsAsync({
      fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers],
    });
    if (book.data.length === 0) {
      setContactsState("empty");
      return;
    }
    setPhoneContacts(
      book.data.slice(0, 40).map((c) => ({
        id: c.id,
        name: c.name ?? "Unnamed",
        phone: c.phoneNumbers?.[0]?.number ?? null,
      })),
    );
    setContactsState("granted");
  };

  const persistShared = async (next: typeof shared) => {
    setShared(next);
    await app.setSharedContacts(next);
    // Mirror to Nyra's brain — this becomes the family fan-out list everywhere.
    const payload: Array<Omit<Contact, "id"> & { id?: string }> = next.map((c) => ({
      ...(c.id.startsWith("c_") ? { id: c.id } : {}),
      name: c.name,
      relation: c.relation,
      phone: c.phone,
    }));
    try {
      await makeClient(app.baseUrl).replaceContacts(payload);
    } catch {
      // mirror failure is non-fatal; the local link still holds the list
    }
  };

  const addToShared = async (name: string, phone: string | null, fromPhone: boolean) => {
    const e164 = phone ? toE164(phone) : null;
    await persistShared([
      ...shared.filter((s) => s.name !== name),
      { id: `c_${Date.now()}_${Math.floor(Math.random() * 9999)}`, name, relation: guessRelation(name), phone: e164, fromPhone },
    ]);
  };

  // ---- wifi allowance ----
  const [wifi, setWifiState] = useState<Awaited<ReturnType<typeof app.getWifi>>>(null);
  const [ssid, setSsid] = useState("");
  const [pass, setPass] = useState("");
  const [showPass, setShowPass] = useState(false);

  useEffect(() => {
    (async () => {
      const w = await app.getWifi();
      if (w) {
        setWifiState(w);
        setSsid(w.ssid);
        setPass(w.password);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveWifi = async (allow: boolean, metered = false) => {
    const next = { ssid: ssid.trim(), password: pass, allow, metered, savedAt: new Date().toISOString() };
    setWifiState(next);
    await app.setWifi(next);
    // Tell Nyra (device contract: client-side evidence log) — password NEVER leaves this phone.
    await postEvent.mutateAsync({
      type: "wifi_allowance",
      severity: "info",
      message: allow
        ? `Dad's phone shared Wi‑Fi "${next.ssid}" with Nyra (${metered ? "metered" : "unmetered"}).`
        : `Dad's phone paused Nyra's Wi‑Fi allowance for "${next.ssid}".`,
      data: { ssid: next.ssid, allow, metered, simulated: true },
    });
  };

  // ---- live location ----
  const [locOn, setLocOn] = useState(false);
  const [loc, setLoc] = useState<{ lat: number; lng: number; at: number; accuracy?: number } | null>(null);
  const [locError, setLocError] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const locRef = useRef<{ lat: number; lng: number } | null>(null);
  locRef.current = loc ? { lat: loc.lat, lng: loc.lng } : null;

  const tick = async () => {
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude, at: Date.now(), accuracy: pos.coords.accuracy ?? undefined });
      // Family sees it through the same feed (type info + data.lat/lng) — contract-legal.
      await makeClient(app.baseUrl).notify({
        type: "info",
        title: "Location share",
        message: `Dad's phone shared his location — around ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}.`,
        data: { lat: pos.coords.latitude, lng: pos.coords.longitude, label: "Live from Dad's phone", simulated: true },
      });
    } catch {
      setLocError("Couldn't get a location fix just now — will keep trying while sharing is on.");
    }
  };

  const toggleLocation = async (v: boolean) => {
    if (!v) {
      setLocOn(false);
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      await postEvent.mutateAsync({
        type: "location_sharing",
        message: "Dad's phone stopped sharing live location.",
        data: { simulated: true },
      });
      return;
    }
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setLocError("Location permission is off — allow it in Settings to share with Nyra.");
        return;
      }
      setLocError("");
      setLocOn(true);
      await tick();
      timer.current = setInterval(tick, SHARE_INTERVAL_MS);
    } catch {
      setLocError("This device can't provide location right now.");
    }
  };

  useEffect(() => {
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  const lastSharedAgo = loc ? Math.max(0, Math.round((Date.now() - loc.at) / 1000)) : null;

  return (
    <Screen title="Share with Nyra" subtitle="Dad's phone gives her the essentials — nothing more.">
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isFetching} onRefresh={() => void refetch()} />}
      >
        <Banner tone="info">
          Everything here belongs to this phone. Family phones never see it — they only
          receive the alerts Nyra chooses to send.
        </Banner>

        <SectionTitle>Family &amp; emergency contacts</SectionTitle>
        {contactsState === "unsupported" ? (
          <Banner tone="warn">
            The address book isn't available on this device (desktop/web build). Add contacts
            manually below — they sync to Nyra and the family list the same way.
          </Banner>
        ) : contactsState === "denied" ? (
          <Banner tone="warn">
            Contacts permission is off. Allow it to let Dad pick who Nyra calls — or add
            them manually below.
          </Banner>
        ) : null}
        {contactsState === "granted" ? (
          <Card>
            <Text variant="bodyStrong">From Dad's phone ({phoneContacts.length} shown)</Text>
            <View style={{ marginTop: space.sm }}>
              {phoneContacts.slice(0, 8).map((c) => (
                <View key={c.id} style={s.contactRow}>
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong">{c.name}</Text>
                    <Text variant="caption">{c.phone ? prettyPhone(toE164(c.phone)) : "no number"}</Text>
                  </View>
                  <Button
                    label={shared.some((s) => s.name === c.name) ? "Shared ✓" : "Share"}
                    kind="soft"
                    onPress={() => addToShared(c.name, c.phone, true)}
                  />
                </View>
              ))}
            </View>
            <Button
              label={contactsState === "granted" ? "Allow contacts again" : "Allow contacts"}
              kind="ghost"
              onPress={loadPhoneContacts}
            />
          </Card>
        ) : null}

        <Card>
          <Text variant="bodyStrong">Who Nyra can call ({shared.length})</Text>
          {shared.length === 0 ? (
            <Text variant="caption" style={{ marginTop: space.xs }}>
              Nobody shared yet. Start with family — Maya first is a good order.
            </Text>
          ) : (
            shared.map((c, i) => (
              <View key={c.id} style={s.contactRow}>
                <Text variant="body" style={{ width: 22 }}>
                  {i + 1}.
                </Text>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">{c.name}</Text>
                  <Text variant="caption">{c.phone ? prettyPhone(c.phone) : "no number yet"}</Text>
                </View>
                <Button label="Remove" kind="ghost" onPress={() => persistShared(shared.filter((x) => x.id !== c.id))} />
              </View>
            ))
          )}
        </Card>

        <Card>
          <Text variant="bodyStrong">Add manually</Text>
          <View style={{ marginTop: space.md }}>
            <Input value={manualName} onChangeText={setManualName} placeholder="Name (e.g. Priya)" />
          </View>
          <View style={{ marginTop: space.sm }}>
            <Input value={manualPhone} onChangeText={setManualPhone} placeholder="+91 98765 43210" keyboardType="phone-pad" />
          </View>
          <Button
            label="Add &amp; share"
            kind="soft"
            disabled={!manualName.trim()}
            onPress={() => {
              addToShared(manualName.trim(), manualPhone.trim() || null, false);
              setManualName("");
              setManualPhone("");
            }}
          />
        </Card>

        <SectionTitle>Wi‑Fi allowance</SectionTitle>
        <Card>
          <Field label="Network name (SSID)" hint="The home Wi‑Fi Nyra may use.">
            <Input value={ssid} onChangeText={setSsid} placeholder="Home_2.4G" autoCapitalize="none" />
          </Field>
          <Field label="Password" hint="Stays on this phone, always. Nyra uses it, never stores it in the cloud.">
            <Input
              value={pass}
              onChangeText={setPass}
              placeholder="Wi‑Fi password"
              secureTextEntry={!showPass}
              autoCapitalize="none"
            />
            <Button label={showPass ? "Hide password" : "Show password"} kind="ghost" onPress={() => setShowPass(!showPass)} />
          </Field>
          {wifi ? (
            <>
              <SettingRow
                icon={"🟩"}
                label={`Allow Nyra to use "${wifi.ssid || "—"}"`}
                sub={wifi.metered ? "Metered — she'll keep data use small." : "Unmetered — she can use maps and voice freely."}
                value={wifi.allow}
                onToggle={(v) => saveWifi(v, wifi.metered)}
              />
              <SettingRow
                icon={"💰"}
                label="This network is metered"
                sub="Tell her to go easy on data (mobile hotspot, capped plan)."
                value={wifi.metered}
                onToggle={(v) => saveWifi(wifi.allow, v)}
              />
            </>
          ) : null}
          <Button
            label={wifi ? "Update Wi‑Fi for Nyra" : "Give this Wi‑Fi to Nyra"}
            disabled={!ssid.trim() || !pass}
            loading={postEvent.isPending}
            onPress={() => saveWifi(true, wifi?.metered ?? false)}
          />
          {wifi ? (
            <Text variant="caption" style={{ marginTop: space.xs }}>
              Saved {new Date(wifi.savedAt).toLocaleString()} · password masked and stored only on this phone.
            </Text>
          ) : null}
        </Card>

        <SectionTitle>Live location</SectionTitle>
        <Card>
          <SettingRow
            icon={"📍"}
            label="Share Dad's location"
            sub={locOn ? "On — Nyra sees him live; family gets a share every 15 s." : "Off. Nyra asks him, politely, when she needs to know."}
            value={locOn}
            onToggle={(v) => toggleLocation(v)}
          />
          {locError ? <Banner tone="warn">{locError}</Banner> : null}
          {loc ? (
            <>
              <Text variant="caption" style={{ marginTop: space.sm }}>
                {`Last shared ${lastSharedAgo}s ago · ${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}${loc.accuracy ? ` (±${Math.round(loc.accuracy)}m)` : ""}`}
              </Text>
              <View style={{ marginTop: space.md }}>
                <MiniMap lat={loc.lat} lng={loc.lng} label="Live from Dad's phone" height={150} />
              </View>
            </>
          ) : (
            <Text variant="caption" style={{ marginTop: space.sm }}>
              Not sharing yet. When on, Nyra sees the same place the family does.
            </Text>
          )}
          <Text variant="caption" style={{ marginTop: space.sm }}>
            Shares arrive in the family feed as "Location share" cards — that's the
            contract the backend speaks today; no new endpoint needed.
          </Text>
        </Card>

        {notify.error ? <Banner tone="warn">{notify.error.message}</Banner> : null}
        <View style={{ height: space.xxl }} />
      </ScrollView>
    </Screen>
  );
}

function guessRelation(name: string): string {
  const n = name.toLowerCase();
  if (n.startsWith("maya")) return "daughter";
  if (n.startsWith("arjun")) return "son";
  if (n.startsWith("priya")) return "daughter";
  return "family";
}

const s = StyleSheet.create({ contactRow: { flexDirection: "row", alignItems: "center", paddingVertical: 6 } });
