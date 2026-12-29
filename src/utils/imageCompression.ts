export interface CompressedImage {
  mimeType: 'image/jpeg';
  data: string;
}

function loadHtmlImage(file: File): Promise<{
  image: HTMLImageElement;
  cleanup: () => void;
}> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        image: img,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Не удалось декодировать изображение «${file.name}»`));
    };
    img.src = objectUrl;
  });
}

export function base64ToBlob(base64: string, mimeType = 'image/jpeg'): Blob {
  const commaIndex = base64.indexOf(',');
  const clean = commaIndex === -1 ? base64 : base64.slice(commaIndex + 1);
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export function blobToBase64(
  blob: Blob,
  fileName = 'image.jpg'
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error(`Не удалось сжать изображение «${fileName}»`));
        return;
      }
      const commaIndex = reader.result.indexOf(',');
      if (commaIndex === -1) {
        reject(new Error(`Не удалось сжать изображение «${fileName}»`));
        return;
      }
      resolve(reader.result.slice(commaIndex + 1));
    };
    reader.onerror = () =>
      reject(new Error(`Не удалось сжать изображение «${fileName}»`));
    reader.readAsDataURL(blob);
  });
}

async function canvasToJpegBlob(
  canvas: HTMLCanvasElement,
  quality: number,
  fileName: string
): Promise<Blob> {
  if (typeof canvas.toBlob === 'function') {
    const blob = await new Promise<Blob | null>((resolve) => {
      try {
        canvas.toBlob((result) => resolve(result), 'image/jpeg', quality);
      } catch {
        resolve(null);
      }
    });
    if (blob) {
      return blob;
    }
  }

  try {
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.indexOf(',') === -1) {
      throw new Error(`Не удалось сжать изображение «${fileName}»`);
    }
    return base64ToBlob(dataUrl, 'image/jpeg');
  } catch {
    throw new Error(`Не удалось сжать изображение «${fileName}»`);
  }
}

async function renderFileToCanvas(
  file: File,
  maxDimension: number
): Promise<{ canvas: HTMLCanvasElement; cleanup: () => void }> {
  let bitmap: ImageBitmap | null = null;
  let fallback: { image: HTMLImageElement; cleanup: () => void } | null = null;
  let canvas: HTMLCanvasElement | null = null;

  const cleanupResources = () => {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    if (bitmap) {
      bitmap.close();
      bitmap = null;
    }
    if (fallback) {
      fallback.cleanup();
      fallback = null;
    }
  };

  try {
    let sourceWidth = 0;
    let sourceHeight = 0;
    let drawable: CanvasImageSource;

    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(file);
        sourceWidth = bitmap.width;
        sourceHeight = bitmap.height;
        drawable = bitmap;
      } catch {
        fallback = await loadHtmlImage(file);
        sourceWidth = fallback.image.naturalWidth;
        sourceHeight = fallback.image.naturalHeight;
        drawable = fallback.image;
      }
    } else {
      fallback = await loadHtmlImage(file);
      sourceWidth = fallback.image.naturalWidth;
      sourceHeight = fallback.image.naturalHeight;
      drawable = fallback.image;
    }

    if (!sourceWidth || !sourceHeight) {
      throw new Error(`Пустое изображение «${file.name}»`);
    }

    const longestSide = Math.max(sourceWidth, sourceHeight);
    const scale = longestSide > maxDimension ? maxDimension / longestSide : 1;
    const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
    const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

    canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Браузер не поддерживает Canvas 2D для сжатия фото');
    }

    // Белая подложка на случай PNG с прозрачностью перед конвертацией в JPEG
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(drawable, 0, 0, targetWidth, targetHeight);

    return {
      canvas,
      cleanup: cleanupResources,
    };
  } catch (err) {
    cleanupResources();
    throw err;
  }
}

export async function compressImageToJpegBlob(
  file: File,
  maxDimension = 1400,
  quality = 0.78
): Promise<Blob> {
  const { canvas, cleanup } = await renderFileToCanvas(file, maxDimension);
  try {
    return await canvasToJpegBlob(canvas, quality, file.name);
  } finally {
    cleanup();
  }
}

export async function compressImageToJpegBase64(
  file: File,
  maxDimension = 1200,
  quality = 0.75
): Promise<CompressedImage> {
  const blob = await compressImageToJpegBlob(file, maxDimension, quality);
  const data = await blobToBase64(blob, file.name);
  return {
    mimeType: 'image/jpeg',
    data,
  };
}
