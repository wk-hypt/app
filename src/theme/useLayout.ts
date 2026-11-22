import { useWindowDimensions } from 'react-native';

export function useLayout() {
  const { width, height } = useWindowDimensions();
  const shortSide = Math.min(width, height);
  const landscape = width > height;
  const tablet = shortSide >= 600;
  const ipad = shortSide >= 768;
  const contentMax = ipad ? 960 : tablet ? 720 : landscape ? Math.min(width, 640) : width;
  const gutter = Math.max(0, Math.round((width - contentMax) / 2));
  return {
    width,
    height,
    landscape,
    tablet,
    ipad,
    contentMax,
    gutter,
    icon: ipad ? 28 : tablet ? 26 : landscape ? 20 : 22,
    label: ipad ? 14 : tablet ? 13 : 11,
    tabHeight: ipad ? 78 : tablet ? 72 : landscape ? 52 : 64,
  };
}
