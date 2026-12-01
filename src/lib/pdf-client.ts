'use client';

import type { PDFDocumentProxy } from 'pdfjs-dist';

let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null;
const docCache = new Map<string, Promise<PDFDocumentProxy>>();

export async function getPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((mod) => {
      if (typeof window !== 'undefined' && mod.GlobalWorkerOptions) {
        mod.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      }
      return mod;
    });
  }
  return pdfjsPromise;
}

export async function loadPdfDocument(pdfUrl: string): Promise<PDFDocumentProxy> {
  const cached = docCache.get(pdfUrl);
  if (cached) return cached;

  const promise = (async () => {
    const pdfjs = await getPdfJs();
    const loadingTask = pdfjs.getDocument({
      url: pdfUrl,
      cMapPacked: true,
    });
    return loadingTask.promise;
  })();

  docCache.set(pdfUrl, promise);
  promise.catch(() => {
    docCache.delete(pdfUrl);
  });
  return promise;
}
