// Feature flags for experimental/unstable subsystems (spec section 58).
// Flip these off to disable a feature without touching call sites.

export interface FeatureFlags {
  REALTIME_HARMONY_EXPERIMENTAL: boolean;
  ADVANCED_FINGERSTYLE: boolean;
  AI_ARRANGEMENT: boolean;
  CUSTOM_GESTURES: boolean;
}

export const featureFlags: FeatureFlags = {
  REALTIME_HARMONY_EXPERIMENTAL: false,
  ADVANCED_FINGERSTYLE: false,
  AI_ARRANGEMENT: false,
  CUSTOM_GESTURES: false,
};
