declare module "*.png" {
  const src: string;
  export default src;
}

declare module "*.jpg" {
  const src: string;
  export default src;
}

declare module "*.jpeg" {
  const src: string;
  export default src;
}

declare module "*.svg" {
  const src: string;
  export default src;
}

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_SUPABASE_AVATAR_BUCKET?: string;
  readonly VITE_SUPABASE_PROFILES_TABLE?: string;
  readonly VITE_SUPABASE_AVATAR_PREFIX?: string;
  readonly VITE_RECAPTCHA_SITE_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface GrecaptchaExecuteOptions {
  action: string;
}

interface Grecaptcha {
  ready(callback: () => void): void;
  execute(siteKey: string, options: GrecaptchaExecuteOptions): Promise<string>;
}

interface Window {
  grecaptcha?: Grecaptcha;
  onYouTubeIframeAPIReady?: () => void;
  YT?: any;
}
