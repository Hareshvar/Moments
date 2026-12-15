import { ImageManipulator, SaveFormat, type ImageRef } from 'expo-image-manipulator';
import { Platform } from 'react-native';

/** One finished JPEG, ready to show and to upload. */
export type ProcessedImage = {
  /** Local address for showing it straight away (a file on device, a blob on web). */
  uri: string;
  width: number;
  height: number;
  /** The bytes to upload: an ArrayBuffer on device, a Blob on web. */
  data: ArrayBuffer | Blob;
};

export type ProcessedPhoto = {
  full: ProcessedImage;
  thumb: ProcessedImage;
  blur: ProcessedImage;
};

/** The image couldn't be read or resized (SEND-12). */
export class ImagePipelineError extends Error {
  constructor(cause?: unknown) {
    super("couldn't use this photo, try again");
    this.name = 'ImagePipelineError';
    if (cause !== undefined) (this as { cause?: unknown }).cause = cause;
  }
}

/** Sizes from Architecture 7.2. */
const FULL_LONG_EDGE = 1280;
const THUMB_LONG_EDGE = 600;
const BLUR_WIDTH = 24;
const JPEG_QUALITY = 0.7;

/**
 * Frees native memory straight away. Skipped on web, where releasing an image also
 * revokes the blob address it was read from: that address is still on screen in the
 * camera and is read again for the next size. The browser frees it all with the page.
 */
function release(ref: { release(): void } | null): void {
  if (ref && Platform.OS !== 'web') ref.release();
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

/** Resize to fit `size`, never enlarging. */
function fitSize(
  width: number,
  height: number,
  size: { longEdge: number } | { width: number },
): { width?: number; height?: number } | null {
  if ('width' in size) return width > size.width ? { width: size.width } : null;
  if (Math.max(width, height) <= size.longEdge) return null;
  return width >= height ? { width: size.longEdge } : { height: size.longEdge };
}

async function renderJpeg(
  source: ImageRef,
  size: { longEdge: number } | { width: number },
): Promise<ProcessedImage> {
  const context = ImageManipulator.manipulate(source);
  const resize = fitSize(source.width, source.height, size);
  if (resize) context.resize(resize);

  const rendered = await context.renderAsync();
  try {
    const isWeb = Platform.OS === 'web';
    const saved = await rendered.saveAsync({
      format: SaveFormat.JPEG,
      compress: JPEG_QUALITY,
      // Device: read the bytes from base64. Web: the blob address is enough.
      base64: !isWeb,
    });

    let data: ArrayBuffer | Blob;
    if (isWeb) {
      data = await (await fetch(saved.uri)).blob();
    } else {
      if (!saved.base64) throw new Error('no image data');
      data = base64ToArrayBuffer(saved.base64);
    }
    return { uri: saved.uri, width: saved.width, height: saved.height, data };
  } finally {
    release(rendered);
    release(context);
  }
}

/**
 * Makes the three JPEGs for a captured photo (Architecture 7.2):
 *
 * | Image | Size | Used by |
 * | --- | --- | --- |
 * | `full` | long edge 1280 px | viewer and chat |
 * | `thumb` | long edge 600 px | widget and chats list |
 * | `blur` | 24 px wide | widget and scratch layer in privacy mode |
 *
 * The camera already returns photos the right way up, and browsers apply a photo's
 * orientation when drawing it, so sideways shots come out straight (CAM-08). HEIC
 * and very large files from the iPhone camera are decoded and shrunk like any other
 * photo (CAM-09).
 */
export async function processPhoto(sourceUri: string): Promise<ProcessedPhoto> {
  let source: ImageRef | null = null;
  try {
    source = await ImageManipulator.manipulate(sourceUri).renderAsync();
    if (!source.width || !source.height) throw new Error('empty image');

    const full = await renderJpeg(source, { longEdge: FULL_LONG_EDGE });
    const thumb = await renderJpeg(source, { longEdge: THUMB_LONG_EDGE });
    const blur = await renderJpeg(source, { width: BLUR_WIDTH });
    return { full, thumb, blur };
  } catch (error) {
    throw new ImagePipelineError(error);
  } finally {
    release(source);
  }
}
