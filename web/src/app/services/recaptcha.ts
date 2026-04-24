const RECAPTCHA_SCRIPT_ID = "google-recaptcha-v2";
const RECAPTCHA_API_URL = "https://www.google.com/recaptcha/api.js";
const recaptchaSiteKey = (import.meta.env.VITE_RECAPTCHA_SITE_KEY || "").trim();

let recaptchaClientPromise: Promise<Grecaptcha> | null = null;

function createRecaptchaError(message: string) {
  return new Error(message);
}

export const hasRecaptchaSiteKey = recaptchaSiteKey.length > 0;

export const getRecaptchaSiteKey = () => recaptchaSiteKey;

export function loadRecaptchaClient(): Promise<Grecaptcha> {
  if (!hasRecaptchaSiteKey) {
    return Promise.reject(createRecaptchaError("A validacao de seguranca nao esta disponivel no momento."));
  }

  if (window.grecaptcha) {
    return Promise.resolve(window.grecaptcha);
  }

  if (recaptchaClientPromise) {
    return recaptchaClientPromise;
  }

  recaptchaClientPromise = new Promise((resolve, reject) => {
    const existingScript = document.getElementById(RECAPTCHA_SCRIPT_ID) as HTMLScriptElement | null;

    const rejectWith = (message: string) => {
      recaptchaClientPromise = null;
      reject(createRecaptchaError(message));
    };

    const finalizeLoad = () => {
      if (!window.grecaptcha) {
        rejectWith("O cliente do reCAPTCHA nao ficou disponivel apos o carregamento.");
        return;
      }

      resolve(window.grecaptcha);
    };

    if (existingScript) {
      existingScript.addEventListener("load", finalizeLoad, { once: true });
      existingScript.addEventListener(
        "error",
        () => rejectWith("Nao foi possivel carregar o script do reCAPTCHA."),
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.id = RECAPTCHA_SCRIPT_ID;
    script.async = true;
    script.defer = true;
    script.src = `${RECAPTCHA_API_URL}?render=explicit`;
    script.onload = finalizeLoad;
    script.onerror = () => rejectWith("Nao foi possivel carregar o script do reCAPTCHA.");
    document.head.appendChild(script);
  });

  return recaptchaClientPromise;
}
