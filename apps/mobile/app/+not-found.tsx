import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppButton } from "@/components/app-button";
import { BrandMark } from "@/components/brand-mark";
import { StateMessage } from "@/components/state-message";
import { colors, spacing } from "@/theme";

export default function NotFoundScreen() {
  const router = useRouter();

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.screen}>
      <View style={styles.content}>
        <BrandMark />
        <StateMessage
          eyebrow="404 / Route not found"
          message="The requested screen does not exist in the SAMPADA mobile shell."
          title="This page is unavailable."
        />
        <AppButton
          label="Return to SAMPADA"
          onPress={() => router.replace("/")}
          variant="secondary"
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.black,
    flex: 1,
  },
  content: {
    flex: 1,
    gap: spacing.xl,
    justifyContent: "center",
    padding: spacing.xl,
  },
});
