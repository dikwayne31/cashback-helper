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

async function canvasToJpegBase64(
  canvas: HTMLCanvasElement,
  quality: number,
  fileName: string
): Promise<string> {
  if (typeof canvas.toBlob === 'function') {
    const blob = await new Promise<Blob | null>((resolve) => {
      try {
        canvas.toBlob((result) => resolve(result), 'image/jpeg', quality);
      } catch {
        resolve(null);
      }
    });

    if (blob) {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            resolve(reader.result);
          } else {
            reject(new Error(`Не удалось сжать изображение «${fileName}»`));
          }
        };
        reader.onerror = () =>
          reject(new Error(`Не удалось сжать изображение «${fileName}»`));
        reader.readAsDataURL(blob);
      });

      const commaIndex = dataUrl.indexOf(',');
      if (commaIndex === -1) {
        throw new Error(`Не удалось сжать изображение «${fileName}»`);
      }
      return dataUrl.slice(commaIndex + 1);
    }
  }

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  const commaIndex = dataUrl.indexOf(',');
  if (commaIndex === -1) {
    throw new Error(`Не удалось сжать изображение «${fileName}»`);
  }
  return dataUrl.slice(commaIndex + 1);
}

export async function compressImageToJpegBase64(
  file: File,
  maxDimension = 1200,
  quality = 0.75
): Promise<CompressedImage> {
  let bitmap: ImageBitmap | null = null;
  let fallback: { image: HTMLImageElement; cleanup: () => void } | null = null;
  let canvas: HTMLCanvasElement | null = null;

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

    const data = await canvasToJpegBase64(canvas, quality, file.name);
    return {
      mimeType: 'image/jpeg',
      data,
    };
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    if (bitmap) {
      bitmap.close();
    }
    if (fallback) {
      fallback.cleanup();
    }
  }
}
