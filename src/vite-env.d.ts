/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_SITE_URL?: string;
  readonly VITE_GATE?: 'off' | 'link';
  readonly VITE_X_HANDLE?: string;
}
