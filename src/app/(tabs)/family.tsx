import { useColorScheme } from "react-native";
import { Screen, Subtitle, Title } from "@/components/ui";

export default function FamilyShell() {
  const dark = useColorScheme() === "dark";
  return (
    <Screen dark={dark}>
      <Title text="Family" dark={dark} />
      <Subtitle dark={dark} text="The people Nyra reaches in an emergency." />
    </Screen>
  );
}
