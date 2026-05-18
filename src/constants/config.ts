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
  maxIntentLength: 200,
  maxNameLength: 30,
  maxPhotos: 10,
} as const;
