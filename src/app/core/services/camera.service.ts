import { Injectable } from '@angular/core';

export interface ProcessedPhoto {
  blob: Blob;
  previewUrl: string;
}

export interface PhotoProcessResult {
  ok: boolean;
  photo?: ProcessedPhoto;
  error?: string;
}

export interface QrScanResult {
  ok: boolean;
  supported: boolean;
  rawValue?: string;
  message: string;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Adaptador de hardware para cámara, optimización de fotos y escáner QR.
 * Regla clave: los componentes nunca usan FileReader, Canvas ni BarcodeDetector directamente.
 */
@Injectable({ providedIn: 'root' })
export class CameraService {
  get supportsQrDetector(): boolean {
    return typeof window !== 'undefined' && 'BarcodeDetector' in window;
  }

  /** Valida formato (JPG/PNG/WEBP <= 10 MB), optimiza tamaño y devuelve Blob + previewUrl. */
  async processPhotoFile(file: File, maxDim = 1280, quality = 0.82): Promise<PhotoProcessResult> {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return { ok: false, error: 'Formato no permitido. Usa JPG, PNG o WEBP' };
    }
    if (file.size > MAX_SIZE_BYTES) {
      return { ok: false, error: 'La imagen pesa más de 10 MB. Selecciona una imagen más pequeña.' };
    }

    const blob = await this.optimizeImage(file, maxDim, quality);
    const previewUrl = URL.createObjectURL(blob);
    return { ok: true, photo: { blob, previewUrl } };
  }

  revokePreview(url: string | null | undefined): void {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }

  /** Escanea un código QR desde una imagen capturada con la cámara del dispositivo. */
  async scanCampusQr(file: File): Promise<QrScanResult> {
    const BD = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (img: ImageBitmap) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    if (!BD) {
      return {
        ok: false,
        supported: false,
        message: 'Tu navegador no soporta la lectura directa de códigos QR.'
      };
    }

    try {
      const bitmap = await createImageBitmap(file);
      try {
        const codes = await new BD({ formats: ['qr_code'] }).detect(bitmap);
        if (!codes.length) {
          return { ok: false, supported: true, message: 'No se encontró ningún código QR en la imagen' };
        }
        const rawValue = codes[0].rawValue || '';
        if (/findit/i.test(rawValue)) {
          return { ok: true, supported: true, rawValue, message: 'Campus verificado' };
        }
        return { ok: false, supported: true, rawValue, message: 'Este QR no corresponde a un campus Findit' };
      } finally {
        bitmap.close();
      }
    } catch {
      return { ok: false, supported: true, message: 'No se pudo leer la imagen del código QR' };
    }
  }

  private async optimizeImage(file: File, maxDim: number, quality: number): Promise<Blob> {
    try {
      const imgUrl = URL.createObjectURL(file);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('No se pudo leer la imagen'));
          el.src = imgUrl;
        });

        let { width, height } = img;
        if (width <= maxDim && height <= maxDim && file.size <= 500 * 1024) {
          return file;
        }
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return file;
        ctx.drawImage(img, 0, 0, width, height);

        const mime = file.type === 'image/png' ? 'image/webp' : file.type;
        const compressed = await new Promise<Blob | null>(resolve =>
          canvas.toBlob(b => resolve(b), mime, quality)
        );
        return compressed && compressed.size < file.size ? compressed : file;
      } finally {
        URL.revokeObjectURL(imgUrl);
      }
    } catch {
      return file;
    }
  }
}
