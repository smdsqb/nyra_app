/**
 * Add / edit a family member, with optional import from the phone's
 * contacts. Edits and removals compose through the documented
 * {replace:true} flag — the brain has no per-contact DELETE.
 */

import * as ExpoContacts from "expo-contacts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, ScrollView, Text, useColorScheme, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";

import { Button, Card, Chip, ConfirmSheet, Field, InlineNotice, ListRow, SectionHeader, Subtitle, Title } from "@/components/ui";
import { contactsApi } from "@/lib/api";
import { ApiError, NetworkError } from "@/lib/brain";
import { useAuth } from "@/lib/auth";
import { palette, spacing, type } from "@/lib/theme";
import type { Contact } from "@/lib/types";

const RELATIONS = ["family", "mother", "father", "daughter", "son", "granddaughter", "grandson", "friend", "neighbour", "caretaker"];

interface PickedPerson {
  name: string;
  phone: string | null;
}

export default function ContactModal() {
  const dark = useColorScheme() === "dark";
  const p = dark ? palette.dark : palette.light;
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = typeof params.id === "string" ? params.id : undefined;
  const { token } = useAuth();
  const qc = useQueryClient();

  const contacts = useQuery({
    queryKey: ["contacts"],
    queryFn: () => contactsApi.list(token ?? ""),
    enabled: !!editingId,
  });
  const existing = editingId ? contacts.data?.contacts.find((c) => c.id === editingId) : undefined;

  const [name, setName] = useState("");
  const [relation, setRelation] = useState("family");
  const [phone, setPhone] = useState("");
  const [initialized, setInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [phonePeople, setPhonePeople] = useState<PickedPerson[] | null>(null);
  const [pickerNote, setPickerNote] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  if (existing && !initialized) {
    setName(existing.name);
    setRelation(existing.relation);
    setPhone(existing.phone ?? "");
    setInitialized(true);
  }

  function describe(err: unknown): string {
    if (err instanceof ApiError) return err.message;
    if (err instanceof NetworkError) return "Cannot reach Nyra right now. Nothing was changed.";
    return "Something did not go through. Try again in a moment.";
  }

  /** Rewrite the whole list through the documented replace flag. */
  async function replaceList(next: Contact[]) {
    await contactsApi.replaceAll(token ?? "", next.map((c) => ({ name: c.name, relation: c.relation, phone: c.phone })));
  }

  const saveNew = useMutation({
    mutationFn: () =>
      contactsApi.add(token ?? "", {
        name: name.trim(),
        relation: relation.trim() || "family",
        phone: phone.trim() ? phone.trim() : null,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["contacts"] });
      router.back();
    },
    onError: (err) => setError(describe(err)),
  });

  const saveEdit = useMutation({
    mutationFn: async () => {
      if (!existing) return;
      const list = (contacts.data?.contacts ?? []).map((c) =>
        c.id === existing.id
          ? { ...c, name: name.trim(), relation: relation.trim() || "family", phone: phone.trim() ? phone.trim() : null }
          : c,
      );
      await replaceList(list);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["contacts"] });
      router.back();
    },
    onError: (err) => setError(describe(err)),
  });

  const remove = useMutation({
    mutationFn: async () => {
      if (!existing) return;
      const list = (contacts.data?.contacts ?? []).filter((c) => c.id !== existing.id);
      await replaceList(list);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["contacts"] });
      router.back();
    },
    onError: (err) => setError(describe(err)),
  });

  async function openPhoneContacts() {
    setPickerNote(null);
    try {
      const perms = await ExpoContacts.requestPermissionsAsync();
      if (!perms.granted) {
        setPickerNote("Contact access was declined. You can still type the details by hand.");
        return;
      }
      const page = await ExpoContacts.Contact.getAllDetails(
        [ExpoContacts.ContactField.GIVEN_NAME, ExpoContacts.ContactField.PHONES],
        { sortOrder: ExpoContacts.ContactsSortOrder.GivenName, limit: 200 },
      );
      const people: PickedPerson[] = [];
      for (const person of page) {
        const label = person.givenName ?? "";
        const number = person.phones?.[0]?.number ?? null;
        if (label) people.push({ name: label, phone: number });
      }
      if (people.length === 0) {
        setPickerNote("No contacts with names were found on this phone.");
        return;
      }
      setPhonePeople(people);
      setPickerOpen(true);
    } catch {
      setPickerNote("Contacts are not available here (this can happen on the web preview). Type the details instead.");
    }
  }

  function onPick(person: PickedPerson) {
    setName(person.name);
    if (person.phone) setPhone(person.phone);
    setPickerOpen(false);
  }

  function validate(): boolean {
    const fe: Record<string, string> = {};
    if (!name.trim()) fe.name = "A name is required.";
    if (phone.trim() && !/^\+?[0-9\s-]{7,16}$/.test(phone.trim())) {
      fe.phone = "That number does not look right. Use digits, spaces or dashes, or + for country code.";
    }
    setFieldErrors(fe);
    return Object.keys(fe).length === 0;
  }

  function onSave() {
    setError(null);
    if (!validate()) return;
    if (editingId) saveEdit.mutate();
    else saveNew.mutate();
  }

  function onRemove() {
    if (!editingId) return;
    setConfirming(true);
  }

  const busy = saveNew.isPending || saveEdit.isPending || remove.isPending;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.huge, gap: spacing.l }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.m }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={() => router.back()}
            hitSlop={10}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: p.gray,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Ionicons name="close" size={22} color={p.text} />
          </Pressable>
          <Title text={editingId ? "Edit family member" : "Add family member"} dark={dark} />
        </View>
        <Subtitle dark={dark} text="This is who Nyra reaches when something happens. The order on the Family page is the calling order." />

        <Field
          dark={dark}
          label="Name"
          value={name}
          onChangeText={setName}
          placeholder="Who Nyra should call"
          autoCapitalize="words"
          error={fieldErrors.name || null}
        />
        <Field
          dark={dark}
          label="Relation"
          hint="For example daughter, son, friend, caretaker."
          value={relation}
          onChangeText={setRelation}
          placeholder="family"
          autoCapitalize="none"
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.s }}>
          {RELATIONS.map((r) => (
            <Chip key={r} dark={dark} label={r} selected={relation === r} onToggle={() => setRelation(r)} />
          ))}
        </View>
        <Field
          dark={dark}
          label="Phone (optional)"
          hint="International format with country code, for example +91 98765 43210."
          value={phone}
          onChangeText={setPhone}
          placeholder="+91 98765 43210"
          keyboardType="phone-pad"
          error={fieldErrors.phone || null}
        />

        {!editingId ? (
          <Button dark={dark} label="Let Nyra access your contacts" variant="secondary" icon="person" onPress={() => void openPhoneContacts()} />
        ) : null}
        {pickerNote ? <InlineNotice dark={dark} message={pickerNote} /> : null}

        {pickerOpen && phonePeople ? (
          <View style={{ gap: spacing.s }}>
            <SectionHeader text="From this phone" dark={dark} />
            <Card dark={dark} style={{ maxHeight: 320, paddingVertical: spacing.m }}>
              <ScrollView style={{ maxHeight: 280 }}>
                {phonePeople.map((person, i) => (
                  <ListRow
                    key={`${person.name}-${i}`}
                    dark={dark}
                    title={person.name}
                    detail={person.phone ?? "no number"}
                    onPress={() => onPick(person)}
                  />
                ))}
              </ScrollView>
            </Card>
          </View>
        ) : null}

        {error ? <InlineNotice dark={dark} tone="warn" message={error} /> : null}

        <Button dark={dark} label={editingId ? "Save changes" : "Add to family"} onPress={onSave} loading={busy} />
        {editingId ? (
          <Button dark={dark} label="Remove family member" variant="quietDanger" onPress={onRemove} disabled={busy} />
        ) : null}

        <ConfirmSheet
          dark={dark}
          visible={confirming}
          title="Remove this family member"
          body="Nyra will no longer call or message them in an emergency."
          confirmLabel="Remove"
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            remove.mutate();
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
