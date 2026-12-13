/**
 * Lets NativeWind `className` style Expo views that aren't React Native core
 * components. Imported once from the UI kit's index.
 */
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { cssInterop } from 'nativewind';

cssInterop(BlurView, { className: 'style' });
cssInterop(LinearGradient, { className: 'style' });
cssInterop(Image, { className: 'style' });
