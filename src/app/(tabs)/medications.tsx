import { useColorScheme } from "react-native";
import { Screen, Subtitle, Title } from "@/components/ui";

export default function MedicationsShell() {
  const dark = useColorScheme() === "dark";
  return (
    <Screen dark={dark}>
      <Title text="Medications" dark={dark} />
      <Subtitle dark={dark} text="The schedule Nyra checks every dose against." />
    </Screen>
  );
}
