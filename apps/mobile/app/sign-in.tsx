import { zodResolver } from "@hookform/resolvers/zod";
import { signInSchema, type SignInInput } from "@sampada/validators";
import { Redirect, useRouter } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppButton } from "@/components/app-button";
import { BrandMark } from "@/components/brand-mark";
import { LoadingView } from "@/components/loading-view";
import { StateMessage } from "@/components/state-message";
import { useAuth } from "@/features/auth/auth-provider";
import { getAuthErrorMessage } from "@/lib/errors";
import { colors, spacing, typography } from "@/theme";

export default function SignInScreen() {
  const router = useRouter();
  const { signIn, status, initializationError } = useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
    mode: "onBlur",
  });

  if (status === "authenticated") {
    return <Redirect href="/productions" />;
  }

  if (status === "loading") {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={styles.screen}>
        <View style={styles.center}>
          <LoadingView label="Preparing sign-in" />
        </View>
      </SafeAreaView>
    );
  }

  if (status === "error") {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={styles.screen}>
        <View style={styles.errorContent}>
          <StateMessage
            alert
            eyebrow="Configuration error"
            message={
              initializationError ??
              "Authentication could not be initialized on this device."
            }
            title="Sign-in is unavailable."
          />
        </View>
      </SafeAreaView>
    );
  }

  async function onSubmit(values: SignInInput) {
    setSubmitError(null);

    try {
      await signIn(values.email, values.password);
      router.replace("/productions");
    } catch (error) {
      setSubmitError(getAuthErrorMessage(error));
    }
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <BrandMark />

          <View style={styles.hero}>
            <Text style={styles.eyebrow}>Production access</Text>
            <Text style={styles.title}>Welcome back.</Text>
            <Text style={styles.subtitle}>
              Sign in to open the production workspaces assigned to your
              account.
            </Text>
          </View>

          <View style={styles.form}>
            <Controller
              control={control}
              name="email"
              render={({ field: { onBlur, onChange, value }, fieldState }) => (
                <AuthField
                  autoCapitalize="none"
                  autoComplete="email"
                  autoCorrect={false}
                  error={fieldState.error?.message}
                  keyboardType="email-address"
                  label="Email address"
                  onBlur={onBlur}
                  onChangeText={onChange}
                  placeholder="you@studio.com"
                  returnKeyType="next"
                  textContentType="emailAddress"
                  value={value}
                />
              )}
            />

            <Controller
              control={control}
              name="password"
              render={({ field: { onBlur, onChange, value }, fieldState }) => (
                <AuthField
                  autoCapitalize="none"
                  autoComplete="password"
                  autoCorrect={false}
                  error={fieldState.error?.message}
                  label="Password"
                  onBlur={onBlur}
                  onChangeText={onChange}
                  placeholder="••••••••"
                  returnKeyType="done"
                  secureTextEntry
                  textContentType="password"
                  value={value}
                />
              )}
            />

            {submitError ? (
              <StateMessage
                alert
                eyebrow="Sign-in failed"
                message={submitError}
                title="Check your details."
              />
            ) : null}

            <AppButton
              disabled={isSubmitting}
              label={isSubmitting ? "Signing in" : "Sign in"}
              loading={isSubmitting}
              onPress={() => void handleSubmit(onSubmit)()}
            />
          </View>

          <Text style={styles.footer}>SAMPADA PORTAL / PHASE 1</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

interface AuthFieldProps {
  autoCapitalize: "none";
  autoComplete: "email" | "password";
  autoCorrect: boolean;
  error?: string | undefined;
  keyboardType?: "email-address" | undefined;
  label: string;
  onBlur(): void;
  onChangeText(value: string): void;
  placeholder: string;
  returnKeyType: "next" | "done";
  secureTextEntry?: boolean | undefined;
  textContentType: "emailAddress" | "password";
  value: string;
}

function AuthField({
  autoCapitalize,
  autoComplete,
  autoCorrect,
  error,
  keyboardType,
  label,
  onBlur,
  onChangeText,
  placeholder,
  returnKeyType,
  secureTextEntry = false,
  textContentType,
  value,
}: AuthFieldProps) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        autoCorrect={autoCorrect}
        keyboardType={keyboardType}
        onBlur={() => {
          setIsFocused(false);
          onBlur();
        }}
        onChangeText={onChangeText}
        onFocus={() => setIsFocused(true)}
        placeholder={placeholder}
        placeholderTextColor={colors.grey}
        returnKeyType={returnKeyType}
        secureTextEntry={secureTextEntry}
        selectionColor={colors.white}
        style={[
          styles.input,
          isFocused ? styles.inputFocused : null,
          error ? styles.inputError : null,
        ]}
        textContentType={textContentType}
        value={value}
      />
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.fieldError}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.black,
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  hero: {
    marginTop: 72,
    maxWidth: 560,
  },
  eyebrow: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.8,
    lineHeight: 14,
    textTransform: "uppercase",
  },
  title: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 42,
    fontWeight: "700",
    letterSpacing: -1.8,
    lineHeight: 48,
    marginTop: spacing.sm,
  },
  subtitle: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 15,
    lineHeight: 23,
    marginTop: spacing.md,
    maxWidth: 460,
  },
  form: {
    gap: spacing.lg,
    marginTop: 40,
    maxWidth: 560,
  },
  field: {
    gap: spacing.xs,
  },
  label: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
    lineHeight: 16,
    textTransform: "uppercase",
  },
  input: {
    backgroundColor: colors.graphite,
    borderColor: colors.grey,
    borderRadius: typography.radius,
    borderWidth: 1,
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 16,
    lineHeight: 22,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  inputFocused: {
    borderColor: colors.white,
  },
  inputError: {
    borderColor: colors.white,
  },
  fieldError: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 17,
  },
  footer: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.4,
    marginTop: "auto",
    paddingTop: 56,
  },
  center: {
    flex: 1,
    justifyContent: "center",
  },
  errorContent: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.xl,
  },
});
