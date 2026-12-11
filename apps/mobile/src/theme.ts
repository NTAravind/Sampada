import {
  SAMPADA_COLORS,
  SAMPADA_SPACING,
  SAMPADA_TYPOGRAPHY,
} from "@sampada/design-tokens";
import { Platform } from "react-native";

export const colors = SAMPADA_COLORS;

export const spacing = {
  xxs: SAMPADA_SPACING.unit,
  xs: SAMPADA_SPACING.unit * 2,
  sm: SAMPADA_SPACING.unit * 3,
  md: SAMPADA_SPACING.unit * 4,
  lg: SAMPADA_SPACING.unit * 5,
  xl: SAMPADA_SPACING.section,
  xxl: SAMPADA_SPACING.page,
} as const;

export const typography = {
  fontFamily:
    Platform.OS === "web"
      ? `${SAMPADA_TYPOGRAPHY.fontFamily}, Arial, sans-serif`
      : SAMPADA_TYPOGRAPHY.fontFamily,
  radius: SAMPADA_TYPOGRAPHY.radius,
} as const;
