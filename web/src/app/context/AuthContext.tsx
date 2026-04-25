'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Provider, Session, User as SupabaseUser } from "@supabase/supabase-js";
import { getSupabaseClient, hasSupabaseClientConfig } from "../services/supabaseClient";
import { getProfileRecord, upsertProfileRecord, type SupabaseProfileRecord } from "../services/supabaseProfile";

type AuthProvider = "email" | "phone" | "google" | "microsoft" | "apple" | "github";
type OAuthAuthProvider = Extract<AuthProvider, "google" | "microsoft" | "apple" | "github">;

type AuthUser = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  provider: AuthProvider;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  cep: string | null;
};

type RegisterResult = {
  user: AuthUser | null;
  requiresEmailConfirmation: boolean;
};

type AuthContextValue = {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoadingAuth: boolean;
  loginWithEmail: (email: string, password: string, captchaToken?: string) => Promise<AuthUser>;
  registerWithEmail: (email: string, password: string, name: string) => Promise<RegisterResult>;
  requestPasswordRecovery: (email: string, captchaToken?: string) => Promise<void>;
  requestPhoneOtp: (phone: string) => Promise<string>;
  verifyPhoneOtp: (phone: string, token: string) => Promise<AuthUser>;
  loginWithProvider: (provider: OAuthAuthProvider) => Promise<void>;
  updateUserProfile: (updates: Partial<Pick<AuthUser, "name" | "avatarUrl" | "phone" | "address" | "city" | "state" | "cep">>) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const oauthProviderMap: Record<OAuthAuthProvider, Provider> = {
  google: "google",
  microsoft: "azure",
  apple: "apple",
  github: "github",
};

const normalizeSpaces = (value: string) => value.trim().replace(/\s+/g, " ");
const normalizeEmail = (value: string) => value.trim().toLowerCase();

const normalizePhoneForAuth = (value: string) => {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");

  if (!digits) {
    return trimmed;
  }

  if (trimmed.startsWith("+")) {
    return `+${digits}`;
  }

  if (digits.startsWith("55") && digits.length >= 12) {
    return `+${digits}`;
  }

  if (digits.length === 10 || digits.length === 11) {
    return `+55${digits}`;
  }

  return `+${digits}`;
};

const toTitleCase = (value: string) =>
  value
    .split(" ")
    .filter(Boolean)
    .map((chunk) => chunk[0].toUpperCase() + chunk.slice(1).toLowerCase())
    .join(" ");

const displayNameFromEmail = (email: string) => {
  const [localPart] = normalizeEmail(email).split("@");
  return toTitleCase(localPart.replace(/[._-]+/g, " "));
};

const stringToHue = (value: string) => {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = value.charCodeAt(index) + ((hash << 5) - hash);
  }
  return Math.abs(hash) % 360;
};

const createAvatarDataUrl = (name: string) => {
  const cleanedName = normalizeSpaces(name);
  const initials =
    cleanedName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "AU";

  const hue = stringToHue(cleanedName);
  const gradientA = `hsl(${hue}, 80%, 56%)`;
  const gradientB = `hsl(${(hue + 40) % 360}, 80%, 48%)`;

  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='128' height='128' viewBox='0 0 128 128'>
  <defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0%' stop-color='${gradientA}'/><stop offset='100%' stop-color='${gradientB}'/></linearGradient></defs>
  <rect width='128' height='128' rx='64' fill='url(#g)'/>
  <text x='50%' y='56%' dominant-baseline='middle' text-anchor='middle' font-family='Arial, sans-serif' font-size='46' font-weight='700' fill='white'>${initials}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

const extractAvatarFromMetadata = (supabaseUser: SupabaseUser) => {
  const metadata = supabaseUser.user_metadata || {};
  const avatarValue = metadata.avatar_url || metadata.avatarUrl || metadata.picture;
  return typeof avatarValue === "string" && avatarValue ? avatarValue : null;
};

const mapProvider = (provider: string | undefined): AuthProvider => {
  switch (provider) {
    case "phone":
      return "phone";
    case "google":
      return "google";
    case "azure":
      return "microsoft";
    case "apple":
      return "apple";
    case "github":
      return "github";
    default:
      return "email";
  }
};

const getDisplayName = (supabaseUser: SupabaseUser, profile?: SupabaseProfileRecord | null) => {
  const metadata = supabaseUser.user_metadata || {};

  const profileName = profile?.full_name ? normalizeSpaces(profile.full_name) : "";
  if (profileName) return profileName;

  const metadataName = [metadata.full_name, metadata.name]
    .find((value) => typeof value === "string" && normalizeSpaces(value).length > 0);

  if (typeof metadataName === "string") {
    return normalizeSpaces(metadataName);
  }

  if (supabaseUser.email) {
    return displayNameFromEmail(supabaseUser.email);
  }

  return "Usuario Aura";
};

const buildAuthUser = (supabaseUser: SupabaseUser, profile?: SupabaseProfileRecord | null): AuthUser => {
  const name = getDisplayName(supabaseUser, profile);
  const avatarUrl = profile?.avatar_url || extractAvatarFromMetadata(supabaseUser) || createAvatarDataUrl(name);
  const emailOrPhone = profile?.email || supabaseUser.email || profile?.phone || supabaseUser.phone || "";
  const provider = mapProvider(supabaseUser.app_metadata?.provider);

  return {
    id: supabaseUser.id,
    name,
    email: emailOrPhone,
    avatarUrl,
    provider,
    phone: profile?.phone || supabaseUser.phone || null,
    address: profile?.address || null,
    city: profile?.city || null,
    state: profile?.state || null,
    cep: profile?.cep || null,
  };
};

const toProfilePayload = (supabaseUser: SupabaseUser, profile?: SupabaseProfileRecord | null) => {
  const provider = mapProvider(supabaseUser.app_metadata?.provider);
  const nextName = getDisplayName(supabaseUser, profile);
  const nextAvatarUrl = profile?.avatar_url || extractAvatarFromMetadata(supabaseUser) || null;

  return {
    email: supabaseUser.email ? normalizeEmail(supabaseUser.email) : profile?.email || null,
    full_name: nextName,
    phone: supabaseUser.phone || profile?.phone || null,
    address: profile?.address || null,
    city: profile?.city || null,
    state: profile?.state || null,
    cep: profile?.cep || null,
    avatar_url: nextAvatarUrl,
    provider,
  };
};

const profileNeedsSync = (profile: SupabaseProfileRecord | null, payload: ReturnType<typeof toProfilePayload>) => {
  if (!profile) {
    return true;
  }

  return (
    profile.email !== payload.email ||
    profile.full_name !== payload.full_name ||
    profile.phone !== payload.phone ||
    profile.address !== payload.address ||
    profile.city !== payload.city ||
    profile.state !== payload.state ||
    profile.cep !== payload.cep ||
    profile.avatar_url !== payload.avatar_url ||
    profile.provider !== payload.provider
  );
};

async function resolveUserFromSession(session: Session | null): Promise<AuthUser | null> {
  if (!session?.user) {
    return null;
  }

  const currentUser = session.user;

  try {
    const existingProfile = await getProfileRecord(currentUser.id);
    const payload = toProfilePayload(currentUser, existingProfile);

    if (!profileNeedsSync(existingProfile, payload)) {
      return buildAuthUser(currentUser, existingProfile);
    }

    const result = await upsertProfileRecord(currentUser.id, payload);
    return buildAuthUser(currentUser, result.profile || existingProfile);
  } catch (error) {
    console.warn("Falha ao sincronizar perfil com Supabase:", error);
    return buildAuthUser(currentUser);
  }
}

function getRedirectUrl(pathname: string) {
  return `${window.location.origin}${pathname}`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);

  useEffect(() => {
    const supabase = getSupabaseClient();
    let isMounted = true;

    if (!supabase) {
      setIsLoadingAuth(false);
      return () => {
        isMounted = false;
      };
    }

    const syncSession = async (session: Session | null) => {
      if (!isMounted) return;

      setIsLoadingAuth(true);
      const nextUser = await resolveUserFromSession(session);

      if (!isMounted) return;

      setUser(nextUser);
      setIsLoadingAuth(false);
    };

    void supabase.auth
      .getSession()
      .then(async ({ data, error }) => {
        if (!isMounted) return;

        if (error) {
          console.warn("Falha ao recuperar sessao do Supabase:", error);
          setUser(null);
          setIsLoadingAuth(false);
          return;
        }

        await syncSession(data.session);
      })
      .catch((error) => {
        if (!isMounted) return;
        console.warn("Falha ao iniciar autenticacao:", error);
        setUser(null);
        setIsLoadingAuth(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void syncSession(session);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const loginWithEmail = async (email: string, password: string, captchaToken?: string) => {
    const supabase = getSupabaseClient();

    if (!supabase || !hasSupabaseClientConfig) {
      throw new Error("Supabase nao configurado para login.");
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizeEmail(email),
      password,
      ...(captchaToken
        ? {
          options: {
            captchaToken,
          },
        }
        : {}),
    });

    if (error) {
      throw new Error(error.message);
    }

    const nextUser = await resolveUserFromSession(data.session);

    if (!nextUser) {
      throw new Error("Nao foi possivel carregar o usuario autenticado.");
    }

    setUser(nextUser);
    return nextUser;
  };

  const registerWithEmail = async (email: string, password: string, name: string) => {
    const supabase = getSupabaseClient();

    if (!supabase || !hasSupabaseClientConfig) {
      throw new Error("Supabase nao configurado para cadastro.");
    }

    const normalizedEmail = normalizeEmail(email);
    const normalizedName = normalizeSpaces(name);

    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        emailRedirectTo: getRedirectUrl("/conta"),
        data: {
          full_name: normalizedName,
        },
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data.session) {
      return {
        user: null,
        requiresEmailConfirmation: true,
      };
    }

    const nextUser = await resolveUserFromSession(data.session);

    if (!nextUser) {
      throw new Error("Nao foi possivel preparar a sessao apos o cadastro.");
    }

    setUser(nextUser);

    return {
      user: nextUser,
      requiresEmailConfirmation: false,
    };
  };

  const requestPasswordRecovery = async (email: string, captchaToken?: string) => {
    const supabase = getSupabaseClient();

    if (!supabase || !hasSupabaseClientConfig) {
      throw new Error("Supabase nao configurado para recuperar senha.");
    }

    const { error } = await supabase.auth.resetPasswordForEmail(normalizeEmail(email), {
      redirectTo: getRedirectUrl("/login"),
      ...(captchaToken ? { captchaToken } : {}),
    });

    if (error) {
      throw new Error(error.message);
    }
  };

  const requestPhoneOtp = async (phone: string) => {
    const supabase = getSupabaseClient();

    if (!supabase || !hasSupabaseClientConfig) {
      throw new Error("Supabase nao configurado para login por telefone.");
    }

    const normalizedPhone = normalizePhoneForAuth(phone);

    const { error } = await supabase.auth.signInWithOtp({
      phone: normalizedPhone,
      options: {
        shouldCreateUser: true,
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    return normalizedPhone;
  };

  const verifyPhoneOtp = async (phone: string, token: string) => {
    const supabase = getSupabaseClient();

    if (!supabase || !hasSupabaseClientConfig) {
      throw new Error("Supabase nao configurado para validar o codigo SMS.");
    }

    const normalizedPhone = normalizePhoneForAuth(phone);

    const { data, error } = await supabase.auth.verifyOtp({
      phone: normalizedPhone,
      token: token.trim(),
      type: "sms",
    });

    if (error) {
      throw new Error(error.message);
    }

    const nextUser = await resolveUserFromSession(data.session);

    if (!nextUser) {
      throw new Error("Nao foi possivel carregar o usuario autenticado por telefone.");
    }

    setUser(nextUser);
    return nextUser;
  };

  const loginWithProvider = async (provider: OAuthAuthProvider) => {
    const supabase = getSupabaseClient();

    if (!supabase || !hasSupabaseClientConfig) {
      throw new Error("Supabase nao configurado para login social.");
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: oauthProviderMap[provider],
      options: {
        redirectTo: getRedirectUrl("/conta"),
      },
    });

    if (error) {
      throw new Error(error.message);
    }
  };

  const refreshUser = async () => {
    const supabase = getSupabaseClient();

    if (!supabase || !hasSupabaseClientConfig) {
      return;
    }

    setIsLoadingAuth(true);
    const { data, error } = await supabase.auth.getSession();

    if (error) {
      setIsLoadingAuth(false);
      throw new Error(error.message);
    }

    const nextUser = await resolveUserFromSession(data.session);
    setUser(nextUser);
    setIsLoadingAuth(false);
  };

  const updateUserProfile = (updates: Partial<Pick<AuthUser, "name" | "avatarUrl" | "phone" | "address" | "city" | "state" | "cep">>) => {
    setUser((previousUser) => {
      if (!previousUser) return previousUser;

      const nextName = updates.name ? normalizeSpaces(updates.name) : previousUser.name;
      return {
        ...previousUser,
        ...updates,
        name: nextName,
      };
    });
  };

  const logout = async () => {
    const supabase = getSupabaseClient();

    if (!supabase || !hasSupabaseClientConfig) {
      setUser(null);
      return;
    }

    const { error } = await supabase.auth.signOut();

    if (error) {
      throw new Error(error.message);
    }

    setUser(null);
  };

  const value: AuthContextValue = {
    user,
    isAuthenticated: !!user,
    isLoadingAuth,
    loginWithEmail,
    registerWithEmail,
    requestPasswordRecovery,
    requestPhoneOtp,
    verifyPhoneOtp,
    loginWithProvider,
    updateUserProfile,
    refreshUser,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return context;
}
