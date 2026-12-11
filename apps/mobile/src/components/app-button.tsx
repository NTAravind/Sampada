import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type ViewStyle,
} from "react-native";
import { colors, spacing, typography } from "@/theme";

type ButtonVariant = "primary" | "secondary" | "quiet";

interface AppButtonProps extends Omit<PressableProps, "children"> {
  label: string;
  loading?: boolean;
  variant?: ButtonVariant;
}

const containerVariants: Record<ButtonVariant, ViewStyle> = {
  primary: {
    backgroundColor: colors.white,
    borderColor: colors.white,
  },
  secondary: {
    backgroundColor: colors.graphite,
    borderColor: colors.white,
  },
  quiet: {
    backgroundColor: "transparent",
    borderColor: colors.grey,
  },
};

const labelVariants: Record<ButtonVariant, { color: string }> = {
  primary: { color: colors.black },
  secondary: { color: colors.white },
  quiet: { color: colors.white },
};

export function AppButton({
  label,
  loading = false,
  variant = "primary",
  disabled = false,
  style,
  ...props
}: AppButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: isDisabled }}
      disabled={isDisabled}
      style={(state) => [
        styles.container,
        containerVariants[variant],
        state.pressed && !isDisabled ? styles.pressed : null,
        isDisabled ? styles.disabled : null,
        typeof style === "function" ? style(state) : style,
      ]}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={labelVariants[variant].color} size="small" />
      ) : null}
      <Text style={[styles.label, labelVariants[variant]]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    borderRadius: typography.radius,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.xs,
    justifyContent: "center",
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  label: {
    fontFamily: typography.fontFamily,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.8,
    lineHeight: 18,
    textTransform: "uppercase",
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.96 }],
  },
  disabled: {
    opacity: 0.42,
  },
});
