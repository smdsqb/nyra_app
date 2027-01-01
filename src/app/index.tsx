import { Redirect } from "expo-router";
import { useAuth } from "@/lib/auth";

/** The anchor route: signed-in households land in the tabs, everyone else
 * on the login screen (Stack.Protected in _layout.tsx does the routing). */
export default function Index() {
  const { status } = useAuth();
  if (status === "signedIn") {
    return <Redirect href="/(tabs)/home" />;
  }
  if (status === "signedOut") {
    return <Redirect href="/login" />;
  }
  return null;
}
