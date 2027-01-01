import { useColorScheme } from "react-native";
import { Screen, Subtitle, Title } from "@/components/ui";

export default function SettingsShell() {
  const dark = useColorScheme() === "dark";
  return (
    <Screen dark={dark}>
      <Title text="Settings" dark={dark} />
      <Subtitle dark={dark} text="Pairing, notifications and sign out." />
    </Screen>
  );
}
