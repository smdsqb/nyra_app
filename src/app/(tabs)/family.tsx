/**
 * Family — the emergency fan-out list. Add, edit, remove; every change goes
 * through the brain's documented contact routes (single add, or the
 * documented replace flag for edits and removals). Empty state says exactly
 * what this list is for.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Pressable, RefreshControl, ScrollView, Text, useColorScheme, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { Card, EmptyState, InlineNotice, ListRow, SectionHeader, Subtitle, Title } from "@/components/ui";
import { contactsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { palette, spacing, type } from "@/lib/theme";

export default function FamilyScreen() {
  const dark = useColorScheme() === "dark";
  const p = dark ? palette.dark : palette.light;
  const { token } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();

  const contacts = useQuery({
    queryKey: ["contacts"],
    queryFn: () => contactsApi.list(token ?? ""),
  });

  function onEdit(id: string) {
    router.push({ pathname: "/contact", params: { id } });
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.l }}
        refreshControl={
          <RefreshControl refreshing={contacts.isFetching} onRefresh={() => void contacts.refetch()} tintColor={p.muted} />
        }
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Title text="Family" dark={dark} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add a family member"
            onPress={() => router.push("/contact")}
            hitSlop={12}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: p.blueSoft,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Ionicons name="add" size={24} color={p.blue} />
          </Pressable>
        </View>
        <Subtitle dark={dark} text="Nyra calls and messages these people in an emergency. The list order is the calling order." />

        {contacts.isError && !contacts.data ? (
          <InlineNotice
            dark={dark}
            tone="warn"
            message="Cannot reach Nyra right now."
            action={{ label: "Retry", onPress: () => void contacts.refetch() }}
          />
        ) : null}

        {contacts.data && contacts.data.contacts.length === 0 ? (
          <EmptyState
            dark={dark}
            icon="people-outline"
            title="No family members yet"
            body="Add the first family member. They are who Nyra reaches when something happens."
            actionLabel="Add a family member"
            onAction={() => router.push("/contact")}
          />
        ) : contacts.data ? (
          <View style={{ gap: spacing.l }}>
            <SectionHeader text="Emergency fan-out" dark={dark} />
            <Card dark={dark} style={{ gap: spacing.l }}>
              {contacts.data.contacts.map((c, i) => (
                <ListRow
                  key={c.id}
                  dark={dark}
                  title={`${i + 1}. ${c.name}`}
                  detail={[c.relation, c.phone ?? "no number on file"].join(" · ")}
                  onPress={() => onEdit(c.id)}
                />
              ))}
            </Card>
            <Text style={[type.caption, { color: p.faint, lineHeight: 19 }]}>
              A number in international format (+91…) can receive SMS. Without a number, Nyra can still show the person on the glasses.
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
