/**
 * Contacts — the SOS fan-out list. ORDER = the order Nyra calls/texts in.
 * Reorder with up/down controls (more accessible than drag, works everywhere).
 * Phone numbers validated to E.164 (default +91); null phone = honest
 * "no number yet — she'll simulate this call".
 */

import React, { useState } from "react";
import { Modal, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useContacts, useSaveContacts } from "../../api/hooks";
import { prettyPhone, toE164 } from "../../logic/phone";
import type { Contact } from "../../api/types";
import { Banner, Button, Card, EmptyState, Field, Input, Screen, Text } from "../../theme/ui";
import { space } from "../../theme/tokens";
import { useApp } from "../../store/app";

export function ContactsScreen({ testMode = false }: { testMode?: boolean }) {
  const { baseUrl } = useApp();
  const { data, refetch, isFetching } = useContacts(baseUrl);
  const save = useSaveContacts(baseUrl);
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const [name, setName] = useState("");
  const [relation, setRelation] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");

  const contacts = data?.contacts ?? [];

  const openEdit = (c: Contact) => {
    setEditing(c);
    setName(c.name);
    setRelation(c.relation);
    setPhone(c.phone ?? "");
    setError("");
  };
  const openNew = () => {
    setEditing("new");
    setName("");
    setRelation("");
    setPhone("");
    setError("");
  };

  const submit = async () => {
    const e164 = phone.trim() ? toE164(phone) : null;
    if (phone.trim() && !e164) {
      setError("That number doesn't look right — include the country code or use 10 digits.");
      return;
    }
    if (!name.trim()) {
      setError("A name helps Nyra say who she's calling.");
      return;
    }
    const next: Contact[] =
      editing === "new"
        ? [
            ...contacts,
            {
              id: `c_${Date.now()}`,
              name: name.trim(),
              relation: relation.trim() || "family",
              phone: e164,
            },
          ]
        : contacts.map((c) =>
            c.id === (editing as Contact).id
              ? { ...c, name: name.trim(), relation: relation.trim() || c.relation, phone: e164 }
              : c,
          );
    await save.mutateAsync(next);
    setEditing(null);
  };

  const move = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= contacts.length) return;
    const next = [...contacts];
    const [row] = next.splice(index, 1);
    next.splice(target, 0, row);
    await save.mutateAsync(next); // optimistic — UI never blocks
  };

  return (
    <Screen
      title="Family contacts"
      subtitle="When Nyra detects a fall she calls and texts in this order."
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isFetching} onRefresh={() => void refetch()} />}
      >
        {contacts.length === 0 ? (
          <EmptyState
            icon={"👪"}
            title="No contacts yet"
            body="Add Maya, Arjun, Priya — the people who should be called the moment something happens."
          />
        ) : (
          contacts.map((c, i) => (
            <Card key={c.id}>
              <View style={s.row}>
                <View style={[s.orderBadge, { backgroundColor: "#EFF4FF" }]}>
                  <Text variant="bodyStrong" style={{ color: "#2563EB" }}>
                    {i + 1}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">
                    {c.name} {c.relation ? `· ${c.relation}` : ""}
                  </Text>
                  <Text variant="caption" style={{ marginTop: 2 }}>
                    {c.phone ? prettyPhone(c.phone) : "no number yet — she'll simulate this call"}
                  </Text>
                </View>
                <View style={s.moveCol}>
                  <Button label={"↑"} kind="ghost" onPress={() => move(i, -1)} disabled={i === 0} accessibilityHint={`Move ${c.name} earlier in the call order`} />
                  <Button label={"↓"} kind="ghost" onPress={() => move(i, 1)} disabled={i === contacts.length - 1} accessibilityHint={`Move ${c.name} later in the call order`} />
                </View>
              </View>
              <View style={s.rowBtns}>
                <View style={{ flex: 1 }}>
                  <Button label="Edit" kind="ghost" onPress={() => openEdit(c)} />
                </View>
                <View style={{ width: 8 }} />
                <View style={{ flex: 1 }}>
                  <Button
                    label="Remove"
                    kind="ghost"
                    onPress={async () => {
                      await save.mutateAsync(contacts.filter((x) => x.id !== c.id));
                    }}
                  />
                </View>
              </View>
            </Card>
          ))
        )}

        <Banner tone="info">
          The order above is the order she calls in an emergency. Put the closest person first.
        </Banner>

        <Button label="Add a contact" onPress={openNew} icon="＋" />

        {testMode ? (
          <TestCallCard />
        ) : null}
        <View style={{ height: space.xxl }} />
      </ScrollView>

      <Modal visible={!!editing} animationType="slide" onRequestClose={() => setEditing(null)}>
        <Screen title={editing === "new" ? "Add a contact" : "Edit contact"}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Field label="Name">
              <Input value={name} onChangeText={setName} placeholder="Maya" autoCapitalize="words" />
            </Field>
            <Field label="Relation" hint="How Nyra says them — daughter, son, neighbour">
              <Input value={relation} onChangeText={setRelation} placeholder="daughter" autoCapitalize="words" />
            </Field>
            <Field label="Phone" hint="E.164 with country code, or 10 digits (India assumed). Leave empty to let her simulate.">
              <Input value={phone} onChangeText={setPhone} placeholder="+91 98765 43210" keyboardType="phone-pad" />
            </Field>
            {error ? <Banner tone="warn">{error}</Banner> : null}
            <Button label="Save contact" onPress={submit} loading={save.isPending} />
            <Button label="Cancel" kind="ghost" onPress={() => setEditing(null)} />
            <View style={{ height: space.xxl }} />
          </ScrollView>
        </Screen>
      </Modal>
    </Screen>
  );
}

/** Test-call — POST /api/notify fanout:true, honest about simulated vs real. */
function TestCallCard() {
  const { baseUrl } = useApp();
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { useNotify } = require("../../api/hooks") as typeof import("../../api/hooks");
  const notify = useNotify(baseUrl);
  return (
    <Card>
      <Text variant="bodyStrong">Test the fan-out</Text>
      <Text variant="caption" style={{ marginTop: space.xs }}>
        Sends a harmless test through the same pipeline Nyra uses for falls.
      </Text>
      <Button
        label="Send test call"
        kind="soft"
        loading={notify.isPending}
        onPress={() =>
          notify.mutate({
            type: "info",
            message: "Test from Maya's app — checking the family call chain.",
            fanout: true,
          })
        }
      />
      {notify.data?.alert ? (
        <Banner tone={notify.data.alert.simulated ? "info" : "good"}>
          {notify.data.alert.simulated
            ? "Simulated — the backend has no SMS key yet, so no real call was placed."
            : "Sent — real call/SMS chain triggered."}
        </Banner>
      ) : null}
      {notify.error ? <Banner tone="warn">{notify.error.message}</Banner> : null}
    </Card>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  orderBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginRight: space.md,
  },
  moveCol: { alignItems: "center" },
  rowBtns: { flexDirection: "row", marginTop: space.xs },
});
