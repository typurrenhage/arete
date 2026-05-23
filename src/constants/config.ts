export const MatchingConfig = {
  weeklyLimit: 3,
  swipeThreshold: 100,
  maxRotationDeg: 15,
} as const;

export const ProfileConfig = {
  maxTags: 10,
  minTags: 3,
  maxBioLength: 300,
  minBioLength: 50,
  maxNameLength: 30,
  maxPhotos: 10,
} as const;

export const SavedAnswerConfig = {
  maxLength: 280,
} as const;

// Feature flags for legacy chat UI elements that the redesign hides but keeps in
// the codebase. Flip to true only if rolling back this redesign.
export const FeatureFlags = {
  SHOW_LEGACY_PROMPTS: false,
  SHOW_MEET_NUDGE: false,
} as const;
