/**
 * Medicines — Nyra's pill plan. Read, add, edit, delete + "Dose time is now —
 * simulate" (POST /api/notify dose_check_started). The edit warning is verbatim
 * product copy: Nyra uses this list to verify his medicine.
 */

import React, { useMemo, useState } from "react";
import { Alert, Modal, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useAddMedicine, useNotify, useRemoveMedicine, useSchedule } from "../../api/hooks";
import { courseActive, courseDaysLeft, doseTimesLabel, emptyMedicineForm, formFromItem, medicineLine, MEDICINE_FORMS, parseMedicineForm, type MedicineFormState } from "../../logic/scheduleForm";
import { Banner, Button, Card, Chip, EmptyState, Field, Input, Screen, Text } from "../../theme/ui";
import { space } from "../../theme/tokens";
import { useApp } from "../../store/app";

export function MedicinesScreen() {
  const { baseUrl } = useApp();
  const { data, refetch, isFetching } = useSchedule(baseUrl);
  const addMedicine = useAddMedicine(baseUrl);
  const removeMedicine = useRemoveMedicine(baseUrl);
  const notify = useNotify(baseUrl);
  type ScheduleRow = NonNullable<typeof data>['schedule'][number];
  const [editing, setEditing] = useState<{ item: ScheduleRow | null } | null>(null);
  const [form, setForm] = useState<MedicineFormState>(emptyMedicineForm());
  const [errors, setErrors] = useState<string[]>([]);
  const [deleting, setDeleting] = useState<string | null>(null);

  const openAdd = () => {
    setForm(emptyMedicineForm());
    setErrors([]);
    setEditing({ item: null });
  };
  const openEdit = (item: ScheduleRow) => {
    setForm(formFromItem(item));
    setErrors([]);
    setEditing({ item });
  };

  const submit = async () => {
    const parsed = parseMedicineForm(form);
    if (!parsed.ok || !parsed.item) {
      setErrors(parsed.errors);
      return;
    }
    await addMedicine.mutateAsync(parsed.item);
    setEditing(null);
  };

  const confirmDelete = (id: string, name: string) => {
    setDeleting(id);
    Alert.alert("Remove from Nyra's plan?", `Nyra will stop checking ${name}. His safety list changes immediately.`, [
      { text: "Keep it", style: "cancel", onPress: () => setDeleting(null) },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await removeMedicine.mutateAsync(id);
          setDeleting(null);
        },
      },
    ]);
  };

  const simulateDoseCheck = (item: { drugGeneric: string; strengthMg: number; brandAliases: string[] }) => {
    notify.mutate({
      type: "dose_check_started",
      message: `Nyra is checking his ${item.brandAliases[0] ?? item.drugGeneric} ${item.strengthMg} mg — she's holding the strip up to the light.`,
      data: { drugGeneric: item.drugGeneric, strengthMg: item.strengthMg },
    });
  };

  const items = data?.schedule ?? [];

  return (
    <Screen
      title="Medicines"
      subtitle="Nyra checks every strip against this list before he takes anything."
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isFetching} onRefresh={() => void refetch()} />}
      >
        <Banner tone="info">
          Nyra uses this to verify his medicine — changing it changes what she stops.
        </Banner>

        <Button label="Add a medicine" onPress={openAdd} icon="＋" />

        {items.length === 0 ? (
          <EmptyState
            icon={"💊"}
            title="No medicines yet"
            body="Add what Dad takes — brand name is enough, the small generic name helps Nyra match strips faster."
          />
        ) : (
          items.map((item) => {
            const active = courseActive(item.courseEndDate);
            const left = courseDaysLeft(item.courseEndDate);
            return (
              <Card key={item.id}>
                <Text variant="bodyStrong">
                  {medicineLine(item)}
                </Text>
                <Text variant="caption" style={{ marginTop: space.xs }}>
                  {`${doseTimesLabel(item.times)} · ${item.drugGeneric}${item.brandAliases.length > 1 ? ` · also ${item.brandAliases.slice(1).join(", ")}` : ""}`}
                </Text>
                <Text variant="caption" style={{ marginTop: 2 }}>
                  {active
                    ? `course ends ${item.courseEndDate}${left !== null ? ` (${left} ${left === 1 ? "day" : "days"} left)` : ""}`
                    : `course ended ${item.courseEndDate}`}
                </Text>
                <View style={s.rowBtns}>
                  <View style={{ flex: 1 }}>
                    <Button label="Dose time is now — simulate" kind="soft" onPress={() => simulateDoseCheck(item)} loading={notify.isPending} accessibilityHint="Sends dose_check_started like the glasses would" />
                  </View>
                  <View style={{ width: 8 }} />
                  <View style={{ flex: 1 }}>
                    <Button label="Edit" kind="ghost" onPress={() => openEdit(item)} />
                  </View>
                  <View style={{ width: 8 }} />
                  <View style={{ flex: 1 }}>
                    <Button label="Delete" kind="ghost" onPress={() => confirmDelete(item.id, item.brandAliases[0] ?? item.drugGeneric)} disabled={deleting === item.id} />
                  </View>
                </View>
              </Card>
            );
          })
        )}
        <View style={{ height: space.xxl }} />
      </ScrollView>

      <Modal visible={!!editing} animationType="slide" onRequestClose={() => setEditing(null)}>
        <Screen title={editing?.item ? "Edit medicine" : "Add a medicine"} subtitle="Brand name is what Dad knows. Generic name is what's printed small on the strip.">
          <ScrollView showsVerticalScrollIndicator={false}>
            <Field label="Brand name" hint="The name on the box — e.g. Glycomet">
              <Input
                value={form.brandName}
                onChangeText={(v) => setForm({ ...form, brandName: v })}
                placeholder="Glycomet"
                autoCapitalize="words"
              />
            </Field>
            <Field label="Generic name (optional)" hint="the name in small letters on the strip — e.g. metformin">
              <Input
                value={form.genericName}
                onChangeText={(v) => setForm({ ...form, genericName: v })}
                placeholder="metformin"
                autoCapitalize="none"
              />
            </Field>
            <Field label="Strength (mg)">
              <Input
                value={form.strengthText}
                onChangeText={(v) => setForm({ ...form, strengthText: v.replace(/[^\d]/g, "") })}
                placeholder="500"
                keyboardType="number-pad"
              />
              <View style={s.chips}>
                {["250", "500", "750", "1000"].map((mg) => (
                  <Chip key={mg} label={`${mg} mg`} onPress={() => setForm({ ...form, strengthText: mg })} selected={form.strengthText === mg} />
                ))}
              </View>
            </Field>
            <Field label="Form">
              <View style={s.chips}>
                {MEDICINE_FORMS.map((f) => (
                  <Chip key={f} label={f} onPress={() => setForm({ ...form, form: f })} selected={form.form === f} />
                ))}
              </View>
            </Field>
            <Field label="Dose time" hint="Nyra checks at these windows only.">
              <View style={s.chips}>
                {(["morning", "evening"] as const).map((t) => (
                  <Chip
                    key={t}
                    label={t}
                    onPress={() =>
                      setForm({
                        ...form,
                        times: form.times.includes(t) ? form.times.filter((x) => x !== t) : [...form.times, t],
                      })
                    }
                    selected={form.times.includes(t)}
                  />
                ))}
              </View>
            </Field>
            <Field label="Course ends" hint="After this date Nyra stops expecting this strip.">
              <Input
                value={form.courseEndDate}
                onChangeText={(v) => setForm({ ...form, courseEndDate: v })}
                placeholder="YYYY-MM-DD"
              />
            </Field>

            {(() => {
              const preview = parseMedicineForm(form);
              return preview.ok && preview.item ? (
                <Card tone="info">
                  <Text variant="caption">Nyra will expect exactly this:</Text>
                  <Text variant="bodyStrong" style={{ marginTop: space.xs }}>
                    {medicineLine(preview.item)}
                  </Text>
                  <Text variant="caption" style={{ marginTop: 2 }}>
                    {`${doseTimesLabel(preview.item.times)} · until ${preview.item.courseEndDate}`}
                  </Text>
                </Card>
              ) : null;
            })()}

            {errors.map((e) => (
              <Banner key={e} tone="warn">
                {e}
              </Banner>
            ))}

            <Button
              label={editing?.item ? "Save changes" : "Add to Nyra's plan"}
              onPress={submit}
              loading={addMedicine.isPending}
            />
            <Button label="Cancel" kind="ghost" onPress={() => setEditing(null)} />
            <View style={{ height: space.xxl }} />
          </ScrollView>
        </Screen>
      </Modal>
    </Screen>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: space.md },
  rowBtns: { flexDirection: "row", marginTop: space.md, marginHorizontal: 0 },
});
