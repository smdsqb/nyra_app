import { useColorScheme } from "react-native";
import { Screen, Subtitle, Title } from "@/components/ui";

export default function MemoryShell() {
  const dark = useColorScheme() === "dark";
  return (
    <Screen dark={dark}>
      <Title text="Memory" dark={dark} />
      <Subtitle dark={dark} text="What Nyra permanently remembers." />
    </Screen>
  );
}
