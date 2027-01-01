/**
 * Add / edit a dose. The brain's contract (POST /api/schedule, DELETE
 * ?id=) has no PATCH, so editing composes delete + add — stated plainly in
 * the UI. Validation mirrors the brain's own rules and its error strings.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, ScrollView, Text, useColorScheme, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";

import { Button, Chip, ConfirmSheet, Field, InlineNotice, Subtitle, Title } from "@/components/ui";
import { scheduleApi, type ScheduleItemInput } from "@/lib/api";
import { ApiError, NetworkError } from "@/lib/brain";
import { useAuth } from "@/lib/auth";
import { palette, spacing, type } from "@/lib/theme";
import type { DoseTime } from "@/lib/types";

const FORMS = ["tablet", "capsule", "syrup", "drops", "injection"] as const;
const TIMES: { key: DoseTime; label: string }[] = [
  { key: "morning", label: "Morning" },
  { key: "evening", label: "Evening" },
];

interface FormState {
  drugGeneric: string;
  brandAliases: string;
  strengthMg: string;
  form: string;
  times: DoseTime[];
  courseEndDate: string;
}

function describe(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof NetworkError) return "Cannot reach Nyra right now. Nothing was changed.";
  return "Something did not go through. Try again in a moment.";
}

export default function DoseModal() {
  const dark = useColorScheme() === "dark";
  const p = dark ? palette.dark : palette.light;
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = typeof params.id === "string" ? params.id : undefined;
  const { token } = useAuth();
  const qc = useQueryClient();

  const schedule = useQuery({
    queryKey: ["schedule"],
    queryFn: () => scheduleApi.list(token ?? ""),
    enabled: !!editingId,
  });
  const existing = editingId
    ? schedule.data?.schedule.find((s) => s.id === editingId)
    : undefined;

  const [form, setForm] = useState<FormState>({
    drugGeneric: "",
    brandAliases: "",
    strengthMg: "",
    form: "tablet",
    times: [],
    courseEndDate: "",
  });
  const [initialized, setInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);

  if (existing && !initialized) {
    setForm({
      drugGeneric: existing.drugGeneric,
      brandAliases: existing.brandAliases.join(", "),
      strengthMg: String(existing.strengthMg),
      form: existing.form,
      times: [...existing.times],
      courseEndDate: existing.courseEndDate,
    });
    setInitialized(true);
  }

  const save = useMutation({
    mutationFn: async (input: ScheduleItemInput) => {
      if (editingId) {
        // No PATCH on the brain: replace the item with delete + add.
        await scheduleApi.remove(token ?? "", editingId);
      }
      return scheduleApi.add(token ?? "", input);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["schedule"] });
      void qc.invalidateQueries({ queryKey: ["events"] });
      router.back();
    },
    onError: (err) => setError(describe(err)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => scheduleApi.remove(token ?? "", id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["schedule"] });
      void qc.invalidateQueries({ queryKey: ["events"] });
      router.back();
    },
    onError: (err) => setError(describe(err)),
  });

  function validate(): ScheduleItemInput | null {
    const fe: Record<string, string> = {};
    const name = form.drugGeneric.trim().toLowerCase();
    if (!name) fe.drugGeneric = "The medicine name is required.";
    const strength = Number(form.strengthMg);
    if (!form.strengthMg.trim() || !Number.isFinite(strength) || strength <= 0) {
      fe.strengthMg = "Strength must be a number in milligrams.";
    }
    if (form.times.length === 0) fe.times = "Pick at least one time of day.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.courseEndDate.trim())) {
      fe.courseEndDate = "The course end date must be YYYY-MM-DD.";
    }
    setFieldErrors(fe);
    if (Object.keys(fe).length > 0) return null;
    return {
      drugGeneric: name,
      brandAliases: form.brandAliases
        .split(",")
        .map((a) => a.trim())
        .filter(Boolean),
      strengthMg: strength,
      form: form.form,
      times: [...form.times].sort(),
      courseEndDate: form.courseEndDate.trim(),
    };
  }

  function onSave() {
    setError(null);
    const input = validate();
    if (input) save.mutate(input);
  }

  function onRemove() {
    if (!editingId) return;
    setConfirming(true);
  }

  function toggleTime(t: DoseTime) {
    setForm((f) => ({
      ...f,
      times: f.times.includes(t) ? f.times.filter((x) => x !== t) : [...f.times, t],
    }));
    setFieldErrors((fe) => ({ ...fe, times: "" }));
  }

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
          <Title text={editingId ? "Edit medication" : "Add medication"} dark={dark} />
        </View>
        <Subtitle
          dark={dark}
          text={
            editingId
              ? "Saving removes the old entry and adds this one — Nyra sees the updated list immediately."
              : "Name it the way the label does. Nyra matches brand and generic names."
          }
        />

        <Field
          dark={dark}
          label="Medicine name"
          hint="Generic name, for example the chemical name on the bottle."
          value={form.drugGeneric}
          onChangeText={(v) => setForm((f) => ({ ...f, drugGeneric: v }))}
          placeholder="The name printed on the bottle"
          autoCapitalize="none"
          error={fieldErrors.drugGeneric || null}
        />
        <Field
          dark={dark}
          label="Brand names (optional)"
          hint="Comma separated, for example Glycomet, Glucophage."
          value={form.brandAliases}
          onChangeText={(v) => setForm((f) => ({ ...f, brandAliases: v }))}
          placeholder="Brand names, comma separated"
          autoCapitalize="words"
        />
        <Field
          dark={dark}
          label="Strength (mg)"
          hint="Milligrams per tablet or dose."
          value={form.strengthMg}
          onChangeText={(v) => setForm((f) => ({ ...f, strengthMg: v.replace(/[^0-9.]/g, "") }))}
          placeholder="500"
          keyboardType="numeric"
          error={fieldErrors.strengthMg || null}
        />

        <View style={{ gap: spacing.s }}>
          <Text style={[type.footnote, { color: p.muted }]}>Form</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.s }}>
            {FORMS.map((f) => (
              <Chip
                key={f}
                dark={dark}
                label={f}
                selected={form.form === f}
                onToggle={() => setForm((prev) => ({ ...prev, form: f }))}
              />
            ))}
          </View>
        </View>

        <View style={{ gap: spacing.s }}>
          <Text style={[type.footnote, { color: p.muted }]}>Time of day</Text>
          <View style={{ flexDirection: "row", gap: spacing.s }}>
            {TIMES.map((t) => (
              <View key={t.key} style={{ flex: 1 }}>
                <Chip dark={dark} label={t.label} selected={form.times.includes(t.key)} onToggle={() => toggleTime(t.key)} />
              </View>
            ))}
          </View>
          {fieldErrors.times ? (
            <Text style={[type.caption, { color: p.criticalText }]}>{fieldErrors.times}</Text>
          ) : null}
        </View>

        <Field
          dark={dark}
          label="Course end date"
          hint="YYYY-MM-DD. After this date the course is over."
          value={form.courseEndDate}
          onChangeText={(v) => setForm((f) => ({ ...f, courseEndDate: v.replace(/[^0-9-]/g, "") }))}
          placeholder="2027-03-01"
          keyboardType="numeric"
          error={fieldErrors.courseEndDate || null}
        />

        {error ? <InlineNotice dark={dark} tone="warn" message={error} /> : null}

        <Button dark={dark} label={editingId ? "Save changes" : "Add to schedule"} onPress={onSave} loading={save.isPending || remove.isPending} />

        {editingId ? (
          <Button dark={dark} label="Remove from schedule" variant="quietDanger" onPress={onRemove} disabled={save.isPending} />
        ) : null}

        <ConfirmSheet
          dark={dark}
          visible={confirming}
          title="Remove this medication"
          body="Nyra stops checking doses for it. The schedule on the glasses updates right away."
          confirmLabel="Remove"
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            if (editingId) remove.mutate(editingId);
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
