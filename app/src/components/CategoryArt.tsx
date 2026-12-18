import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { categoryColor, colors } from '@/lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];
export const categoryIcon: Record<string, IconName> = {
  coast: 'water', history: 'business', nature: 'leaf', culture: 'color-palette',
  town: 'home', adventure: 'trail-sign', hidden_gem: 'diamond',
};

/** Place photo when we have rights-cleared one; otherwise a category-coloured tile. */
export function CategoryArt({ category, imageUrl, style, iconSize = 40 }: {
  category: string; imageUrl?: string | null; style?: StyleProp<ViewStyle>; iconSize?: number;
}) {
  if (imageUrl) {
    return <Image source={{ uri: imageUrl }} style={[styles.fill, style as object]} resizeMode="cover" accessibilityIgnoresInvertColors />;
  }
  return (
    <View style={[styles.fill, { backgroundColor: categoryColor[category] ?? colors.primaryContainer }, style]}>
      <View style={styles.ring} />
      <Ionicons name={categoryIcon[category] ?? 'location'} size={iconSize} color="rgba(255,255,255,0.92)" />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  ring: { position: 'absolute', width: '140%', aspectRatio: 1, borderRadius: 9999, borderWidth: 28, borderColor: 'rgba(255,255,255,0.07)', right: '-70%', top: '-40%' },
});
