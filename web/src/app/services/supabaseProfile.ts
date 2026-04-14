import {
  getSupabaseClient,
  hasSupabaseClientConfig,
  SUPABASE_AVATAR_BUCKET,
  SUPABASE_AVATAR_PREFIX,
  SUPABASE_PROFILES_TABLE,
  SUPABASE_URL,
} from "./supabaseClient";

export type SupabaseProfileRecord = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  cep: string | null;
  avatar_url: string | null;
  provider: string | null;
  created_at: string | null;
  updated_at: string | null;
};

type UploadAvatarResult = {
  avatarUrl: string;
  persistedInSupabase: boolean;
  warning?: string;
};

type ProfileUpdateResult = {
  persistedInSupabase: boolean;
  warning?: string;
};

type UpsertProfileResult = ProfileUpdateResult & {
  profile: SupabaseProfileRecord | null;
};

const PROFILE_SELECT = "id, email, full_name, phone, address, city, state, cep, avatar_url, provider, created_at, updated_at";
const defaultSupabaseUrl = "https://<project-ref>.supabase.co";
const missingConfigWarning = "Nao foi possivel sincronizar seus dados agora.";

export const supabaseProfilePaths = {
  storageObjectPathPattern: `${SUPABASE_AVATAR_PREFIX}/{user_id}/avatar-{timestamp}.{ext}`,
  storageUploadEndpoint: `${SUPABASE_URL || defaultSupabaseUrl}/storage/v1/object/${SUPABASE_AVATAR_BUCKET}/{object_path}`,
  storagePublicUrlPattern: `${SUPABASE_URL || defaultSupabaseUrl}/storage/v1/object/public/${SUPABASE_AVATAR_BUCKET}/{object_path}`,
  profileUpdateEndpoint: `${SUPABASE_URL || defaultSupabaseUrl}/rest/v1/${SUPABASE_PROFILES_TABLE}?id=eq.{user_id}`,
};

export const hasSupabaseProfileConfig = hasSupabaseClientConfig;

const getFileExtension = (file: File) => {
  const byName = file.name.split(".").pop()?.toLowerCase();
  if (byName) return byName;
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  if (file.type === "image/jpeg") return "jpg";
  return "bin";
};

const toSupabaseErrorMessage = (error: { message?: string } | null | undefined, fallback: string) => {
  if (error?.message) return String(error.message);
  return fallback;
};

export async function getProfileRecord(userId: string): Promise<SupabaseProfileRecord | null> {
  const supabase = getSupabaseClient();

  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from(SUPABASE_PROFILES_TABLE)
    .select(PROFILE_SELECT)
    .eq("id", userId)
    .maybeSingle<SupabaseProfileRecord>();

  if (error) {
    const message = toSupabaseErrorMessage(error, "erro desconhecido");
    console.warn("Falha ao ler perfil no Supabase:", message);
    throw new Error("Nao foi possivel carregar seu perfil agora.");
  }

  return data;
}

export async function upsertProfileRecord(
  userId: string,
  fields: Record<string, string | number | boolean | null>,
): Promise<UpsertProfileResult> {
  const supabase = getSupabaseClient();

  if (!supabase) {
    return {
      profile: null,
      persistedInSupabase: false,
      warning: missingConfigWarning,
    };
  }

  const { data, error } = await supabase
    .from(SUPABASE_PROFILES_TABLE)
    .upsert(
      {
        id: userId,
        ...fields,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    )
    .select(PROFILE_SELECT)
    .maybeSingle<SupabaseProfileRecord>();

  if (error) {
    const message = toSupabaseErrorMessage(error, "erro desconhecido");
    console.warn("Falha ao salvar perfil no Supabase:", message);
    return {
      profile: null,
      persistedInSupabase: false,
      warning: "Nao foi possivel salvar seus dados agora.",
    };
  }

  return {
    profile: data,
    persistedInSupabase: true,
  };
}

export async function uploadAvatarAndSyncProfile(userId: string, file: File): Promise<UploadAvatarResult> {
  const extension = getFileExtension(file);
  const objectPath = `${SUPABASE_AVATAR_PREFIX}/${userId}/avatar-${Date.now()}.${extension}`;
  const supabase = getSupabaseClient();

  if (!supabase) {
    return {
      avatarUrl: URL.createObjectURL(file),
      persistedInSupabase: false,
      warning: missingConfigWarning,
    };
  }

  const { error: uploadError } = await supabase.storage.from(SUPABASE_AVATAR_BUCKET).upload(objectPath, file, {
    upsert: true,
    contentType: file.type || "application/octet-stream",
  });

  if (uploadError) {
    const message = toSupabaseErrorMessage(uploadError, "erro desconhecido");
    console.warn("Falha ao enviar avatar para o Supabase Storage:", message);
    throw new Error("Nao foi possivel enviar sua imagem agora.");
  }

  const {
    data: { publicUrl: avatarUrl },
  } = supabase.storage.from(SUPABASE_AVATAR_BUCKET).getPublicUrl(objectPath);

  const profileResult = await upsertProfileRecord(userId, { avatar_url: avatarUrl });

  if (profileResult.warning) {
    return {
      avatarUrl,
      persistedInSupabase: false,
      warning: "Imagem enviada, mas nao foi possivel concluir a atualizacao do perfil agora.",
    };
  }

  return {
    avatarUrl,
    persistedInSupabase: true,
  };
}

export async function updateProfileRecord(
  userId: string,
  fields: Record<string, string | number | boolean | null>,
): Promise<ProfileUpdateResult> {
  const profileResult = await upsertProfileRecord(userId, fields);

  return {
    persistedInSupabase: profileResult.persistedInSupabase,
    warning: profileResult.warning,
  };
}
