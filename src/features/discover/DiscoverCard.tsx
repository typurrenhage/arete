import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { FlowWrap } from '@/src/components/FlowWrap';
import { TagChip } from '@/src/components/TagChip';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { type User } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

interface Props {
  user: User;
  showBio?: boolean;
}

export function DiscoverCard({ user, showBio = true }: Props) {
  const { currentUser } = useServices();
  const sharedTags = new Set(currentUser?.tags ?? []);

  const photos = user.profileImageURLs;
  const hasPhotos = photos.length > 0;
  const [photoIdx, setPhotoIdx] = useState(0);
  const safeIdx = Math.min(photoIdx, Math.max(0, photos.length - 1));

  const orderedTags = [
    ...user.tags.filter((t) => sharedTags.has(t)),
    ...user.tags.filter((t) => !sharedTags.has(t)),
  ];
  const visibleTags = orderedTags.slice(0, 5);
  const extra = orderedTags.length - visibleTags.length;

  const goPrev = () => setPhotoIdx((i) => Math.max(0, i - 1));
  const goNext = () => setPhotoIdx((i) => Math.min(photos.length - 1, i + 1));

  // Structural slot for future location field. When User gains `location`,
  // remove the `false &&` and the cast.
  const location: string | null = (user as any).location ?? null;

  return (
    <View style={styles.wrapper}>
      <View style={styles.photoCard}>
        {hasPhotos ? (
          <Image source={{ uri: photos[safeIdx] }} style={styles.photoImage} />
        ) : (
          <View style={styles.fallback}>
            <Avatar name={user.name} size={100} />
          </View>
        )}

        <LinearGradient
          colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']}
          style={styles.gradient}
          pointerEvents="none"
        />

        {photos.length > 1 && (
          <>
            <View style={styles.bars}>
              {photos.map((_, i) => (
                <View
                  key={i}
                  style={[styles.bar, i === safeIdx ? styles.barActive : styles.barInactive]}
                />
              ))}
            </View>
            <Pressable style={[styles.tapZone, { left: 0 }]} onPress={goPrev} />
            <Pressable style={[styles.tapZone, { right: 0 }]} onPress={goNext} />
          </>
        )}

        <View style={styles.overlayContent} pointerEvents="box-none">
          <Text style={styles.name}>{user.name}</Text>
          {location && <Text style={styles.location}>{location}</Text>}
          <View style={styles.tagRow}>
            <FlowWrap spacing={6}>
              {visibleTags.map((t) => (
                <TagChip key={t} tag={t} shared={sharedTags.has(t)} onDark />
              ))}
              {extra > 0 && <Text style={styles.more}>+{extra} more</Text>}
            </FlowWrap>
          </View>
        </View>
      </View>

      {showBio && (
        <Text style={styles.bio} numberOfLines={3}>
          {user.bio}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.sm },
  photoCard: {
    width: '100%',
    aspectRatio: 4 / 5,
    backgroundColor: Colors.surface2,
    borderRadius: Radius.card,
    overflow: 'hidden',
    shadowColor: '#2A1F14',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  photoImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  gradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '50%',
  },
  bars: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    gap: 4,
  },
  bar: { flex: 1, height: 3, borderRadius: 2 },
  barActive: { backgroundColor: '#FFFFFF' },
  barInactive: { backgroundColor: 'rgba(255, 255, 255, 0.35)' },
  tapZone: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '50%',
  },
  overlayContent: {
    position: 'absolute',
    left: Spacing.sm,
    right: Spacing.sm,
    bottom: Spacing.sm,
    gap: 6,
  },
  name: { ...Type.headline(22), color: Colors.surface },
  location: { ...Type.body(14), color: 'rgba(255,255,255,0.85)' },
  tagRow: { marginTop: 6 },
  more: {
    ...Type.micro(),
    color: 'rgba(255,255,255,0.7)',
    alignSelf: 'center',
  },
  bio: {
    ...Type.body(14),
    color: Colors.inkSoft,
    paddingHorizontal: Spacing.xs,
  },
});
