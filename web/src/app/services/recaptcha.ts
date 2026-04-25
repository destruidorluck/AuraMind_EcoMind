const RECAPTCHA_SCRIPT_ID = "google-recaptcha-v2";
const RECAPTCHA_API_URL = "https://www.google.com/recaptcha/api.js";
const recaptchaSiteKey = (process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || "").trim();

let recaptchaClientPromise: Promise<Grecaptcha> | null = null;

function createRecaptchaError(message: string) {
  const error = new Error(message);
  console.error("[reCAPTCHA Error]", message);
  return error;
}

export const hasRecaptchaSiteKey = recaptchaSiteKey.length > 0;

export const getRecaptchaSiteKey = () => {
  if (!recaptchaSiteKey) {
    console.warn("[reCAPTCHA] Site key not configured in NEXT_PUBLIC_RECAPTCHA_SITE_KEY");
  }
  return recaptchaSiteKey;
};

export function loadRecaptchaClient(): Promise<Grecaptcha> {
  if (!hasRecaptchaSiteKey) {
    const error = "A validacao de seguranca nao esta disponivel no momento.";
    console.error("[reCAPTCHA]", error, "Site key:", recaptchaSiteKey);
    return Promise.reject(createRecaptchaError(error));
  }

  if (window.grecaptcha) {
    console.log("[reCAPTCHA] Already loaded");
    return Promise.resolve(window.grecaptcha);
  }

  if (recaptchaClientPromise) {
    console.log("[reCAPTCHA] Using existing promise");
    return recaptchaClientPromise;
  }

  recaptchaClientPromise = new Promise((resolve, reject) => {
    const existingScript = document.getElementById(RECAPTCHA_SCRIPT_ID) as HTMLScriptElement | null;

    const rejectWith = (message: string) => {
      console.error("[reCAPTCHA Error]", message);
      recaptchaClientPromise = null;
      reject(createRecaptchaError(message));
    };

    const finalizeLoad = () => {
      if (!window.grecaptcha) {
        rejectWith("O cliente do reCAPTCHA nao ficou disponivel apos o carregamento.");
        return;
      }

      console.log("[reCAPTCHA] Successfully loaded");
      resolve(window.grecaptcha);
    };

    if (existingScript) {
      console.log("[reCAPTCHA] Script already exists, waiting for load");
      existingScript.addEventListener("load", finalizeLoad, { once: true });
      existingScript.addEventListener(
        "error",
        () => rejectWith("Nao foi possivel carregar o script do reCAPTCHA (existing script error)."),
        { once: true },
      );
      return;
    }

    console.log("[reCAPTCHA] Creating new script element", "URL:", `${RECAPTCHA_API_URL}?render=explicit`);
    const script = document.createElement("script");
    script.id = RECAPTCHA_SCRIPT_ID;
    script.async = true;
    script.defer = true;
    script.src = `${RECAPTCHA_API_URL}?render=explicit`;
    script.onload = finalizeLoad;
    script.onerror = () => rejectWith("Nao foi possivel carregar o script do reCAPTCHA (new script error).");
    document.head.appendChild(script);
    console.log("[reCAPTCHA] Script appended to head");
  });

  return recaptchaClientPromise;
}
