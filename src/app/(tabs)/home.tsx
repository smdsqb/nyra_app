import { useColorScheme } from "react-native";
import { Screen, Subtitle, Title } from "@/components/ui";

export default function HomeShell() {
  const dark = useColorScheme() === "dark";
  return (
    <Screen dark={dark}>
      <Title text="Home" dark={dark} />
      <Subtitle dark={dark} text="Wearer status at a glance." />
    </Screen>
  );
}
