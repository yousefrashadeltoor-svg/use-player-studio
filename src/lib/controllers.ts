/** Bridge between global store/AI commands and the mounted media components. */

export interface VideoController {
  play(): void;
  pause(): void;
  toggle(): void;
  seek(seconds: number): void;
  seekBy(delta: number): void;
  setVolume(volume: number): void;
  setBrightness(value: number): void;
  setFilter(filterId: string): void;
  setMini(mini: boolean): void;
  exit(): void;
  captureFrame(): Promise<void>;
  exportSegment(): Promise<void>;
  element(): HTMLVideoElement | null;
}

let videoController: VideoController | null = null;

export function registerVideoController(controller: VideoController | null): void {
  videoController = controller;
}

export function getVideoController(): VideoController | null {
  return videoController;
}

export interface DocumentController {
  goToPage(page: number): void;
  zoomBy(delta: number): void;
  currentPage(): number;
}

let documentController: DocumentController | null = null;

export function registerDocumentController(controller: DocumentController | null): void {
  documentController = controller;
}

export function getDocumentController(): DocumentController | null {
  return documentController;
}
