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
}

export function DiscoverCard({ user }: Props) {
  const { currentUser } = useServices();
  const sharedTags = new Set(currentUser?.tags ?? []);

  const photos = user.profileImageURLs;
  const hasPhotos = photos.length > 0;
  const [photoIdx, setPhotoIdx] = useState(0);
  // Clamp index if photos list shrinks (e.g. live preview during onboarding edit).
  const safeIdx = Math.min(photoIdx, Math.max(0, photos.length - 1));

  // Show shared tags first so the viewer immediately sees common ground.
  const orderedTags = [
    ...user.tags.filter((t) => sharedTags.has(t)),
    ...user.tags.filter((t) => !sharedTags.has(t)),
  ];
  const visibleTags = orderedTags.slice(0, 5);
  const extra = orderedTags.length - visibleTags.length;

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
      </View>
      <View style={styles.body}>
        <Text style={styles.name}>{user.name}</Text>
        <Text style={styles.bio} numberOfLines={3}>
          {user.bio}
        </Text>
        <FlowWrap spacing={6}>
          {visibleTags.map((t) => (
            <TagChip key={t} tag={t} shared={sharedTags.has(t)} />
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
    shadowColor: '#2A1F14',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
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
  name: { ...Type.headline(22), color: Colors.ink },
  bio: { ...Type.body(14), color: Colors.inkSoft },
  more: { ...Type.micro(), color: Colors.inkSoft, alignSelf: 'center' },
});
