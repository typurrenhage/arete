import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { FlowWrap } from '@/src/components/FlowWrap';
import { TagChip } from '@/src/components/TagChip';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { IntentCategoryLabels, type User } from '@/src/models/types';

interface Props {
  user: User;
}

export function DiscoverCard({ user }: Props) {
  const photos = user.profileImageURLs;
  const hasPhotos = photos.length > 0;
  const [photoIdx, setPhotoIdx] = useState(0);
  // Clamp index if photos list shrinks (e.g. live preview during onboarding edit).
  const safeIdx = Math.min(photoIdx, Math.max(0, photos.length - 1));

  const visibleTags = user.tags.slice(0, 5);
  const extra = user.tags.length - visibleTags.length;

  const goPrev = () => setPhotoIdx((i) => Math.max(0, i - 1));
  const goNext = () => setPhotoIdx((i) => Math.min(photos.length - 1, i + 1));

  return (
    <View style={styles.card}>
      <View style={styles.photo}>
        {hasPhotos ? (
          <Image source={{ uri: photos[safeIdx] }} style={styles.photoImage} />
        ) : (
          <Avatar name={user.name} size={100} />
        )}

        {photos.length > 1 && (
          <>
            {/* Progress bars at top */}
            <View style={styles.bars}>
              {photos.map((_, i) => (
                <View
                  key={i}
                  style={[styles.bar, i === safeIdx ? styles.barActive : styles.barInactive]}
                />
              ))}
            </View>
            {/* Tap zones: left half = prev, right half = next */}
            <Pressable style={[styles.tapZone, { left: 0 }]} onPress={goPrev} />
            <Pressable style={[styles.tapZone, { right: 0 }]} onPress={goNext} />
          </>
        )}
      </View>
      <View style={styles.body}>
        <View style={styles.header}>
          <Text style={styles.name}>{user.name}</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{IntentCategoryLabels[user.intentCategory]}</Text>
          </View>
        </View>
        <Text style={styles.bio} numberOfLines={3}>
          {user.bio}
        </Text>
        <FlowWrap spacing={6}>
          {visibleTags.map((t) => (
            <TagChip key={t} tag={t} />
          ))}
          {extra > 0 && <Text style={styles.more}>+{extra} more</Text>}
        </FlowWrap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.card,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 4,
  },
  photo: {
    width: '100%',
    aspectRatio: 4 / 5,
    backgroundColor: Colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoImage: { width: '100%', height: '100%', resizeMode: 'cover' },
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
  body: { padding: Spacing.sm, gap: Spacing.xs },
  header: { flexDirection: 'row', alignItems: 'center' },
  name: { ...Type.headline(22), color: Colors.textPrimary, flex: 1 },
  badge: {
    backgroundColor: 'rgba(108, 99, 255, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.chip,
  },
  badgeText: { ...Type.micro(), color: Colors.accent },
  bio: { ...Type.body(14), color: Colors.textSecondary },
  more: { ...Type.micro(), color: Colors.textSecondary, alignSelf: 'center' },
});
