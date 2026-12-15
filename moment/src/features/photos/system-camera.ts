import { Platform } from 'react-native';

/**
 * Web only: opens the iPhone's own camera through a file input with `capture`
 * (Architecture 7.2, CAM-04). Resolves with a local address for the photo, or null
 * if the person backs out. Must be called straight from a tap, or Safari blocks it.
 */
export function takePhotoWithSystemCamera(): Promise<string | null> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return Promise.resolve(null);

  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.setAttribute('capture', 'environment');
    input.style.display = 'none';

    const finish = (uri: string | null) => {
      input.remove();
      resolve(uri);
    };

    input.addEventListener('change', () => {
      const file = input.files?.[0];
      finish(file ? URL.createObjectURL(file) : null);
    });
    input.addEventListener('cancel', () => finish(null));

    document.body.appendChild(input);
    input.click();
  });
}
