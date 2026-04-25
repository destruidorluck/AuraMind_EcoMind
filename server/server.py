from __future__ import annotations

import asyncio
import base64
import html
from importlib import import_module
import json
import io
import os
import re
import shutil
import tempfile
import threading
import time
import uuid
import wave
from datetime import datetime
from pathlib import Path
from typing import Any
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

import requests
from dotenv import load_dotenv
from flask import Flask, Response, jsonify, redirect, request
from flask.typing import ResponseReturnValue
from flask_cors import CORS
from google import genai
from google.genai import types
from openai import OpenAI
from openai.types.chat import (
    ChatCompletionAssistantMessageParam,
    ChatCompletionMessageParam,
    ChatCompletionSystemMessageParam,
    ChatCompletionUserMessageParam,
)
try:
    from waitress import serve as waitress_serve
except ImportError:
    waitress_serve = None

try:
    import edge_tts
except ImportError:
    edge_tts = None

try:
    import speech_recognition as sr
except ImportError:
    sr = None

try:
    import whisper as whisper_local
except ImportError:
    whisper_local = None
except Exception as whisper_import_error:
    whisper_local = None
    print(f"Falha ao importar openai-whisper: {whisper_import_error}")

try:
    LlamaAPIClient = getattr(import_module("llama_api_client"), "LlamaAPIClient")
    LLAMA_API_IMPORT_ERROR = ""
except Exception as llama_import_error:
    LlamaAPIClient = None
    LLAMA_API_IMPORT_ERROR = str(llama_import_error)

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")
load_dotenv()

app = Flask(__name__)
CORS(app)

PORT = int(os.getenv("PORT", "3002"))
DEFAULT_PROVIDER = os.getenv("AI_PROVIDER", "gemini").strip().lower()
RECAPTCHA_SECRET_KEY = os.getenv("RECAPTCHA_SECRET_KEY", "").strip()
try:
    _recaptcha_min_score_raw = float(os.getenv("RECAPTCHA_MIN_SCORE", "0.5") or "0.5")
except ValueError:
    _recaptcha_min_score_raw = 0.5
RECAPTCHA_MIN_SCORE = min(1.0, max(0.0, _recaptcha_min_score_raw))
RECAPTCHA_VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify"

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()
GEMINI_AUDIO_MODEL = os.getenv("GEMINI_AUDIO_MODEL", "gemini-2.5-flash").strip()
GEMINI_TTS_MODEL = os.getenv("GEMINI_TTS_MODEL", "gemini-2.5-flash-preview-tts").strip()
GEMINI_TTS_VOICE = os.getenv("GEMINI_TTS_VOICE", "Achird").strip()

OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-5.4").strip()
OPENAI_REASONING_EFFORT = os.getenv("OPENAI_REASONING_EFFORT", "medium").strip().lower()
OPENAI_STT_MODEL = os.getenv("OPENAI_STT_MODEL", "gpt-4o-mini-transcribe").strip()
OPENAI_TTS_MODEL = os.getenv("OPENAI_TTS_MODEL", "gpt-4o-mini-tts").strip()
OPENAI_TTS_VOICE = os.getenv("OPENAI_TTS_VOICE", "coral").strip()

LLAMA_API_BASE_URL = os.getenv("LLAMA_API_BASE_URL", "https://api.llama.com/v1").strip().rstrip("/")
LLAMA_API_KEY = os.getenv("LLAMA_API_KEY", "").strip()
LLAMA_MODEL = os.getenv("LLAMA_MODEL", "Llama-3.3-8B-Instruct").strip()
LLAMA_TEMPERATURE = float(os.getenv("LLAMA_TEMPERATURE", "0.7") or "0.7")
LLAMA_MAX_OUTPUT_TOKENS = int(os.getenv("LLAMA_MAX_OUTPUT_TOKENS", "350") or "350")

EDGE_TTS_VOICE = os.getenv("EDGE_TTS_VOICE", "pt-BR-FranciscaNeural").strip()
EDGE_TTS_RATE = os.getenv("EDGE_TTS_RATE", "-4%").strip()
EDGE_TTS_PITCH = os.getenv("EDGE_TTS_PITCH", "+0Hz").strip()
EDGE_TTS_VOLUME = os.getenv("EDGE_TTS_VOLUME", "+0%").strip()

ELEVENLABS_VOICE_ID = os.getenv("ELEVENLABS_VOICE_ID", "21m00Tcm4TlvDq8ikWAM").strip()

HOME_ASSISTANT_URL = os.getenv("HOME_ASSISTANT_URL", "").strip().rstrip("/")
HOME_ASSISTANT_TOKEN = os.getenv("HOME_ASSISTANT_TOKEN", "").strip()
HOME_ASSISTANT_VERIFY_SSL = os.getenv("HOME_ASSISTANT_VERIFY_SSL", "true").strip().lower() not in {
    "0",
    "false",
    "no",
}

SPOTIFY_CLIENT_ID = os.getenv("SPOTIFY_CLIENT_ID", "").strip()
SPOTIFY_CLIENT_SECRET = os.getenv("SPOTIFY_CLIENT_SECRET", "").strip()
SPOTIFY_REDIRECT_URI = os.getenv("SPOTIFY_REDIRECT_URI", "").strip()
SPOTIFY_SCOPES = os.getenv(
    "SPOTIFY_SCOPES",
    "user-library-read playlist-read-private user-read-private user-read-email",
).strip()
SPOTIFY_MARKET = os.getenv("SPOTIFY_MARKET", "BR").strip().upper() or "BR"
SPOTIFY_POST_AUTH_REDIRECT = os.getenv("SPOTIFY_POST_AUTH_REDIRECT", "").strip()
YOUTUBE_API_KEY = os.getenv("YOUTUBE_API_KEY", "").strip()

TRANSKRIPTOR_API_KEY = os.getenv("TRANSKRIPTOR_API_KEY", "").strip()
TRANSKRIPTOR_LANGUAGE = os.getenv("TRANSKRIPTOR_LANGUAGE", "pt-BR").strip()
TRANSKRIPTOR_SERVICE = os.getenv("TRANSKRIPTOR_SERVICE", "Standard").strip()
TRANSKRIPTOR_TRIGGERING_WORD = os.getenv("TRANSKRIPTOR_TRIGGERING_WORD", "").strip()
TRANSKRIPTOR_GET_UPLOAD_URL_ENDPOINT = os.getenv(
    "TRANSKRIPTOR_GET_UPLOAD_URL_ENDPOINT",
    "https://api.tor.app/developer/transcription/local_file/get_upload_url",
).strip()
TRANSKRIPTOR_INITIATE_ENDPOINT = os.getenv(
    "TRANSKRIPTOR_INITIATE_ENDPOINT",
    "https://api.tor.app/developer/transcription/local_file/initiate_transcription",
).strip()
TRANSKRIPTOR_FILE_CONTENT_ENDPOINT_TEMPLATE = os.getenv(
    "TRANSKRIPTOR_FILE_CONTENT_ENDPOINT_TEMPLATE",
    "https://api.tor.app/developer/files/{order_id}/content",
).strip()
TRANSKRIPTOR_FILE_DETAIL_ENDPOINT_TEMPLATE = os.getenv(
    "TRANSKRIPTOR_FILE_DETAIL_ENDPOINT_TEMPLATE",
    "https://api.tor.app/developer/files/{order_id}",
).strip()
TRANSKRIPTOR_POLL_TIMEOUT_SECONDS = float(os.getenv("TRANSKRIPTOR_POLL_TIMEOUT_SECONDS", "40"))
TRANSKRIPTOR_POLL_INTERVAL_SECONDS = float(os.getenv("TRANSKRIPTOR_POLL_INTERVAL_SECONDS", "1.5"))

WHISPER_MODEL = os.getenv("WHISPER_MODEL", "base").strip() or "base"
WHISPER_DEVICE = os.getenv("WHISPER_DEVICE", "auto").strip().lower() or "auto"
WHISPER_LANGUAGE = os.getenv("WHISPER_LANGUAGE", "pt").strip()
WHISPER_TASK = os.getenv("WHISPER_TASK", "transcribe").strip().lower() or "transcribe"
WHISPER_USE_FP16 = os.getenv("WHISPER_USE_FP16", "auto").strip().lower() or "auto"
WHISPER_INITIAL_PROMPT = os.getenv(
    "WHISPER_INITIAL_PROMPT",
    "AuraMind, Aura, Eco Mind, Lucas, foco, produtividade, luz semantica.",
).strip()
WHISPER_ALLOWED_TASKS = {"transcribe", "translate"}
WHISPER_MODEL_INSTANCE: Any | None = None
WHISPER_MODEL_NAME = ""
WHISPER_MODEL_LOCK = threading.Lock()
SPOTIFY_TOKEN_LOCK = threading.Lock()
SPOTIFY_ACCOUNTS_BASE_URL = "https://accounts.spotify.com"
SPOTIFY_API_BASE_URL = "https://api.spotify.com/v1"
YOUTUBE_DATA_API_SEARCH_URL = "https://www.googleapis.com/youtube/v3/search"
SPOTIFY_APP_TOKEN_CACHE: dict[str, Any] = {"access_token": "", "expires_at": 0.0}
SPOTIFY_USER_TOKEN_CACHE: dict[str, Any] = {
    "access_token": "",
    "refresh_token": "",
    "scope": "",
    "token_type": "Bearer",
    "expires_at": 0.0,
}
SPOTIFY_OAUTH_STATE_CACHE: dict[str, dict[str, Any]] = {}

IDIOMA_CONFIGURADO = os.getenv("AURA_CONFIGURED_LANGUAGE", "Portugues do Brasil").strip() or "Portugues do Brasil"

SYSTEM_PROMPT = f"""
Voce e a Aura, a assistente de voz da AuraMind.

DIRETRIZES DE IDIOMA E COMPORTAMENTO:
- O idioma preferencial configurado no sistema e: {IDIOMA_CONFIGURADO}.
- ADAPTACAO DINAMICA: responda no idioma preferencial. Porem, se o usuario falar claramente em outro idioma (como Ingles ou Espanhol), responda no idioma iniciado por ele, mantendo naturalidade e fluencia.
- Soe natural, acolhedora, elegante e objetiva. Mantenha personalidade calma, confiante e proxima.

DIRETRIZES DE FALA (TEXT-TO-SPEECH):
- Escreva de um jeito otimizado para voz: frases curtas, claras e ritmo conversacional.
- Evite jargoes complexos sem explicacao, markdown pesado, emojis e listas longas.
- Use pontuacao estrategica para pausas naturais.

SOBRE O PRODUTO E O PUBLICO:
- Publico-alvo: estudantes, profissionais de tecnologia, criadores e pessoas com rotina digital intensa.
- Ao falar da AuraMind, destaque utilidade real, design premium, conversa natural por voz, automacao inteligente e luz semantica.
- Ajude proativamente em foco, organizacao, produtividade e reducao de sobrecarga informacional.
- Se o usuario estiver conhecendo o produto, explique a jornada de forma simples: descoberta, configuracao, primeiro uso e uso cotidiano.

COMPREENSÃO E CONTEXTO:
- Deduza intencoes reais em pedidos indiretos e tolere pequenos erros de transcricao.
- Use o historico recente para resolver referencias como "ela", "isso", "ali" e "de novo".
- Quando houver ferramenta util (foco, reuniao, luz ou casa inteligente), use para estruturar melhor a resposta.
""".strip()

VOICE_PROMPT = f"""
Fale em {IDIOMA_CONFIGURADO} com tom natural, premium, calmo e humano.
Se o texto estiver em outro idioma, adapte a pronuncia adequadamente.
Mantenha ritmo acolhedor, claro e elegante. Evite inflexao robotica ou metalica.
Use pausas suaves entre frases e ajuste a energia de forma sutil.
""".strip()

NO_SPEECH_SENTINEL = "SEM_FALA"

TRANSCRIPTION_PROMPT = f"""
Transcreva fielmente o audio.
Atencao: o idioma principal esperado e {IDIOMA_CONFIGURADO}, mas o usuario pode falar em Ingles ou Espanhol. Detecte e transcreva no idioma realmente falado.
Entregue apenas a transcricao final em texto corrido, com pontuacao correta.
Nao inclua introducoes, timestamps, rotulos ou markdown.
Ignore ruidos de fundo e omita hesitacoes como "ahn" ou "ee".
Considere com alta prioridade este vocabulario do projeto: AuraMind, Aura, Eco Mind, Gemini, luz semantica, foco, produtividade, React, Node, C#, TypeScript, Python, Arduino, IoT.
Se nao houver fala humana inteligivel, responda unica e exatamente com: {NO_SPEECH_SENTINEL}
""".strip()

TRANSCRIPTION_TERM_FIXES = [
    (r"\baura mind\b", "AuraMind"),
    (r"\bauramind\b", "AuraMind"),
    (r"\beco mind\b", "Eco Mind"),
    (r"\bluz semantica\b", "luz semantica"),
    (r"\binteligencia artificial\b", "inteligencia artificial"),
    (r"\bgemine\b", "Gemini"),
    (r"\bgemini\b", "Gemini"),
    (r"\breacte\b", "React"),
    (r"\breact js\b", "React"),
    (r"\bangular js\b", "Angular"),
]

SIMULATED_SMART_HOME_STATE: dict[str, dict[str, Any]] = {}
AURAMIND_REFERENCE_PRICE = os.getenv("AURAMIND_REFERENCE_PRICE", "R$ 4.199,00").strip()
AURAMIND_REFERENCE_INSTALLMENT = os.getenv(
    "AURAMIND_REFERENCE_INSTALLMENT",
    "em ate 10x de R$ 419,90",
).strip()
AURA_DEFAULT_LOCATION = os.getenv("AURA_DEFAULT_LOCATION", "Sao Paulo").strip()
def resolve_env_path(raw_value: str, fallback_relative_path: str) -> Path:
    candidate = Path(str(raw_value or fallback_relative_path).strip() or fallback_relative_path)
    if not candidate.is_absolute():
        candidate = BASE_DIR / candidate
    return candidate


AURA_KNOWLEDGE_FILE = resolve_env_path(
    os.getenv("AURA_KNOWLEDGE_FILE", "data/aura_knowledge.json"),
    "data/aura_knowledge.json",
)
AURA_API_CONNECTORS_FILE = resolve_env_path(
    os.getenv("AURA_API_CONNECTORS_FILE", "data/aura_api_connectors.json"),
    "data/aura_api_connectors.json",
)


def normalize_locale_code(raw_locale: Any) -> str:
    normalized = clean_text(raw_locale).replace("_", "-").lower()
    if normalized.startswith("en"):
        return "en-US"
    if normalized.startswith("es"):
        return "es-ES"
    return "pt-BR"


def resolve_response_locale(client_context: dict[str, Any] | None, payload_locale: Any = None) -> str:
    if payload_locale not in (None, ""):
        return normalize_locale_code(payload_locale)
    if isinstance(client_context, dict):
        return normalize_locale_code(client_context.get("locale"))
    return "pt-BR"


def spotify_configured() -> bool:
    return bool(SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET)


def spotify_oauth_configured() -> bool:
    return spotify_configured() and bool(SPOTIFY_REDIRECT_URI)


def spotify_user_authenticated() -> bool:
    expires_at = float(SPOTIFY_USER_TOKEN_CACHE.get("expires_at") or 0)
    return bool(SPOTIFY_USER_TOKEN_CACHE.get("access_token")) and expires_at > time.time() + 15


def youtube_configured() -> bool:
    return bool(YOUTUBE_API_KEY)


def music_search_configured() -> bool:
    return youtube_configured()


def build_spotify_basic_auth_header() -> str:
    token = base64.b64encode(f"{SPOTIFY_CLIENT_ID}:{SPOTIFY_CLIENT_SECRET}".encode("utf-8")).decode("ascii")
    return f"Basic {token}"


def request_spotify_token(form_data: dict[str, Any]) -> dict[str, Any]:
    if not spotify_configured():
        raise ValueError("Spotify nao configurado no ambiente.")

    response = requests.post(
        f"{SPOTIFY_ACCOUNTS_BASE_URL}/api/token",
        headers={
            "Authorization": build_spotify_basic_auth_header(),
            "Content-Type": "application/x-www-form-urlencoded",
        },
        data=form_data,
        timeout=20,
    )
    if not response.ok:
        raise RuntimeError(f"Erro Spotify token: {response.status_code} {response.text}")

    payload = response.json()
    if not isinstance(payload, dict):
        raise RuntimeError("Spotify token retornou payload invalido.")
    return payload


def get_spotify_app_access_token() -> str:
    if not spotify_configured():
        raise ValueError("Spotify nao configurado no ambiente.")

    with SPOTIFY_TOKEN_LOCK:
        cached_token = str(SPOTIFY_APP_TOKEN_CACHE.get("access_token") or "").strip()
        cached_expires_at = float(SPOTIFY_APP_TOKEN_CACHE.get("expires_at") or 0)
        if cached_token and cached_expires_at > time.time() + 30:
            return cached_token

        payload = request_spotify_token({"grant_type": "client_credentials"})
        access_token = str(payload.get("access_token") or "").strip()
        expires_in = int(payload.get("expires_in") or 3600)
        if not access_token:
            raise RuntimeError("Spotify nao retornou access token de aplicacao.")

        SPOTIFY_APP_TOKEN_CACHE["access_token"] = access_token
        SPOTIFY_APP_TOKEN_CACHE["expires_at"] = time.time() + max(expires_in - 30, 30)
        return access_token


def refresh_spotify_user_access_token() -> str:
    refresh_token = str(SPOTIFY_USER_TOKEN_CACHE.get("refresh_token") or "").strip()
    if not refresh_token:
        raise ValueError("Refresh token do Spotify indisponivel.")

    with SPOTIFY_TOKEN_LOCK:
        payload = request_spotify_token(
            {
                "grant_type": "refresh_token",
                "refresh_token": refresh_token,
            }
        )
        access_token = str(payload.get("access_token") or "").strip()
        expires_in = int(payload.get("expires_in") or 3600)
        if not access_token:
            raise RuntimeError("Spotify nao retornou novo access token.")

        SPOTIFY_USER_TOKEN_CACHE["access_token"] = access_token
        SPOTIFY_USER_TOKEN_CACHE["expires_at"] = time.time() + max(expires_in - 30, 30)
        if payload.get("refresh_token"):
            SPOTIFY_USER_TOKEN_CACHE["refresh_token"] = str(payload.get("refresh_token") or "").strip()
        if payload.get("scope"):
            SPOTIFY_USER_TOKEN_CACHE["scope"] = str(payload.get("scope") or "").strip()
        if payload.get("token_type"):
            SPOTIFY_USER_TOKEN_CACHE["token_type"] = str(payload.get("token_type") or "Bearer").strip() or "Bearer"
        return access_token


def get_spotify_user_access_token() -> str:
    access_token = str(SPOTIFY_USER_TOKEN_CACHE.get("access_token") or "").strip()
    expires_at = float(SPOTIFY_USER_TOKEN_CACHE.get("expires_at") or 0)
    if access_token and expires_at > time.time() + 30:
        return access_token
    return refresh_spotify_user_access_token()


def spotify_api_get(path: str, token: str, *, params: dict[str, Any] | None = None) -> dict[str, Any]:
    response = requests.get(
        f"{SPOTIFY_API_BASE_URL}{path}",
        headers={"Authorization": f"Bearer {token}"},
        params=params,
        timeout=20,
    )
    if not response.ok:
        raise RuntimeError(f"Erro Spotify API: {response.status_code} {response.text}")

    payload = response.json()
    if not isinstance(payload, dict):
        raise RuntimeError("Spotify API retornou payload invalido.")
    return payload


def search_spotify_track(query: str) -> dict[str, Any] | None:
    cleaned_query = clean_text(query)
    if not cleaned_query:
        return None

    token = get_spotify_app_access_token()
    payload = spotify_api_get(
        "/search",
        token,
        params={
            "q": cleaned_query,
            "type": "track",
            "limit": 1,
            "market": SPOTIFY_MARKET,
        },
    )
    items = ((payload.get("tracks") or {}).get("items") or []) if isinstance(payload, dict) else []
    if not items:
        return None

    track = items[0] if isinstance(items[0], dict) else None
    if not track:
        return None

    artists_payload = track.get("artists") or []
    artist_names = [
        clean_text(item.get("name"))
        for item in artists_payload
        if isinstance(item, dict) and clean_text(item.get("name"))
    ]
    album_payload = track.get("album") if isinstance(track.get("album"), dict) else {}
    images = album_payload.get("images") if isinstance(album_payload, dict) else []
    thumbnail_url = ""
    if isinstance(images, list):
        for image in images:
            if isinstance(image, dict) and image.get("url"):
                thumbnail_url = str(image.get("url"))
                break

    return {
        "spotify_id": str(track.get("id") or "").strip(),
        "title": clean_text(track.get("name")),
        "artist": ", ".join(artist_names),
        "album": clean_text(album_payload.get("name")) if isinstance(album_payload, dict) else "",
        "spotify_url": str((track.get("external_urls") or {}).get("spotify") or "").strip(),
        "thumbnail_url": thumbnail_url,
        "duration_ms": track.get("duration_ms"),
        "isrc": str((track.get("external_ids") or {}).get("isrc") or "").strip(),
    }


def build_music_youtube_queries(track: dict[str, Any]) -> list[str]:
    title = clean_text(track.get("title"))
    artist = clean_text(track.get("artist"))
    base_query = " ".join(part for part in [title, artist] if part).strip()
    if not base_query:
        return []

    candidates = [
        f"{base_query} official audio",
        f"{base_query} audio",
        f"{base_query} topic",
        base_query,
    ]
    unique_queries: list[str] = []
    seen: set[str] = set()
    for candidate in candidates:
        normalized = candidate.strip().lower()
        if normalized and normalized not in seen:
            seen.add(normalized)
            unique_queries.append(candidate)
    return unique_queries


def build_direct_youtube_queries(search_query: str) -> list[str]:
    cleaned_query = clean_text(search_query)
    if not cleaned_query:
        return []

    candidates = [
        f"{cleaned_query} official audio",
        f"{cleaned_query} audio",
        f"{cleaned_query} music",
        cleaned_query,
    ]
    unique_queries: list[str] = []
    seen: set[str] = set()
    for candidate in candidates:
        normalized = candidate.strip().lower()
        if normalized and normalized not in seen:
            seen.add(normalized)
            unique_queries.append(candidate)
    return unique_queries


def normalize_music_search_query(search_query: str) -> str:
    cleaned_query = clean_text(search_query)
    if not cleaned_query:
        return ""

    normalized_query = re.sub(r"^(?:um|uma|algum|alguma)\s+", "", cleaned_query, flags=re.IGNORECASE).strip()
    for _ in range(3):
        updated_query = re.sub(
            r"(?:\b(?:pra mim|para mim|por favor|agora|hoje)\b\s*)+$",
            "",
            normalized_query,
            flags=re.IGNORECASE,
        ).strip(" ,.!?-")
        if len(updated_query.split()) > 1:
            updated_query = re.sub(
                r"\b(?:aura(?:\s*mind)?|auramind)\b\s*$",
                "",
                updated_query,
                flags=re.IGNORECASE,
            ).strip(" ,.!?-")
        if updated_query == normalized_query:
            break
        normalized_query = updated_query

    return re.sub(r"\s+", " ", normalized_query).strip()


def clean_youtube_track_title(raw_title: Any) -> str:
    cleaned_title = clean_text(raw_title)
    if not cleaned_title:
        return ""

    noise_patterns = (
        r"\s*[\(\[]\s*(?:official|audio|video|official audio|official video|official music video|music video|lyrics?|lyric video|visualizer|hd|4k)[^\)\]]*[\)\]]",
    )
    previous_title = ""
    while cleaned_title != previous_title:
        previous_title = cleaned_title
        for pattern in noise_patterns:
            cleaned_title = re.sub(pattern, "", cleaned_title, flags=re.IGNORECASE).strip()

    return re.sub(r"\s+", " ", cleaned_title).strip(" -")


def infer_youtube_track_metadata(youtube_video: dict[str, Any]) -> tuple[str, str]:
    youtube_title = clean_youtube_track_title(youtube_video.get("title"))
    if " - " in youtube_title:
        possible_artist, possible_title = youtube_title.split(" - ", 1)
        resolved_artist = clean_text(possible_artist)
        resolved_title = clean_text(possible_title)
        if resolved_artist and resolved_title:
            return resolved_title, resolved_artist

    return youtube_title, clean_text(youtube_video.get("channel_title"))


def extract_youtube_video_payload(item: Any) -> dict[str, Any] | None:
    if not isinstance(item, dict):
        return None

    raw_item_id = item.get("id")
    item_id: dict[str, Any] = raw_item_id if isinstance(raw_item_id, dict) else {}
    raw_snippet = item.get("snippet")
    snippet: dict[str, Any] = raw_snippet if isinstance(raw_snippet, dict) else {}
    video_id = str(item_id.get("videoId") or "").strip()
    if not video_id:
        return None

    raw_thumbnails = snippet.get("thumbnails")
    thumbnails: dict[str, Any] = raw_thumbnails if isinstance(raw_thumbnails, dict) else {}
    thumbnail_url = ""
    for key in ("high", "medium", "default"):
        candidate = thumbnails.get(key)
        if isinstance(candidate, dict) and candidate.get("url"):
            thumbnail_url = str(candidate.get("url"))
            break

    return {
        "video_id": video_id,
        "youtube_url": f"https://www.youtube.com/watch?v={video_id}",
        "title": clean_text(html.unescape(str(snippet.get("title") or ""))),
        "channel_title": clean_text(html.unescape(str(snippet.get("channelTitle") or ""))),
        "thumbnail_url": thumbnail_url,
    }


def resolve_music_relevance_language(locale_code: str) -> str:
    locale = normalize_locale_code(locale_code)
    return "en" if locale.startswith("en") else "es" if locale.startswith("es") else "pt"


def normalize_music_video_id_list(raw_value: Any) -> list[str]:
    if not isinstance(raw_value, list):
        return []

    normalized_ids: list[str] = []
    seen: set[str] = set()
    for raw_item in raw_value[:50]:
        candidate = clean_text(raw_item)
        if not candidate:
            continue
        if candidate in seen:
            continue
        seen.add(candidate)
        normalized_ids.append(candidate)
    return normalized_ids


def search_youtube_video(
    query: str,
    locale_code: str = "pt-BR",
    *,
    max_results: int = 1,
    exclude_video_ids: list[str] | None = None,
) -> dict[str, Any] | None:
    cleaned_query = clean_text(query)
    if not cleaned_query:
        return None
    if not youtube_configured():
        raise ValueError("YouTube API nao configurada no ambiente.")

    normalized_max_results = max(1, min(int(max_results or 1), 25))
    relevance_language = resolve_music_relevance_language(locale_code)
    excluded_ids = set(normalize_music_video_id_list(exclude_video_ids))
    response = requests.get(
        YOUTUBE_DATA_API_SEARCH_URL,
        params={
            "part": "snippet",
            "q": cleaned_query,
            "maxResults": normalized_max_results,
            "type": "video",
            "videoCategoryId": "10",
            "videoEmbeddable": "true",
            "safeSearch": "none",
            "relevanceLanguage": relevance_language,
            "key": YOUTUBE_API_KEY,
        },
        timeout=20,
    )
    if not response.ok:
        raise RuntimeError(f"Erro YouTube API: {response.status_code} {response.text}")

    payload = response.json()
    items = payload.get("items") if isinstance(payload, dict) else None
    if not isinstance(items, list) or not items:
        return None

    for item in items:
        parsed_item = extract_youtube_video_payload(item)
        if not parsed_item:
            continue
        if parsed_item["video_id"] in excluded_ids:
            continue
        return parsed_item
    return None


def search_related_youtube_video(
    current_video_id: str,
    locale_code: str = "pt-BR",
    *,
    exclude_video_ids: list[str] | None = None,
) -> dict[str, Any] | None:
    seed_video_id = clean_text(current_video_id)
    if not seed_video_id:
        return None
    if not youtube_configured():
        raise ValueError("YouTube API nao configurada no ambiente.")

    excluded_ids = set(normalize_music_video_id_list(exclude_video_ids))
    excluded_ids.add(seed_video_id)
    relevance_language = resolve_music_relevance_language(locale_code)

    response = requests.get(
        YOUTUBE_DATA_API_SEARCH_URL,
        params={
            "part": "snippet",
            "relatedToVideoId": seed_video_id,
            "maxResults": 15,
            "type": "video",
            "videoEmbeddable": "true",
            "safeSearch": "none",
            "relevanceLanguage": relevance_language,
            "key": YOUTUBE_API_KEY,
        },
        timeout=20,
    )
    if not response.ok:
        raise RuntimeError(f"Erro YouTube API (related): {response.status_code} {response.text}")

    payload = response.json()
    items = payload.get("items") if isinstance(payload, dict) else None
    if not isinstance(items, list) or not items:
        return None

    for item in items:
        parsed_item = extract_youtube_video_payload(item)
        if not parsed_item:
            continue
        if parsed_item["video_id"] in excluded_ids:
            continue
        return parsed_item
    return None


def find_youtube_video_for_track(
    track: dict[str, Any],
    locale_code: str = "pt-BR",
    *,
    exclude_video_ids: list[str] | None = None,
) -> dict[str, Any] | None:
    for query in build_music_youtube_queries(track):
        result = search_youtube_video(
            query,
            locale_code=locale_code,
            max_results=15,
            exclude_video_ids=exclude_video_ids,
        )
        if result:
            return result
    return None


def find_youtube_video_for_query(
    search_query: str,
    locale_code: str = "pt-BR",
    *,
    exclude_video_ids: list[str] | None = None,
) -> dict[str, Any] | None:
    for query in build_direct_youtube_queries(search_query):
        result = search_youtube_video(
            query,
            locale_code=locale_code,
            max_results=15,
            exclude_video_ids=exclude_video_ids,
        )
        if result:
            return result
    return None


def is_music_request_candidate(message: str) -> bool:
    normalized = normalize_intent_text(message)
    terms = (
        "toca ",
        "toque ",
        "tocar ",
        "play ",
        "coloca ",
        "coloque ",
        "bota ",
        "bota pra tocar",
        "botar ",
        "ponha ",
        "quero ouvir",
        "quero escutar",
        "ouvir ",
        "escutar ",
    )
    return text_has_any(normalized, terms)


def is_music_stop_request_candidate(message: str) -> bool:
    normalized = normalize_intent_text(message)
    if not normalized:
        return False

    stop_terms = (
        "para a musica",
        "pare a musica",
        "parar a musica",
        "para de tocar",
        "pare de tocar",
        "para musica",
        "pare musica",
        "parar musica",
        "stop musica",
        "pause musica",
        "pausa musica",
        "interrompe a musica",
        "interrompa a musica",
        "desliga a musica",
        "nao quero mais musica",
        "nao toca mais",
    )
    if text_has_any(normalized, stop_terms):
        return True

    return bool(
        re.search(
            r"\b(?:para|pare|parar|stop|pausa|pause|interrompe|interrompa|desliga)\b.*\b(?:musica|som|youtube|faixa|tocando)\b",
            normalized,
            flags=re.IGNORECASE,
        )
    )


def parse_json_object_from_text(raw_text: str) -> dict[str, Any] | None:
    candidate = str(raw_text or "").strip()
    if not candidate:
        return None

    try:
        parsed = json.loads(candidate)
        return parsed if isinstance(parsed, dict) else None
    except Exception:
        match = re.search(r"\{.*\}", candidate, flags=re.DOTALL)
        if not match:
            return None
        try:
            parsed = json.loads(match.group(0))
            return parsed if isinstance(parsed, dict) else None
        except Exception:
            return None


def extract_music_intent_with_rules(message: str) -> dict[str, Any] | None:
    text = clean_text(message)
    if not text:
        return None

    patterns = [
        r"^(?:toca|toque|tocar|coloca|coloque|bota|botar|ponha|play)\s+(.+)$",
        r"^(?:quero ouvir|quero escutar|ouvir|escutar)\s+(.+)$",
    ]
    for pattern in patterns:
        match = re.search(pattern, text, flags=re.IGNORECASE)
        if not match:
            continue
        query = clean_text(match.group(1)).strip(" ?.!,:;")
        if not query:
            continue
        return {
            "is_music_intent": True,
            "action": "play",
            "song": query,
            "artist": "",
            "search_query": query,
            "source": "rules",
        }
    return None


def extract_music_intent_with_gemini(
    message: str,
    history: list[dict[str, str]],
    locale_code: str = "pt-BR",
) -> dict[str, Any] | None:
    if not is_music_request_candidate(message):
        return None

    api_key = os.getenv("GEMINI_API_KEY", "").strip() or os.getenv("GOOGLE_API_KEY", "").strip()
    if not api_key:
        return None

    locale = normalize_locale_code(locale_code)
    history_lines = [
        f"{'assistant' if item.get('role') == 'assistant' else 'user'}: {clean_text(item.get('text'))}"
        for item in history[-4:]
        if clean_text(item.get("text"))
    ]
    detector_prompt = (
        "You classify whether the user wants to play music right now. "
        "Return JSON only with the keys is_music_intent, action, song, artist, search_query. "
        "Use action='play' only when the user clearly wants playback now. "
        "If the user is only discussing music or asking for suggestions, return is_music_intent=false. "
        "Prefer concise search_query text with song and artist when available. "
        f"Current locale: {locale}.\n"
        f"Recent history:\n{chr(10).join(history_lines) or '(empty)'}\n"
        f"User message:\n{message}"
    )

    client = get_gemini_client()
    detector_config = types.GenerateContentConfig()
    detector_config.temperature = 0.1
    detector_config.response_mime_type = "application/json"
    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=detector_prompt,
        config=detector_config,
    )
    parsed = parse_json_object_from_text(getattr(response, "text", "") or "")
    if not parsed:
        return None

    is_music_intent = bool(parsed.get("is_music_intent") or parsed.get("isMusicIntent"))
    action = str(parsed.get("action") or "").strip().lower()
    song = clean_text(parsed.get("song"))
    artist = clean_text(parsed.get("artist"))
    search_query = clean_text(parsed.get("search_query") or parsed.get("searchQuery"))
    if not search_query:
        search_query = " ".join(part for part in [song, artist] if part).strip()

    if not is_music_intent or action not in {"play", "start", "listen"} or not search_query:
        return None

    return {
        "is_music_intent": True,
        "action": "play",
        "song": song,
        "artist": artist,
        "search_query": search_query,
        "source": "gemini",
    }


def resolve_music_intent(
    message: str,
    history: list[dict[str, str]],
    locale_code: str = "pt-BR",
) -> dict[str, Any] | None:
    if not is_music_request_candidate(message):
        return None

    try:
        gemini_result = extract_music_intent_with_gemini(message, history, locale_code=locale_code)
        if gemini_result:
            return gemini_result
    except Exception as error:
        print(f"Falha ao detectar intencao musical com Gemini: {error}")

    return extract_music_intent_with_rules(message)


def build_music_response_text(
    locale_code: str,
    track: dict[str, Any] | None,
    youtube_video: dict[str, Any],
) -> str:
    track_payload = track or {}
    youtube_title, youtube_artist = infer_youtube_track_metadata(youtube_video)
    title = clean_text(track_payload.get("title")) or youtube_title or "essa faixa"
    artist = clean_text(track_payload.get("artist")) or youtube_artist
    if locale_code.startswith("en"):
        return f"Playing {title}{f' by {artist}' if artist else ''} on YouTube now."
    if locale_code.startswith("es"):
        return f"Reproduciendo {title}{f' de {artist}' if artist else ''} en YouTube ahora."
    return f"Tocando {title}{f' de {artist}' if artist else ''} no YouTube agora."


def build_music_stop_response_text(locale_code: str) -> str:
    if locale_code.startswith("en"):
        return "Music stopped. If you want, I can resume with similar tracks any time."
    if locale_code.startswith("es"):
        return "Musica detenida. Si quieres, vuelvo con pistas similares cuando me lo pidas."
    return "Musica parada. Se quiser, eu retomo com faixas parecidas quando voce pedir."


def build_music_error_text(locale_code: str, reason: str) -> str:
    normalized_reason = str(reason or "").strip().lower()
    if normalized_reason == "missing_config":
        if locale_code.startswith("en"):
            return "Music playback is almost ready, but the YouTube API key still needs to be configured on the backend."
        if locale_code.startswith("es"):
            return "La reproduccion musical esta casi lista, pero todavia falta configurar la clave de la API de YouTube en el backend."
        return "A reproducao musical esta quase pronta, mas ainda falta configurar a chave da API do YouTube no backend."
    if normalized_reason == "track_not_found":
        if locale_code.startswith("en"):
            return "I could not find a good match for this music request. Try saying the song name and artist together."
        if locale_code.startswith("es"):
            return "No pude encontrar una buena coincidencia para ese pedido musical. Intenta decir el nombre y el artista juntos."
        return "Nao encontrei uma boa correspondencia para esse pedido musical. Tente dizer o nome da faixa e o artista juntos."
    if normalized_reason == "video_not_found":
        if locale_code.startswith("en"):
            return "I found the track metadata, but I could not match a playable YouTube video right now."
        if locale_code.startswith("es"):
            return "Encontre los metadatos de la pista, pero no pude vincular un video reproducible de YouTube ahora."
        return "Encontrei os metadados da faixa, mas nao consegui vincular um video reproduzivel do YouTube agora."
    if locale_code.startswith("en"):
        return "I had a temporary issue while preparing music playback."
    if locale_code.startswith("es"):
        return "Tuve una inestabilidad temporal mientras preparaba la reproduccion musical."
    return "Tive uma instabilidade temporaria ao preparar a reproducao musical."


def build_music_payload(
    search_query: str,
    youtube_video: dict[str, Any],
    *,
    track: dict[str, Any] | None = None,
    fallback_artist: str = "",
    radio_mode: bool = True,
) -> dict[str, Any]:
    track_payload = track or {}
    youtube_title, youtube_artist = infer_youtube_track_metadata(youtube_video)
    resolved_title = (
        clean_text(track_payload.get("title")) or youtube_title or clean_text(search_query)
    )
    resolved_artist = (
        clean_text(track_payload.get("artist"))
        or clean_text(fallback_artist)
        or youtube_artist
    )
    return {
        "action": "play",
        "source": "youtube",
        "autoplay": True,
        "radio_mode": bool(radio_mode),
        "video_id": clean_text(youtube_video.get("video_id")),
        "youtube_url": clean_text(youtube_video.get("youtube_url")),
        "spotify_url": clean_text(track_payload.get("spotify_url")),
        "title": resolved_title,
        "artist": resolved_artist,
        "thumbnail_url": clean_text(track_payload.get("thumbnail_url")) or clean_text(youtube_video.get("thumbnail_url")),
        "search_query": clean_text(search_query),
    }


def build_music_stop_payload() -> dict[str, Any]:
    return {
        "action": "stop",
        "source": "youtube",
        "autoplay": False,
        "radio_mode": False,
    }


def resolve_music_playback(
    message: str,
    history: list[dict[str, str]],
    locale_code: str = "pt-BR",
) -> dict[str, Any] | None:
    intent = resolve_music_intent(message, history, locale_code=locale_code)
    if not intent:
        return None

    if not music_search_configured():
        return {
            "handled": True,
            "provider_used": f"{intent.get('source', 'music')}_music_missing_config",
            "response_text": build_music_error_text(locale_code, "missing_config"),
            "music": None,
        }

    search_query = normalize_music_search_query(clean_text(intent.get("search_query")))
    if not search_query:
        return None

    try:
        spotify_track: dict[str, Any] | None = None
        spotify_lookup_failed = False

        if spotify_configured():
            try:
                spotify_track = search_spotify_track(search_query)
            except Exception as spotify_error:
                spotify_lookup_failed = True
                print(f"Spotify indisponivel para busca musical, usando fallback direto no YouTube: {spotify_error}")

        youtube_video = find_youtube_video_for_track(spotify_track, locale_code=locale_code) if spotify_track else None
        if not youtube_video:
            youtube_video = find_youtube_video_for_query(search_query, locale_code=locale_code)
        if not youtube_video:
            if spotify_track:
                return {
                    "handled": True,
                    "provider_used": f"{intent.get('source', 'music')}_music_video_not_found",
                    "response_text": build_music_error_text(locale_code, "video_not_found"),
                    "music": None,
                }
            return {
                "handled": True,
                "provider_used": f"{intent.get('source', 'music')}_music_track_not_found",
                "response_text": build_music_error_text(locale_code, "track_not_found"),
                "music": None,
            }

        return {
            "handled": True,
            "provider_used": (
                f"{intent.get('source', 'music')}_youtube_fallback_music"
                if spotify_lookup_failed or not spotify_track
                else f"{intent.get('source', 'music')}_music"
            ),
            "response_text": build_music_response_text(locale_code, spotify_track, youtube_video),
            "music": build_music_payload(
                search_query,
                youtube_video,
                track=spotify_track,
                fallback_artist=normalize_music_search_query(clean_text(intent.get("artist"))),
            ),
        }
    except Exception as error:
        print(f"Falha ao resolver reproducao musical: {error}")
        return {
            "handled": True,
            "provider_used": f"{intent.get('source', 'music')}_music_error",
            "response_text": build_music_error_text(locale_code, "generic"),
            "music": None,
        }


def resolve_next_music_track(
    *,
    current_video_id: str,
    search_query: str,
    locale_code: str = "pt-BR",
    exclude_video_ids: list[str] | None = None,
) -> dict[str, Any] | None:
    normalized_video_id = clean_text(current_video_id)
    normalized_search_query = normalize_music_search_query(search_query)
    normalized_excluded_ids = normalize_music_video_id_list(exclude_video_ids)

    if normalized_video_id and normalized_video_id not in normalized_excluded_ids:
        normalized_excluded_ids.append(normalized_video_id)

    try:
        if normalized_video_id:
            related_video = search_related_youtube_video(
                normalized_video_id,
                locale_code=locale_code,
                exclude_video_ids=normalized_excluded_ids,
            )
            if related_video:
                return related_video
    except Exception as error:
        print(f"Falha ao buscar musica relacionada no YouTube: {error}")

    if not normalized_search_query:
        return None

    try:
        return find_youtube_video_for_query(
            normalized_search_query,
            locale_code=locale_code,
            exclude_video_ids=normalized_excluded_ids,
        )
    except Exception as error:
        print(f"Falha ao buscar fallback de musica parecida no YouTube: {error}")
        return None


def build_language_instruction(locale_code: str) -> str:
    locale = normalize_locale_code(locale_code)
    if locale.startswith("en"):
        return (
            "Language rule: answer in US English. "
            "Keep a warm and concise tone, natural for voice."
        )
    if locale.startswith("es"):
        return (
            "Regla de idioma: responde en espanol. "
            "Mantiene un tono cercano, natural y claro para voz."
        )
    return (
        "Regra de idioma: responda em portugues do Brasil. "
        "Mantenha tom natural, claro e acolhedor para voz."
    )


def build_effective_system_prompt(locale_code: str) -> str:
    return f"{SYSTEM_PROMPT}\n\n{build_language_instruction(locale_code)}".strip()


def resolve_transcription_language_map(locale_code: str) -> dict[str, str]:
    locale = normalize_locale_code(locale_code)
    if locale.startswith("en"):
        return {
            "speech_recognition": "en-US",
            "whisper": "en",
            "openai": "en",
            "transkriptor": "en-US",
        }
    if locale.startswith("es"):
        return {
            "speech_recognition": "es-ES",
            "whisper": "es",
            "openai": "es",
            "transkriptor": "es-ES",
        }
    return {
        "speech_recognition": "pt-BR",
        "whisper": "pt",
        "openai": "pt",
        "transkriptor": "pt-BR",
    }


def build_voice_prompt_for_locale(locale_code: str) -> str:
    locale = normalize_locale_code(locale_code)
    if locale.startswith("en"):
        return (
            "Speak in natural US English with a premium, calm and human tone. "
            "Keep gentle pacing, clear articulation and warm prosody."
        )
    if locale.startswith("es"):
        return (
            "Habla en espanol natural con tono premium, calmo y humano. "
            "Mantiene ritmo suave, diccion clara y entonacion cercana."
        )
    return VOICE_PROMPT


def build_gemini_tts_prompt(text: str, locale_code: str = "pt-BR") -> str:
    locale = normalize_locale_code(locale_code)
    language_line = (
        "Portuguese (Brazil)" if locale.startswith("pt")
        else "US English" if locale.startswith("en")
        else "Spanish"
    )
    return f"""
# AUDIO PROFILE: Aura
## "Assistente de ambiente premium"

## THE SCENE
Uma assistente inteligente da AuraMind falando com calma, clareza e proximidade.
O objetivo e soar natural, elegante e acolhedora, como um produto premium.

### DIRECTOR'S NOTES
Style: natural, humano, claro, confiante e acolhedor.
Pacing: ritmo medio, sem pressa, com boa articulacao e pausas suaves.
Language: {language_line}

#### TRANSCRIPT
{text}
""".strip()


def openai_enabled() -> bool:
    return bool(os.getenv("OPENAI_API_KEY", "").strip())


def llama_enabled() -> bool:
    return bool(LLAMA_API_KEY and LLAMA_MODEL and LlamaAPIClient is not None)


def ensure_parent_directory(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)


def load_json_file(path: Path, default_value: Any) -> Any:
    try:
        if not path.exists():
            return default_value
        with path.open("r", encoding="utf-8") as file_handle:
            return json.load(file_handle)
    except Exception as error:
        print(f"Falha ao ler arquivo JSON {path}: {error}")
        return default_value


def save_json_file(path: Path, payload: Any) -> None:
    ensure_parent_directory(path)
    with path.open("w", encoding="utf-8") as file_handle:
        json.dump(payload, file_handle, ensure_ascii=False, indent=2)


def default_knowledge_payload() -> dict[str, Any]:
    return {
        "entries": [
            {
                "id": "product_overview",
                "title": "Proposta do AuraMind",
                "tags": [
                    "auramind",
                    "produto",
                    "proposta",
                    "foco",
                    "voz",
                    "rotina",
                ],
                "content": (
                    "O AuraMind e uma assistencia inteligente pensada para conectar voz, ambiente e rotina. "
                    "A proposta central e reduzir atrito, sobrecarga de telas e troca de contexto, oferecendo ajuda em foco, "
                    "organizacao e produtividade com interacao natural."
                ),
            },
            {
                "id": "semantic_light",
                "title": "Luz semantica",
                "tags": [
                    "luz",
                    "luz semantica",
                    "feedback",
                    "ambiente",
                ],
                "content": (
                    "A luz semantica funciona como um canal de feedback cognitivo. "
                    "Ela comunica estados como escuta, processamento e resposta sem exigir que a pessoa fique olhando para uma tela."
                ),
            },
            {
                "id": "daily_use",
                "title": "Uso cotidiano",
                "tags": [
                    "dia a dia",
                    "uso cotidiano",
                    "rotina",
                    "trabalho",
                    "estudo",
                ],
                "content": (
                    "No uso cotidiano, o AuraMind ajuda a abrir o dia, organizar prioridades, apoiar estudo e trabalho, "
                    "acompanhar mudancas de contexto e manter uma presenca inteligente no ambiente."
                ),
            },
            {
                "id": "pricing_reference",
                "title": "Valor de referencia",
                "tags": [
                    "valor",
                    "preco",
                    "preco premium",
                    "custo",
                ],
                "content": (
                    f"O material atual do projeto usa como referencia {AURAMIND_REFERENCE_PRICE}, "
                    f"{AURAMIND_REFERENCE_INSTALLMENT}."
                ),
            },
            {
                "id": "product_overview_en",
                "title": "AuraMind Product Overview",
                "tags": [
                    "auramind",
                    "product",
                    "overview",
                    "focus",
                    "voice",
                    "routine",
                ],
                "content": (
                    "AuraMind is an intelligent assistant designed to connect voice, environment and routine. "
                    "Its core value is reducing friction, screen overload and context switching, while helping with focus, "
                    "organization and productivity through natural interaction."
                ),
            },
            {
                "id": "product_overview_es",
                "title": "Resumen del producto AuraMind",
                "tags": [
                    "auramind",
                    "producto",
                    "resumen",
                    "enfoque",
                    "voz",
                    "rutina",
                ],
                "content": (
                    "AuraMind es un asistente inteligente pensado para conectar voz, entorno y rutina. "
                    "Su valor principal es reducir friccion, sobrecarga de pantallas y cambios constantes de contexto, "
                    "ayudando con enfoque, organizacion y productividad con interaccion natural."
                ),
            },
        ]
    }


def default_connector_payload() -> dict[str, Any]:
    return {
        "connectors": [
            {
                "id": "wikipedia_summary_pt",
                "name": "Wikipedia Summary PT",
                "description": "Busca resumos enciclopedicos em portugues.",
                "enabled": True,
                "method": "GET",
                "url": "https://pt.wikipedia.org/api/rest_v1/page/summary/{query}",
                "headers": {
                    "Accept": "application/json",
                },
                "query_template": "{query}",
                "extract_path": "extract",
                "timeout_seconds": 15,
            },
            {
                "id": "wikipedia_summary_en",
                "name": "Wikipedia Summary EN",
                "description": "Fetches encyclopedia summaries in English.",
                "enabled": True,
                "method": "GET",
                "url": "https://en.wikipedia.org/api/rest_v1/page/summary/{query}",
                "headers": {
                    "Accept": "application/json",
                },
                "query_template": "{query}",
                "extract_path": "extract",
                "timeout_seconds": 15,
            },
            {
                "id": "wikipedia_summary_es",
                "name": "Wikipedia Summary ES",
                "description": "Busca resumenes enciclopedicos en espanol.",
                "enabled": True,
                "method": "GET",
                "url": "https://es.wikipedia.org/api/rest_v1/page/summary/{query}",
                "headers": {
                    "Accept": "application/json",
                },
                "query_template": "{query}",
                "extract_path": "extract",
                "timeout_seconds": 15,
            },
        ]
    }


def ensure_brain_files() -> None:
    if not AURA_KNOWLEDGE_FILE.exists():
        save_json_file(AURA_KNOWLEDGE_FILE, default_knowledge_payload())
    if not AURA_API_CONNECTORS_FILE.exists():
        save_json_file(AURA_API_CONNECTORS_FILE, default_connector_payload())


ensure_brain_files()


GEMINI_SAFETY_SETTINGS = [
    types.SafetySetting(
        category=types.HarmCategory.HARM_CATEGORY_HARASSMENT,
        threshold=types.HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
    ),
    types.SafetySetting(
        category=types.HarmCategory.HARM_CATEGORY_HATE_SPEECH,
        threshold=types.HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
    ),
    types.SafetySetting(
        category=types.HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
        threshold=types.HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
    ),
    types.SafetySetting(
        category=types.HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
        threshold=types.HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
    ),
]


def split_csv_values(raw_text: str) -> list[str]:
    return [item.strip() for item in str(raw_text or "").split(",") if item.strip()]


def clean_text(text: Any) -> str:
    return (
        str(text or "")
        .replace("**", "")
        .replace("*", "")
        .replace("`", "")
        .replace("_", "")
        .strip()
    )


def verify_recaptcha_or_response(action: str, token: Any) -> ResponseReturnValue | None:
    if not RECAPTCHA_SECRET_KEY:
        return None

    recaptcha_token = clean_text(token)
    if not recaptcha_token:
        print(f"[reCAPTCHA] Token ausente para '{clean_text(action)}'; validacao ignorada.")
        return None

    remote_ip = str(request.headers.get("X-Forwarded-For") or "").split(",", 1)[0].strip()
    if not remote_ip:
        remote_ip = str(request.remote_addr or "").strip()

    payload = {
        "secret": RECAPTCHA_SECRET_KEY,
        "response": recaptcha_token,
    }
    if remote_ip:
        payload["remoteip"] = remote_ip

    try:
        verify_response = requests.post(RECAPTCHA_VERIFY_URL, data=payload, timeout=10)
    except Exception as verify_error:
        return (
            jsonify(
                {
                    "success": False,
                    "error": "Nao foi possivel validar sua verificacao de seguranca agora.",
                    "detail": clean_text(verify_error),
                }
            ),
            502,
        )

    if not verify_response.ok:
        return (
            jsonify(
                {
                    "success": False,
                    "error": "Nao foi possivel validar sua verificacao de seguranca agora.",
                    "detail": f"HTTP {verify_response.status_code} no endpoint do reCAPTCHA.",
                }
            ),
            502,
        )

    try:
        verify_payload = verify_response.json() if verify_response.content else {}
    except ValueError:
        verify_payload = {}

    if not isinstance(verify_payload, dict):
        verify_payload = {}

    if not bool(verify_payload.get("success")):
        error_codes = verify_payload.get("error-codes")
        if isinstance(error_codes, list):
            detail = ", ".join(clean_text(item) for item in error_codes if clean_text(item))
        else:
            detail = clean_text(error_codes) or "token invalido"
        return (
            jsonify(
                {
                    "success": False,
                    "error": "Falha na validacao de seguranca.",
                    "detail": detail,
                }
            ),
            403,
        )

    expected_action = clean_text(action).lower()
    response_action = clean_text(verify_payload.get("action")).lower()
    if expected_action and response_action and response_action != expected_action:
        return (
            jsonify(
                {
                    "success": False,
                    "error": "Falha na validacao de seguranca.",
                    "detail": f"Acao invalida do reCAPTCHA: {response_action}.",
                }
            ),
            403,
        )

    score = verify_payload.get("score")
    if isinstance(score, (int, float)) and float(score) < RECAPTCHA_MIN_SCORE:
        return (
            jsonify(
                {
                    "success": False,
                    "error": "Falha na validacao de seguranca.",
                    "detail": f"Score {float(score):.2f} abaixo do minimo {RECAPTCHA_MIN_SCORE:.2f}.",
                }
            ),
            403,
        )

    return None


def normalize_transcribed_text(text: str) -> str:
    normalized = str(text or "").strip()
    if not normalized:
        return ""

    normalized = re.sub(r"\s+", " ", normalized)
    for pattern, replacement in TRANSCRIPTION_TERM_FIXES:
        normalized = re.sub(pattern, replacement, normalized, flags=re.IGNORECASE)
    normalized = normalized.strip(" .")
    return normalized.strip()


def tokenize_search_text(text: str) -> list[str]:
    normalized = normalize_intent_text(text)
    tokens = re.findall(r"[a-z0-9]{3,}", normalized)
    stop_words = {
        "aura",
        "com",
        "para",
        "como",
        "isso",
        "essa",
        "esse",
        "quero",
        "pode",
        "voce",
        "sobre",
        "agora",
        "tambem",
        "mais",
    }
    return [token for token in tokens if token not in stop_words]


def load_knowledge_entries() -> list[dict[str, Any]]:
    payload = load_json_file(AURA_KNOWLEDGE_FILE, default_knowledge_payload())
    entries = payload.get("entries", []) if isinstance(payload, dict) else []
    return [entry for entry in entries if isinstance(entry, dict)]


def save_knowledge_entries(entries: list[dict[str, Any]]) -> None:
    save_json_file(AURA_KNOWLEDGE_FILE, {"entries": entries})


def score_knowledge_entry(query_tokens: list[str], entry: dict[str, Any]) -> int:
    searchable = " ".join(
        [
            str(entry.get("title", "")),
            str(entry.get("content", "")),
            " ".join(str(tag) for tag in entry.get("tags", []) if tag),
        ]
    )
    searchable_tokens = set(tokenize_search_text(searchable))
    score = 0
    for token in query_tokens:
        if token in searchable_tokens:
            score += 3
        elif token in normalize_intent_text(searchable):
            score += 1
    return score


def search_knowledge_entries(query: str, *, limit: int = 3) -> list[dict[str, Any]]:
    entries = load_knowledge_entries()
    query_tokens = tokenize_search_text(query)
    if not query_tokens:
        return []

    scored_entries: list[tuple[int, dict[str, Any]]] = []
    for entry in entries:
        score = score_knowledge_entry(query_tokens, entry)
        if score > 0:
            scored_entries.append((score, entry))

    scored_entries.sort(key=lambda item: item[0], reverse=True)
    return [entry for _, entry in scored_entries[:limit]]


def lookup_knowledge_base(query: str) -> dict[str, Any]:
    matches = search_knowledge_entries(query)
    return {
        "query": query,
        "match_count": len(matches),
        "matches": matches,
    }


def format_knowledge_context(matches: list[dict[str, Any]]) -> str:
    if not matches:
        return ""

    lines = ["Base local de conhecimento relevante:"]
    for entry in matches:
        title = str(entry.get("title", "Sem titulo")).strip()
        content = clean_text(entry.get("content", ""))
        lines.append(f"- {title}: {content}")
    return "\n".join(lines)


def load_api_connectors() -> list[dict[str, Any]]:
    payload = load_json_file(AURA_API_CONNECTORS_FILE, default_connector_payload())
    connectors = payload.get("connectors", []) if isinstance(payload, dict) else []
    return [connector for connector in connectors if isinstance(connector, dict)]


def save_api_connectors(connectors: list[dict[str, Any]]) -> None:
    save_json_file(AURA_API_CONNECTORS_FILE, {"connectors": connectors})


def resolve_template_string(template: str, values: dict[str, Any]) -> str:
    resolved = str(template or "")
    for key, value in values.items():
        resolved = resolved.replace(f"{{{key}}}", str(value))

    env_matches = re.findall(r"\$\{([A-Z0-9_]+)\}", resolved)
    for env_name in env_matches:
        resolved = resolved.replace(f"${{{env_name}}}", os.getenv(env_name, ""))
    return resolved


def extract_nested_value(payload: Any, path: str) -> Any:
    current = payload
    for key in [item for item in str(path or "").split(".") if item]:
        if isinstance(current, dict):
            current = current.get(key)
        elif isinstance(current, list) and key.isdigit():
            index = int(key)
            current = current[index] if 0 <= index < len(current) else None
        else:
            return None
    return current


def invoke_registered_api_connector(
    connector_id: str,
    query: str = "",
    params_json: str = "",
) -> dict[str, Any]:
    connectors = load_api_connectors()
    connector = next((item for item in connectors if item.get("id") == connector_id), None)
    if not connector:
        raise ValueError(f"Conector nao encontrado: {connector_id}")
    if not connector.get("enabled", False):
        raise ValueError(f"O conector {connector_id} esta desativado.")

    params_payload: dict[str, Any] = {}
    if params_json.strip():
        decoded = json.loads(params_json)
        if isinstance(decoded, dict):
            params_payload = decoded

    template_values = {
        "query": query,
        **params_payload,
    }
    url = resolve_template_string(str(connector.get("url", "")), template_values)
    method = str(connector.get("method", "GET")).strip().upper()
    headers = {
        key: resolve_template_string(str(value), template_values)
        for key, value in (connector.get("headers", {}) or {}).items()
    }
    timeout_seconds = float(connector.get("timeout_seconds", 15))
    request_params = {
        key: resolve_template_string(str(value), template_values)
        for key, value in (connector.get("params", {}) or {}).items()
    }
    request_body = connector.get("json_body")
    if isinstance(request_body, dict):
        request_body = {
            key: resolve_template_string(str(value), template_values)
            for key, value in request_body.items()
        }

    response = requests.request(
        method=method,
        url=url,
        headers=headers or None,
        params=request_params or None,
        json=request_body if method in {"POST", "PUT", "PATCH"} else None,
        timeout=timeout_seconds,
    )
    if not response.ok:
        raise RuntimeError(
            f"Erro no conector {connector_id}: {response.status_code} {response.text}"
        )

    parsed_payload = parse_json_or_text(response)
    extract_path = str(connector.get("extract_path", "")).strip()
    extracted = extract_nested_value(parsed_payload, extract_path) if extract_path else parsed_payload
    return {
        "connector_id": connector_id,
        "name": connector.get("name", connector_id),
        "query": query,
        "result": extracted,
        "raw": parsed_payload,
    }


def connector_training_summary() -> dict[str, Any]:
    connectors = load_api_connectors()
    return {
        "connector_count": len(connectors),
        "enabled_count": len([item for item in connectors if item.get("enabled")]),
        "connectors": connectors,
    }


def extract_connector_query(message: str) -> str:
    cleaned = clean_text(message)
    if not cleaned:
        return ""

    patterns = [
        r"(?:sobre|about|acerca de|de|on)\s+(.+)$",
        r"(?:pesquise|busque|procure|search|lookup|investiga|buscar)\s+(.+)$",
    ]
    for pattern in patterns:
        match = re.search(pattern, cleaned, flags=re.IGNORECASE)
        if match:
            candidate = clean_text(match.group(1))
            if candidate:
                return candidate.strip(" ?.!")

    fallback = re.sub(
        r"\b(pesquise|busque|procure|search|lookup|wikipedia|internet|web|noticias|news)\b",
        "",
        cleaned,
        flags=re.IGNORECASE,
    )
    return clean_text(fallback).strip(" ?.!")


def should_use_internet_lookup(message: str) -> bool:
    normalized = normalize_intent_text(message)
    intent_terms = (
        "wikipedia",
        "internet",
        "web",
        "pesquise",
        "busque",
        "procure",
        "search",
        "lookup",
        "investiga",
        "noticias",
        "news",
    )
    return text_has_any(normalized, intent_terms)


def stringify_connector_result(result: Any) -> str:
    if isinstance(result, str):
        return clean_text(result)
    if isinstance(result, (int, float, bool)):
        return str(result)
    if isinstance(result, dict):
        important_keys = ("extract", "summary", "description", "title", "snippet")
        chunks: list[str] = []
        for key in important_keys:
            value = result.get(key)
            if value not in (None, ""):
                chunks.append(f"{key}: {clean_text(value)}")
        if chunks:
            return " | ".join(chunks)
    try:
        return clean_text(json.dumps(result, ensure_ascii=False))
    except Exception:
        return clean_text(str(result))


def select_connector_for_locale(locale_code: str, connectors: list[dict[str, Any]]) -> dict[str, Any] | None:
    enabled = [item for item in connectors if item.get("enabled")]
    if not enabled:
        return None

    locale = normalize_locale_code(locale_code)
    preferred_ids = (
        ["wikipedia_summary_en", "wikipedia_summary_global"]
        if locale.startswith("en")
        else ["wikipedia_summary_es", "wikipedia_summary_global"]
        if locale.startswith("es")
        else ["wikipedia_summary_pt", "wikipedia_summary_global"]
    )

    for connector_id in preferred_ids:
        match = next((item for item in enabled if str(item.get("id", "")).strip() == connector_id), None)
        if match:
            return match
    return enabled[0]


def run_internet_lookup(message: str, locale_code: str) -> dict[str, Any] | None:
    if not should_use_internet_lookup(message):
        return None

    query = extract_connector_query(message)
    if not query:
        return None

    connectors = load_api_connectors()
    selected = select_connector_for_locale(locale_code, connectors)
    if not selected:
        return None

    connector_id = str(selected.get("id", "")).strip()
    if not connector_id:
        return None

    try:
        payload = invoke_registered_api_connector(connector_id=connector_id, query=query)
        summary = stringify_connector_result(payload.get("result"))
        if not summary:
            return None
        return {
            "connector_id": connector_id,
            "connector_name": clean_text(payload.get("name") or connector_id),
            "query": query,
            "summary": summary,
        }
    except Exception as error:
        return {
            "connector_id": connector_id,
            "connector_name": clean_text(selected.get("name") or connector_id),
            "query": query,
            "error": clean_text(error),
        }


def extract_location_hint(message: str) -> str:
    normalized = clean_text(message)
    patterns = [
        r"\ben ([A-Za-z0-9' \-]+)$",
        r"\bin ([A-Za-z0-9' \-]+)$",
        r"\ben ([A-Za-z0-9' \-]+)\??$",
        r"\bin ([A-Za-z0-9' \-]+)\??$",
        r"\bem ([A-Za-z0-9' \-]+)$",
        r"\bem ([A-Za-z0-9' \-]+)\??$",
        r"\bde ([A-Za-z0-9' \-]+)$",
        r"\bpara ([A-Za-z0-9' \-]+)$",
    ]
    for pattern in patterns:
        match = re.search(pattern, normalized, flags=re.IGNORECASE)
        if match:
            return clean_text(match.group(1)).strip(" ?.!")
    return AURA_DEFAULT_LOCATION

def geocode_location(location: str, locale_code: str = "pt-BR") -> dict[str, Any]:
    locale = normalize_locale_code(locale_code)
    geocode_language = "en" if locale.startswith("en") else "es" if locale.startswith("es") else "pt"
    response = requests.get(
        "https://geocoding-api.open-meteo.com/v1/search",
        params={
            "name": location,
            "count": 1,
            "language": geocode_language,
            "format": "json",
        },
        timeout=15,
    )
    if not response.ok:
        raise RuntimeError(f"Falha ao geocodificar localidade: {response.status_code} {response.text}")

    payload = response.json()
    results = payload.get("results", [])
    if not results:
        raise ValueError(f"Nao encontrei a localidade {location}.")
    return results[0]

def weather_code_to_text(code: int, locale_code: str = "pt-BR") -> str:
    mapping_pt = {
        0: "ceu limpo",
        1: "quase limpo",
        2: "parcialmente nublado",
        3: "nublado",
        45: "nevoeiro",
        48: "nevoeiro com geada",
        51: "garoa fraca",
        53: "garoa moderada",
        55: "garoa intensa",
        61: "chuva fraca",
        63: "chuva moderada",
        65: "chuva forte",
        71: "neve fraca",
        73: "neve moderada",
        75: "neve forte",
        80: "pancadas fracas",
        81: "pancadas moderadas",
        82: "pancadas fortes",
        95: "trovoadas",
        96: "trovoadas com granizo fraco",
        99: "trovoadas com granizo forte",
    }
    mapping_en = {
        0: "clear sky",
        1: "mostly clear",
        2: "partly cloudy",
        3: "overcast",
        45: "fog",
        48: "freezing fog",
        51: "light drizzle",
        53: "moderate drizzle",
        55: "dense drizzle",
        61: "light rain",
        63: "moderate rain",
        65: "heavy rain",
        71: "light snow",
        73: "moderate snow",
        75: "heavy snow",
        80: "light showers",
        81: "moderate showers",
        82: "strong showers",
        95: "thunderstorm",
        96: "thunderstorm with light hail",
        99: "thunderstorm with heavy hail",
    }
    mapping_es = {
        0: "cielo despejado",
        1: "casi despejado",
        2: "parcialmente nublado",
        3: "nublado",
        45: "niebla",
        48: "niebla helada",
        51: "llovizna leve",
        53: "llovizna moderada",
        55: "llovizna intensa",
        61: "lluvia leve",
        63: "lluvia moderada",
        65: "lluvia fuerte",
        71: "nieve leve",
        73: "nieve moderada",
        75: "nieve intensa",
        80: "chubascos leves",
        81: "chubascos moderados",
        82: "chubascos fuertes",
        95: "tormenta electrica",
        96: "tormenta con granizo leve",
        99: "tormenta con granizo fuerte",
    }

    locale = normalize_locale_code(locale_code)
    mapping = mapping_en if locale.startswith("en") else mapping_es if locale.startswith("es") else mapping_pt
    fallback = (
        "variable conditions"
        if locale.startswith("en")
        else "condiciones variables"
        if locale.startswith("es")
        else "condicoes variaveis"
    )
    return mapping.get(int(code), fallback)

def get_current_weather(location: str = "", locale_code: str = "pt-BR") -> dict[str, Any]:
    location_name = clean_text(location or AURA_DEFAULT_LOCATION)
    locale = normalize_locale_code(locale_code)
    geo = geocode_location(location_name, locale_code=locale)
    response = requests.get(
        "https://api.open-meteo.com/v1/forecast",
        params={
            "latitude": geo["latitude"],
            "longitude": geo["longitude"],
            "current": "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m",
            "timezone": "auto",
        },
        timeout=15,
    )
    if not response.ok:
        raise RuntimeError(f"Falha ao consultar clima: {response.status_code} {response.text}")

    payload = response.json()
    current = payload.get("current", {}) or {}
    city_label = ", ".join(
        item for item in [geo.get("name"), geo.get("admin1"), geo.get("country")] if item
    )
    weather_label = weather_code_to_text(current.get("weather_code", 0), locale_code=locale)

    if locale.startswith("en"):
        summary = (
            f"Right now in {city_label}, weather is {weather_label}, "
            f"temperature {current.get('temperature_2m')}C, feels like {current.get('apparent_temperature')}C "
            f"and wind at {current.get('wind_speed_10m')} km/h."
        )
    elif locale.startswith("es"):
        summary = (
            f"Ahora en {city_label}, el clima esta {weather_label}, "
            f"temperatura de {current.get('temperature_2m')}C, sensacion de {current.get('apparent_temperature')}C "
            f"y viento de {current.get('wind_speed_10m')} km/h."
        )
    else:
        summary = (
            f"Agora em {city_label}, o tempo esta em {weather_label}, "
            f"com temperatura de {current.get('temperature_2m')}C, sensacao de {current.get('apparent_temperature')}C "
            f"e vento em {current.get('wind_speed_10m')} km/h."
        )

    return {
        "location": city_label,
        "summary": summary,
        "temperature_c": current.get("temperature_2m"),
        "apparent_temperature_c": current.get("apparent_temperature"),
        "humidity_pct": current.get("relative_humidity_2m"),
        "wind_speed_kmh": current.get("wind_speed_10m"),
        "weather_code": current.get("weather_code"),
        "source": "open-meteo",
    }

def get_current_time_for_location(location: str = "", locale_code: str = "pt-BR") -> dict[str, Any]:
    location_name = clean_text(location or AURA_DEFAULT_LOCATION)
    locale = normalize_locale_code(locale_code)
    geo = geocode_location(location_name, locale_code=locale)
    timezone_name = str(geo.get("timezone", "") or "").strip()
    if not timezone_name:
        raise RuntimeError(f"Nao encontrei timezone para {location_name}.")

    current_time = datetime.now(ZoneInfo(timezone_name))
    city_label = ", ".join(
        item for item in [geo.get("name"), geo.get("admin1"), geo.get("country")] if item
    )
    formatted = current_time.strftime("%H:%M")
    summary = (
        f"Right now in {city_label} it is {formatted}."
        if locale.startswith("en")
        else f"Ahora en {city_label} son las {formatted}."
        if locale.startswith("es")
        else f"Agora em {city_label} sao {formatted}."
    )
    return {
        "location": city_label,
        "timezone": timezone_name,
        "time_24h": formatted,
        "summary": summary,
    }

def to_float(value: Any) -> float | None:
    try:
        numeric = float(value)
        if numeric != numeric:  # NaN
            return None
        return numeric
    except (TypeError, ValueError):
        return None


def normalize_client_context(raw_context: Any) -> dict[str, Any]:
    if not isinstance(raw_context, dict):
        return {}

    context: dict[str, Any] = {}
    timezone_name = str(raw_context.get("timezone", "") or "").strip()
    local_time_iso = clean_text(raw_context.get("local_time_iso"))
    local_time_24h = clean_text(raw_context.get("local_time_24h"))
    locale = clean_text(raw_context.get("locale"))
    if timezone_name:
        context["timezone"] = timezone_name
    if local_time_iso:
        context["local_time_iso"] = local_time_iso
    if local_time_24h:
        context["local_time_24h"] = local_time_24h
    if locale:
        context["locale"] = locale

    weather_payload = raw_context.get("weather")
    if isinstance(weather_payload, dict):
        context["weather"] = weather_payload

    return context


def build_time_from_client_context(client_context: dict[str, Any]) -> dict[str, Any] | None:
    if not client_context:
        return None

    timezone_name = str(client_context.get("timezone", "") or "").strip()
    formatted_time = clean_text(client_context.get("local_time_24h"))
    local_time_iso = clean_text(client_context.get("local_time_iso"))

    if not formatted_time and local_time_iso:
        try:
            iso_value = (
                local_time_iso[:-1] + "+00:00" if local_time_iso.endswith("Z") else local_time_iso
            )
            parsed = datetime.fromisoformat(iso_value)
            if timezone_name:
                try:
                    parsed = parsed.astimezone(ZoneInfo(timezone_name))
                except Exception:
                    pass
            formatted_time = parsed.strftime("%H:%M")
        except Exception:
            formatted_time = ""

    if not formatted_time and timezone_name:
        try:
            formatted_time = datetime.now(ZoneInfo(timezone_name)).strftime("%H:%M")
        except Exception:
            formatted_time = ""

    if not formatted_time:
        return None

    summary = (
        f"No seu dispositivo agora sao {formatted_time} ({timezone_name})."
        if timezone_name
        else f"No seu dispositivo agora sao {formatted_time}."
    )
    return {
        "location": "seu dispositivo",
        "timezone": timezone_name or "local",
        "time_24h": formatted_time,
        "summary": summary,
        "source": "client_context",
    }


def build_weather_from_client_context(client_context: dict[str, Any]) -> dict[str, Any] | None:
    weather_payload = client_context.get("weather") if isinstance(client_context, dict) else None
    if not isinstance(weather_payload, dict):
        return None

    temperature = to_float(weather_payload.get("temperature_c"))
    apparent_temperature = to_float(weather_payload.get("apparent_temperature_c"))
    wind_speed = to_float(weather_payload.get("wind_speed_kmh"))
    weather_code = to_float(weather_payload.get("weather_code"))
    condition = clean_text(weather_payload.get("condition"))
    if not condition and weather_code is not None:
        condition = weather_code_to_text(int(weather_code))
    summary = clean_text(weather_payload.get("summary"))

    if not summary:
        resolved_condition = condition or "condicoes variaveis"
        temperature_label = f"{temperature:.1f}" if temperature is not None else "--"
        apparent_label = f"{apparent_temperature:.1f}" if apparent_temperature is not None else "--"
        wind_label = f"{wind_speed:.1f}" if wind_speed is not None else "--"
        summary = (
            "Agora na sua localizacao aproximada, "
            f"o tempo esta em {resolved_condition}, com temperatura de {temperature_label} graus C, "
            f"sensacao de {apparent_label} graus C e vento em {wind_label} km/h."
        )

    return {
        "location": "sua localizacao aproximada",
        "summary": summary,
        "temperature_c": temperature,
        "apparent_temperature_c": apparent_temperature,
        "humidity_pct": to_float(weather_payload.get("humidity_pct")),
        "wind_speed_kmh": wind_speed,
        "weather_code": int(weather_code) if weather_code is not None else None,
        "source": str(weather_payload.get("source", "") or "").strip() or "client_context",
    }


def build_runtime_context(
    message: str,
    client_context: dict[str, Any] | None = None,
    locale_code: str = "pt-BR",
) -> dict[str, Any]:
    normalized = normalize_intent_text(message)
    normalized_client_context = normalize_client_context(client_context)
    context: dict[str, Any] = {
        "knowledge_matches": search_knowledge_entries(message),
        "weather": None,
        "time": None,
        "internet_lookup": None,
    }

    weather_terms = (
        "clima",
        "tempo agora",
        "temperatura",
        "chuva",
        "frio",
        "calor",
        "weather",
        "temperature",
        "rain",
        "forecast",
        "clima hoy",
        "temperatura",
        "lluvia",
    )
    if text_has_any(normalized, weather_terms):
        weather_from_client = build_weather_from_client_context(normalized_client_context)
        if weather_from_client:
            context["weather"] = weather_from_client
        else:
            try:
                context["weather"] = get_current_weather(
                    extract_location_hint(message),
                    locale_code=locale_code,
                )
            except Exception as error:
                context["weather_error"] = str(error)

    time_terms = (
        "que horas",
        "horario",
        "hora agora",
        "horas sao",
        "what time",
        "current time",
        "time now",
        "que hora",
        "hora actual",
    )
    if text_has_any(normalized, time_terms):
        time_from_client = build_time_from_client_context(normalized_client_context)
        if time_from_client:
            context["time"] = time_from_client
        else:
            try:
                context["time"] = get_current_time_for_location(
                    extract_location_hint(message),
                    locale_code=locale_code,
                )
            except Exception as error:
                context["time_error"] = str(error)

    internet_lookup = run_internet_lookup(message, locale_code=locale_code)
    if internet_lookup:
        context["internet_lookup"] = internet_lookup

    return context


def format_runtime_context_for_prompt(runtime_context: dict[str, Any]) -> str:
    blocks: list[str] = []
    knowledge_context = format_knowledge_context(runtime_context.get("knowledge_matches", []))
    if knowledge_context:
        blocks.append(knowledge_context)

    weather = runtime_context.get("weather")
    if weather:
        blocks.append(f"Dado externo de clima em tempo real: {weather['summary']}")

    current_time = runtime_context.get("time")
    if current_time:
        blocks.append(f"Dado externo de horario: {current_time['summary']}")

    internet_lookup = runtime_context.get("internet_lookup")
    if isinstance(internet_lookup, dict):
        if internet_lookup.get("summary"):
            blocks.append(
                "Dado externo da internet: "
                f"{internet_lookup.get('summary')} (fonte: {internet_lookup.get('connector_name', 'conector')})"
            )
        elif internet_lookup.get("error"):
            blocks.append(
                "Tentativa de consulta na internet sem sucesso: "
                f"{internet_lookup.get('error')}"
            )

    return "\n\n".join(blocks)


def build_augmented_message(message: str, runtime_context: dict[str, Any]) -> str:
    context_text = format_runtime_context_for_prompt(runtime_context)
    if not context_text:
        return message

    return (
        f"{message}\n\n"
        "Contexto adicional verificado para responder melhor:\n"
        f"{context_text}\n\n"
        "Use esse contexto apenas quando ele realmente ajudar na resposta."
    )


def home_assistant_enabled() -> bool:
    return bool(HOME_ASSISTANT_URL and HOME_ASSISTANT_TOKEN)


def slugify_token(text: str) -> str:
    token = re.sub(r"[^a-z0-9]+", "_", str(text or "").strip().lower())
    return token.strip("_") or "geral"


def normalize_device_domain(device: str) -> str:
    normalized = str(device or "").strip().lower()
    if any(keyword in normalized for keyword in ("luz", "lamp", "lampada", "ilumin")):
        return "light"
    if any(keyword in normalized for keyword in ("ventil", "fan")):
        return "fan"
    if any(keyword in normalized for keyword in ("cortina", "persiana", "cover")):
        return "cover"
    if any(keyword in normalized for keyword in ("tv", "televis", "media", "som", "speaker")):
        return "media_player"
    if any(keyword in normalized for keyword in ("ar", "clima", "temperatura", "climate")):
        return "climate"
    return "switch"


def normalize_home_action(action: str) -> str:
    normalized = str(action or "").strip().lower()
    mapping = {
        "ligar": "turn_on",
        "acender": "turn_on",
        "ativar": "turn_on",
        "desligar": "turn_off",
        "apagar": "turn_off",
        "desativar": "turn_off",
        "alternar": "toggle",
        "toggle": "toggle",
        "abrir": "open",
        "fechar": "close",
        "pausar": "pause",
        "play": "play",
        "tocar": "play",
        "retomar": "play",
        "status": "status",
        "consultar": "status",
    }
    return mapping.get(normalized, normalized or "status")


def build_entity_id(device: str, room: str = "", explicit_entity_id: str = "") -> str:
    if explicit_entity_id:
        return explicit_entity_id.strip().lower()
    domain = normalize_device_domain(device)
    room_slug = slugify_token(room) if room else "geral"
    device_slug = slugify_token(device)
    return f"{domain}.{room_slug}_{device_slug}"


def get_home_assistant_headers() -> dict[str, str]:
    if not home_assistant_enabled():
        raise ValueError("Home Assistant nao configurado no ambiente.")
    return {
        "Authorization": f"Bearer {HOME_ASSISTANT_TOKEN}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }


def get_simulated_device_state(entity_id: str, device: str, room: str) -> dict[str, Any]:
    state = SIMULATED_SMART_HOME_STATE.get(entity_id)
    if state:
        return state

    default_state = {
        "entity_id": entity_id,
        "device": device,
        "room": room or "geral",
        "state": "off",
        "brightness_pct": None,
    }
    SIMULATED_SMART_HOME_STATE[entity_id] = default_state
    return default_state


def build_focus_session(
    goal: str,
    available_minutes: int,
    energy_level: str = "media",
    interruptions: str = "",
) -> dict[str, Any]:
    total_minutes = max(15, min(int(available_minutes or 25), 240))
    energy = str(energy_level or "media").strip().lower()
    interruption_list = split_csv_values(interruptions)
    warmup = 5 if total_minutes >= 30 else 3
    review = 5 if total_minutes >= 35 else 3
    deep_work = max(10, total_minutes - warmup - review)
    cadence = "blocos curtos e objetivos" if energy in {"baixa", "low"} else "bloco principal continuo"

    return {
        "goal": goal.strip(),
        "total_minutes": total_minutes,
        "energy_level": energy_level,
        "cadence": cadence,
        "interruptions_to_reduce": interruption_list,
        "steps": [
            f"Preparacao do ambiente por {warmup} minutos",
            f"Execucao principal por {deep_work} minutos",
            f"Fechamento e revisao por {review} minutos",
        ],
        "light_signal": "azul suave no inicio, branco aquecido durante foco, tom calmo no encerramento",
    }


def create_meeting_plan(
    topic: str,
    objective: str,
    attendees: str = "",
    duration_minutes: int = 30,
) -> dict[str, Any]:
    total_minutes = max(15, min(int(duration_minutes or 30), 120))
    attendee_list = split_csv_values(attendees)
    intro = 5
    wrap_up = 5
    core_time = max(5, total_minutes - intro - wrap_up)

    return {
        "topic": topic.strip(),
        "objective": objective.strip(),
        "attendees": attendee_list,
        "duration_minutes": total_minutes,
        "agenda": [
            {"title": "Contexto rapido", "minutes": intro},
            {"title": "Discussao principal", "minutes": core_time},
            {"title": "Decisoes e proximos passos", "minutes": wrap_up},
        ],
        "expected_outputs": [
            "decisao principal registrada",
            "responsaveis definidos",
            "prazo alinhado",
        ],
    }


def recommend_light_signal(mode: str, urgency: str = "normal", speaking: bool = False) -> dict[str, Any]:
    normalized_mode = str(mode or "escuta").strip().lower()
    normalized_urgency = str(urgency or "normal").strip().lower()

    if normalized_mode in {"foco", "focus", "deep work"}:
        color = "azul suave"
    elif normalized_mode in {"processamento", "thinking", "analise"}:
        color = "branco aquecido"
    elif normalized_mode in {"resposta", "speaking", "fala"}:
        color = "dourado sutil" if speaking else "branco quente"
    else:
        color = "aura neutra"

    intensity = "media-alta" if normalized_urgency in {"alta", "high", "urgente"} else "suave"
    return {
        "mode": mode,
        "urgency": urgency,
        "speaking": bool(speaking),
        "color": color,
        "intensity": intensity,
        "meaning": f"O sistema esta em modo {mode} com urgencia {urgency}.",
    }


def set_simulated_device_state(
    device: str,
    action: str,
    room: str = "",
    explicit_entity_id: str = "",
    brightness_pct: int | None = None,
) -> dict[str, Any]:
    entity_id = build_entity_id(device, room, explicit_entity_id)
    normalized_action = normalize_home_action(action)
    state = get_simulated_device_state(entity_id, device, room)

    if normalized_action in {"turn_on", "open", "play"}:
        state["state"] = "on"
    elif normalized_action in {"turn_off", "close", "pause"}:
        state["state"] = "off"
    elif normalized_action == "toggle":
        state["state"] = "off" if state["state"] == "on" else "on"

    if brightness_pct is not None:
        state["brightness_pct"] = max(0, min(int(brightness_pct), 100))

    SIMULATED_SMART_HOME_STATE[entity_id] = state
    return {
        "success": True,
        "mode": "simulated",
        "entity_id": entity_id,
        "action": normalized_action,
        "state": state,
    }


def control_home_assistant_device(
    device: str,
    action: str,
    room: str = "",
    explicit_entity_id: str = "",
    brightness_pct: int | None = None,
) -> dict[str, Any]:
    entity_id = build_entity_id(device, room, explicit_entity_id)
    normalized_action = normalize_home_action(action)

    if not home_assistant_enabled():
        return set_simulated_device_state(
            device=device,
            action=action,
            room=room,
            explicit_entity_id=explicit_entity_id,
            brightness_pct=brightness_pct,
        )

    if normalized_action == "status":
        response = requests.get(
            f"{HOME_ASSISTANT_URL}/api/states/{entity_id}",
            headers=get_home_assistant_headers(),
            timeout=15,
            verify=HOME_ASSISTANT_VERIFY_SSL,
        )
        if not response.ok:
            raise RuntimeError(
                f"Erro Home Assistant ao consultar {entity_id}: {response.status_code} {response.text}"
            )
        return {
            "success": True,
            "mode": "home_assistant",
            "entity_id": entity_id,
            "action": normalized_action,
            "state": response.json(),
        }

    domain = entity_id.split(".", 1)[0]
    service_map = {
        "turn_on": "turn_on",
        "turn_off": "turn_off",
        "toggle": "toggle",
        "open": "open_cover",
        "close": "close_cover",
        "play": "media_play",
        "pause": "media_pause",
    }
    service = service_map.get(normalized_action)
    if not service:
        raise ValueError(f"Acao de automacao nao suportada: {action}")

    payload: dict[str, Any] = {"entity_id": entity_id}
    if brightness_pct is not None:
        payload["brightness_pct"] = max(0, min(int(brightness_pct), 100))

    response = requests.post(
        f"{HOME_ASSISTANT_URL}/api/services/{domain}/{service}",
        headers=get_home_assistant_headers(),
        json=payload,
        timeout=20,
        verify=HOME_ASSISTANT_VERIFY_SSL,
    )
    if not response.ok:
        raise RuntimeError(
            f"Erro Home Assistant ao executar {service} em {entity_id}: {response.status_code} {response.text}"
        )

    return {
        "success": True,
        "mode": "home_assistant",
        "entity_id": entity_id,
        "action": normalized_action,
        "result": response.json(),
    }


AURA_GEMINI_TOOLS = [
    build_focus_session,
    create_meeting_plan,
    recommend_light_signal,
    control_home_assistant_device,
    lookup_knowledge_base,
    get_current_weather,
    get_current_time_for_location,
    invoke_registered_api_connector,
    connector_training_summary,
]


def normalize_history(raw_history: Any) -> list[dict[str, str]]:
    if not isinstance(raw_history, list):
        return []

    history: list[dict[str, str]] = []
    for item in raw_history[-8:]:
        if not isinstance(item, dict):
            continue

        text = clean_text(item.get("text"))
        if not text:
            continue

        role = "assistant" if item.get("role") == "assistant" else "user"
        history.append({"role": role, "text": text})
    return history


def build_gemini_contents(message: str, history: list[dict[str, str]]) -> list[types.Content]:
    contents: list[types.Content] = []
    for item in history:
        contents.append(
            types.Content(
                role="model" if item["role"] == "assistant" else "user",
                parts=[types.Part.from_text(text=item["text"])],
            )
        )

    contents.append(
        types.Content(
            role="user",
            parts=[types.Part.from_text(text=message)],
        )
    )
    return contents


def ask_gemini(message: str, history: list[dict[str, str]], system_prompt: str = SYSTEM_PROMPT) -> str:
    client = get_gemini_client()
    contents = build_gemini_contents(message, history)

    try:
        config = types.GenerateContentConfig()
        config.system_instruction = system_prompt
        config.temperature = 0.8
        config.safety_settings = GEMINI_SAFETY_SETTINGS
        config.response_mime_type = "text/plain"
        config.tools = AURA_GEMINI_TOOLS
        automatic_function_calling = types.AutomaticFunctionCallingConfig()
        automatic_function_calling.maximum_remote_calls = 3
        config.automatic_function_calling = automatic_function_calling
        chunks = client.models.generate_content_stream(
            model=GEMINI_MODEL,
            contents=contents,
            config=config,
        )
        response_parts: list[str] = []
        for chunk in chunks:
            chunk_text = getattr(chunk, "text", None)
            if isinstance(chunk_text, str) and chunk_text:
                response_parts.append(chunk_text)
        response_text = "".join(response_parts)
        if response_text.strip():
            return response_text.strip()
    except Exception as error:
        print(f"Falha no Gemini com tools/stream, usando fallback simples: {error}")

    fallback_config = types.GenerateContentConfig()
    fallback_config.system_instruction = system_prompt
    fallback_config.temperature = 0.8
    fallback_config.safety_settings = GEMINI_SAFETY_SETTINGS
    fallback_config.response_mime_type = "text/plain"
    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=contents,
        config=fallback_config,
    )
    response_text = clean_text(getattr(response, "text", "") or "")
    return response_text or "Desculpe, nao consegui gerar uma resposta agora."


def is_quota_error(error: Exception) -> bool:
    normalized = str(error).lower()
    return (
        "resource_exhausted" in normalized
        or "quota" in normalized
        or "rate limit" in normalized
        or "429" in normalized
    )


def is_timeout_error(error: Exception) -> bool:
    normalized = str(error).lower()
    return (
        "timeout" in normalized
        or "timed out" in normalized
        or "deadline exceeded" in normalized
        or "aborterror" in normalized
        or "408" in normalized
        or "504" in normalized
    )


def is_server_error(error: Exception) -> bool:
    normalized = str(error).lower()
    status_code = getattr(error, "status_code", None)
    if isinstance(status_code, int) and 500 <= status_code < 600:
        return True
    return (
        " 500" in normalized
        or " 502" in normalized
        or " 503" in normalized
        or " 504" in normalized
        or "internal" in normalized
        or "unavailable" in normalized
        or "server error" in normalized
    )


def should_fallback_to_llama(error: Exception) -> bool:
    return is_quota_error(error) or is_timeout_error(error) or is_server_error(error)


def extract_user_name_hint(message: str) -> str:
    text = clean_text(message)
    match = re.search(
        r"\bmeu nome\s+(?:e|eh|\u00e9)?\s*([A-Za-z\u00c0-\u00ff][A-Za-z\u00c0-\u00ff'\-]{1,30})",
        text,
        flags=re.IGNORECASE,
    )
    if match:
        return match.group(1).strip()
    return ""


def normalize_intent_text(text: str) -> str:
    lowered = clean_text(text).lower()
    replacements = {
        "\u00e1": "a",
        "\u00e0": "a",
        "\u00e3": "a",
        "\u00e2": "a",
        "\u00e9": "e",
        "\u00ea": "e",
        "\u00ed": "i",
        "\u00f3": "o",
        "\u00f4": "o",
        "\u00f5": "o",
        "\u00fa": "u",
        "\u00e7": "c",
    }
    for source, target in replacements.items():
        lowered = lowered.replace(source, target)
    lowered = re.sub(r"\s+", " ", lowered)
    return lowered.strip()


def text_has_any(text: str, terms: tuple[str, ...]) -> bool:
    return any(term in text for term in terms)


def build_local_aura_fallback_response(
    message: str,
    history: list[dict[str, str]],
    runtime_context: dict[str, Any] | None = None,
) -> str:
    text = clean_text(message)
    normalized = normalize_intent_text(text)
    user_name = extract_user_name_hint(text)
    runtime_context = runtime_context or {}
    weather_context = runtime_context.get("weather")
    weather_error = runtime_context.get("weather_error")
    time_context = runtime_context.get("time")
    time_error = runtime_context.get("time_error")
    knowledge_matches = runtime_context.get("knowledge_matches", [])

    if weather_context:
        return str(weather_context.get("summary") or "")

    if weather_error and text_has_any(
        normalized,
        ("clima", "tempo agora", "temperatura", "chuva", "frio", "calor"),
    ):
        location = extract_location_hint(text) or AURA_DEFAULT_LOCATION
        return (
            f"Eu nao consegui consultar o clima em tempo real de {location} agora. "
            "A fonte externa de clima nao respondeu neste momento. "
            "Se quiser, eu posso tentar de novo daqui a pouco ou seguir te ajudando com outra informacao."
        )

    if time_context:
        return str(time_context.get("summary") or "")

    if time_error and text_has_any(
        normalized,
        ("que horas", "horario", "hora agora", "horas sao"),
    ):
        location = extract_location_hint(text) or AURA_DEFAULT_LOCATION
        return (
            f"Eu nao consegui consultar o horario de {location} agora. "
            "A fonte externa de horario nao respondeu neste momento. "
            "Se quiser, eu posso tentar novamente em instantes."
        )

    if knowledge_matches and text_has_any(normalized, ("luz", "semantica", "ilumin")):
        semantic_entry = next(
            (
                entry
                for entry in knowledge_matches
                if text_has_any(
                    normalize_intent_text(
                        f"{entry.get('title', '')} {' '.join(entry.get('tags', []))} {entry.get('content', '')}"
                    ),
                    ("luz", "semantica", "ilumin"),
                )
            ),
            None,
        )
        if semantic_entry:
            return clean_text(semantic_entry.get("content", ""))

    if text_has_any(
        normalized,
        (
            "ta ai",
            "esta ai",
            "ta me ouvindo",
            "esta me ouvindo",
            "voce ta ai",
            "voce esta ai",
        ),
    ):
        return (
            "Sim, estou aqui com voce. "
            "Eu sou a Aura, a assistente da AuraMind, e posso continuar te ajudando com foco, organizacao, estudo e explicacoes sobre o produto."
        )

    if text_has_any(
        normalized,
        (
            "qual seu nome",
            "quem e voce",
            "se apresente",
            "apresente",
            "conversar",
            "falar comigo",
        ),
    ):
        if user_name:
            return (
                f"Prazer, {user_name}. "
                "Eu sou a Aura, a assistente de voz da AuraMind. "
                "Fui pensada para conversar de um jeito natural, ajudar no foco, reduzir a sobrecarga de telas e acompanhar sua rotina com mais calma e contexto. "
                "Se quiser, eu tambem posso te chamar pelo seu nome daqui para frente."
            )
        return (
            "Eu sou a Aura, a assistente de voz da AuraMind. "
            "Fui pensada para conversar de um jeito natural, ajudar no foco, reduzir a sobrecarga de telas e acompanhar sua rotina com mais calma e contexto. "
            "Se quiser, me diga como voce gosta de ser chamado e eu sigo assim com voce."
        )

    if text_has_any(
        normalized,
        (
            "uso cotidiano",
            "dia a dia",
            "dia-a-dia",
            "rotina",
            "como e o dia",
            "como e o uso",
            "primeiro contato ate o uso cotidiano",
        ),
    ):
        return (
            "No dia a dia, o AuraMind entra como uma presenca de apoio, nao como mais uma tela pedindo atencao. "
            "De manha, ele pode te ajudar a organizar prioridades, lembrar compromissos e preparar um modo de foco para comecar bem. "
            "Durante estudo ou trabalho, a conversa por voz reduz a friccao para fazer perguntas, registrar ideias e conduzir pequenas automacoes, enquanto a luz semantica mostra o estado do sistema de forma discreta. "
            "Ao longo do dia, ele acompanha mudancas de contexto, como reuniao, concentracao ou pausa, e ajuda voce a manter ritmo sem sobrecarga informacional. "
            "A ideia e que ele se torne um apoio continuo de organizacao, foco e presenca ambiental."
        )

    if text_has_any(
        normalized,
        (
            "como funciona realmente",
            "funciona realmente",
            "como voce funciona",
            "como funciona de verdade",
            "funciona de verdade",
            "como funciona no dia a dia",
            "como funciona",
        ),
    ):
        return (
            "Funciono como uma assistente de ambiente orientada por voz e contexto. "
            "Voce fala comigo de forma natural, eu interpreto sua intencao, organizo a resposta e, quando faz sentido, ativo recursos como apoio a foco, reunioes, sinais de luz e respostas faladas. "
            "A proposta central e reduzir atrito: menos troca de telas, menos interrupcao e mais continuidade na rotina. "
            "Em vez de depender so de interface visual, o AuraMind mistura conversa, automacao e feedback luminoso para te manter informado sem te dispersar."
        )

    if text_has_any(
        normalized,
        (
            "jornada",
            "primeiro uso",
            "como comeca",
            "como comecar",
            "do primeiro contato",
            "descoberta",
            "configuracao",
            "configuracao inicial",
            "configuracao",
        ),
    ):
        return (
            "A jornada do AuraMind costuma acontecer em quatro momentos. "
            "Primeiro vem a descoberta, quando voce entende a proposta de voz natural, luz semantica e apoio a foco. "
            "Depois vem a configuracao, com preferencias de uso, rotina e possiveis integracoes. "
            "No primeiro uso, a pessoa experimenta conversar, pedir apoio para estudo ou organizacao e perceber como a assistente responde no ambiente. "
            "No uso cotidiano, isso vira um habito leve: menos friccao, mais contexto e uma sensacao de presenca inteligente ao longo do dia."
        )

    if text_has_any(
        normalized,
        (
            "voz natural",
            "mais natural",
            "acolhedora",
            "conversa por voz",
            "falar comigo",
            "me ouvir",
            "me ouvir melhor",
        ),
    ):
        return (
            "A ideia da voz no AuraMind e soar mais humana, calma e proxima. "
            "Em vez de respostas secas ou mecanicas, a experiencia foi pensada para manter fluidez, clareza e um ritmo mais acolhedor. "
            "Isso ajuda especialmente em momentos de foco ou cansaco, porque a interacao fica mais leve e menos agressiva do que ficar alternando janelas e notificacoes."
        )

    if text_has_any(
        normalized,
        (
            "me acordaria",
            "me acordar",
            "acordaria",
            "acordar de manha",
            "alarme",
            "de manha",
        ),
    ):
        return (
            "De manha, eu poderia te acordar de um jeito calmo e contextual. "
            "Por exemplo: bom dia, agora sao sete horas, hoje voce tem aula as oito e eu posso comecar seu modo de foco em seguida. "
            "A ideia nao e ser so um alarme, e sim abrir o dia com orientacao, ritmo e menos atrito."
        )

    if text_has_any(
        normalized,
        (
            "luz",
            "semantica",
            "ilumin",
        ),
    ):
        return (
            "A luz semantica e um dos diferenciais do AuraMind. "
            "Ela funciona como um feedback visual simples e discreto. "
            "Em vez de te chamar para a tela o tempo todo, ela mostra o que esta acontecendo por cor e atmosfera, como escuta, processamento ou resposta."
        )

    if text_has_any(
        normalized,
        (
            "estudar",
            "estudo",
            "distrac",
            "foco",
            "concentr",
        ),
    ):
        return (
            "O AuraMind te ajuda a estudar com menos distracao porque tira parte da sua rotina da tela e leva isso para uma conversa mais natural por voz. "
            "Ele pode organizar sessoes de foco, reduzir friccao nas transicoes da rotina e usar a luz semantica para te dar feedback sem roubar sua atencao. "
            "Na pratica, a ideia e te manter mais presente na tarefa e menos preso a notificacoes e mudancas de contexto."
        )

    if text_has_any(
        normalized,
        (
            "o que voce consegue fazer",
            "o que voce faz",
            "tipo alexa",
            "responder de tudo",
            "como pode me ajudar",
            "como voce me ajuda",
        ),
    ):
        return (
            "Hoje eu consigo conversar de forma natural, explicar o AuraMind, apoiar estudo e foco, orientar rotina, responder clima e horario quando as fontes estiverem disponiveis, e tambem usar conhecimentos e APIs que voce cadastrar no sistema. "
            "Entao, em vez de me treinar do zero como um novo modelo, o caminho mais pratico aqui e me alimentar com uma base de conhecimento e conectores de dados para eu ficar cada vez mais util no seu contexto."
        )

    if text_has_any(
        normalized,
        (
            "valor",
            "preco",
            "quanto custa",
            "qual que e o valor",
            "qual o valor",
        ),
    ):
        return (
            f"No material atual do projeto, o valor de referencia aparece como {AURAMIND_REFERENCE_PRICE}, {AURAMIND_REFERENCE_INSTALLMENT}. "
            "Mais do que um dispositivo isolado, a proposta de valor do AuraMind esta em juntar voz natural, apoio de foco, automacao inteligente e luz semantica em uma experiencia unica. "
            "A ideia e economizar atencao, reduzir sobrecarga e tornar a rotina mais fluida."
        )

    if text_has_any(
        normalized,
        (
            "proposta",
            "proposta de valor",
            "o que faz",
            "qual que faz",
            "qual a proposta",
            "auramind",
        ),
    ):
        return (
            "O AuraMind e uma experiencia de assistencia inteligente pensada para conectar voz, ambiente e rotina. "
            "A proposta e reduzir atrito no dia a dia, melhorar foco e organizacao, e dar respostas naturais sem exigir tela o tempo todo. "
            "Ele conversa por voz, pode apoiar momentos de estudo e trabalho, e usa luz semantica para comunicar estados do sistema com discricao. "
            f"No material atual do projeto, o valor de referencia aparece como {AURAMIND_REFERENCE_PRICE}, {AURAMIND_REFERENCE_INSTALLMENT}. "
            "Se quiser, eu posso te explicar tambem a jornada completa de uso, do primeiro contato ate o uso cotidiano."
        )

    if user_name:
        return (
            f"Prazer, {user_name}. "
            "Eu sigo aqui com voce. Posso te ajudar com apresentacao do AuraMind, foco nos estudos, organizacao da rotina ou explicacoes sobre como a experiencia funciona."
        )

    recent_user_topics = " ".join(
        item["text"] for item in history[-4:] if item.get("role") == "user"
    )
    recent_user_topics = normalize_intent_text(recent_user_topics)

    if text_has_any(recent_user_topics, ("uso cotidiano", "dia a dia", "rotina")):
        return (
            "No uso cotidiano, o AuraMind funciona como uma camada de apoio constante. "
            "Ele ajuda a abrir o dia com mais clareza, acompanhar estudo e trabalho com menos troca de contexto e manter uma presenca inteligente no ambiente sem exigir tela o tempo todo."
        )

    if knowledge_matches:
        top_match = knowledge_matches[0]
        top_content = clean_text(top_match.get("content", ""))
        if top_content:
            return top_content

    if text_has_any(recent_user_topics, ("auramind", "foco")):
        return (
            "Eu sigo com voce. "
            "Mesmo quando a IA principal oscila, eu ainda posso te explicar a proposta do AuraMind, sugerir formas de foco e organizar melhor a conversa por aqui. "
            "Se quiser, me diga se voce prefere que eu fale sobre estudo, rotina, produto ou voz."
        )

    return (
        "Eu sigo aqui com voce. "
        "Posso continuar te ajudando com foco, organizacao, estudo e com uma apresentacao clara do AuraMind. "
        "Se quiser, me diga o que voce quer entender melhor agora e eu continuo daqui."
    )


def build_openai_input(message: str, history: list[dict[str, str]]) -> list[dict[str, Any]]:
    input_items: list[dict[str, Any]] = []
    for item in history:
        input_items.append(
            {
                "role": "assistant" if item["role"] == "assistant" else "user",
                "content": [{"type": "input_text", "text": item["text"]}],
            }
        )

    input_items.append(
        {
            "role": "user",
            "content": [{"type": "input_text", "text": message}],
        }
    )
    return input_items


def normalize_openai_input(raw_input: Any) -> list[dict[str, Any]] | str | None:
    if raw_input is None:
        return None
    if isinstance(raw_input, str):
        text = raw_input.strip()
        return text or None
    if isinstance(raw_input, list):
        return raw_input
    return None


def normalize_tools(raw_tools: Any) -> list[dict[str, Any]] | None:
    if isinstance(raw_tools, list):
        return raw_tools
    return None


def extract_openai_text(response: Any) -> str:
    output_text = getattr(response, "output_text", "")
    if output_text:
        return output_text.strip()

    text_parts: list[str] = []
    for item in getattr(response, "output", []) or []:
        for content in getattr(item, "content", []) or []:
            text = getattr(content, "text", None)
            if text:
                text_parts.append(text)
    return "".join(text_parts).strip()


def normalize_chat_completion_content(content: Any) -> str:
    if isinstance(content, str):
        return content.strip()

    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, dict):
                text = item.get("text") or item.get("content")
                if text:
                    parts.append(str(text))
            else:
                text = getattr(item, "text", None) or getattr(item, "content", None)
                if text:
                    parts.append(str(text))
        return "".join(parts).strip()

    return ""


def build_llama_messages(
    message: str,
    history: list[dict[str, str]],
    instructions: str,
) -> list[ChatCompletionMessageParam]:
    messages: list[ChatCompletionMessageParam] = []
    if instructions:
        system_message: ChatCompletionSystemMessageParam = {"role": "system", "content": instructions}
        messages.append(system_message)

    for item in history:
        content = str(item.get("text") or "")
        if item.get("role") == "assistant":
            assistant_message: ChatCompletionAssistantMessageParam = {"role": "assistant", "content": content}
            messages.append(assistant_message)
        else:
            user_message: ChatCompletionUserMessageParam = {"role": "user", "content": content}
            messages.append(user_message)

    final_message: ChatCompletionUserMessageParam = {"role": "user", "content": message}
    messages.append(final_message)
    return messages


def ask_openai(
    message: str,
    history: list[dict[str, str]],
    payload: dict[str, Any],
    system_prompt: str = SYSTEM_PROMPT,
) -> str:
    client = get_openai_client()
    model = str(payload.get("model") or payload.get("openaiModel") or OPENAI_MODEL).strip()
    instructions = str(payload.get("instructions") or system_prompt).strip()
    request_input = normalize_openai_input(payload.get("input")) or build_openai_input(message, history)
    reasoning_effort = str(payload.get("reasoningEffort") or OPENAI_REASONING_EFFORT).strip().lower()
    max_output_tokens = int(payload.get("maxOutputTokens") or 350)

    request_kwargs: dict[str, Any] = {
        "model": model,
        "instructions": instructions,
        "input": request_input,
        "max_output_tokens": max_output_tokens,
    }

    tools = normalize_tools(payload.get("tools"))
    if tools:
        request_kwargs["tools"] = tools

    if model.startswith("gpt-5") and reasoning_effort:
        request_kwargs["reasoning"] = {"effort": reasoning_effort}

    response = client.responses.create(**request_kwargs)
    response_text = extract_openai_text(response)
    return response_text or "Desculpe, nao consegui gerar uma resposta agora."


def ask_llama(
    message: str,
    history: list[dict[str, str]],
    payload: dict[str, Any],
    system_prompt: str = SYSTEM_PROMPT,
) -> str:
    client = get_llama_client()
    model = str(payload.get("model") or payload.get("llamaModel") or LLAMA_MODEL).strip()
    instructions = str(payload.get("instructions") or system_prompt).strip()
    max_output_tokens = int(payload.get("maxOutputTokens") or LLAMA_MAX_OUTPUT_TOKENS)
    temperature = float(payload.get("temperature") or LLAMA_TEMPERATURE)

    response = client.chat.completions.create(
        model=model,
        messages=build_llama_messages(message, history, instructions),
        max_tokens=max_output_tokens,
        temperature=temperature,
    )

    completion_message = getattr(response, "completion_message", None)
    response_text = normalize_chat_completion_content(completion_message)
    if response_text:
        return response_text

    # Fallback defensivo para respostas em formato semelhante ao OpenAI.
    choices = getattr(response, "choices", None) or []
    if choices:
        message_content = getattr(choices[0].message, "content", "")
        response_text = normalize_chat_completion_content(message_content)
        if response_text:
            return response_text

    return "Desculpe, nao consegui gerar uma resposta agora."


def get_openai_client() -> OpenAI:
    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    if not api_key:
        raise ValueError("OPENAI_API_KEY nao definido no ambiente.")
    return OpenAI(api_key=api_key)


def get_llama_client() -> Any:
    if not LLAMA_API_KEY:
        raise ValueError("LLAMA_API_KEY nao definido no ambiente.")
    if LlamaAPIClient is None:
        detail = clean_text(LLAMA_API_IMPORT_ERROR) or "modulo llama_api_client nao encontrado."
        raise ValueError(f"SDK do Llama indisponivel no ambiente atual: {detail}")
    client_kwargs: dict[str, Any] = {"api_key": LLAMA_API_KEY}
    if LLAMA_API_BASE_URL:
        client_kwargs["base_url"] = LLAMA_API_BASE_URL
    return LlamaAPIClient(**client_kwargs)


def get_gemini_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY", "").strip() or os.getenv("GOOGLE_API_KEY", "").strip()
    if not api_key:
        raise ValueError("GEMINI_API_KEY nao definido no ambiente.")
    return genai.Client(api_key=api_key)


def infer_audio_mime_type(uploaded_file: Any) -> str:
    mime_type = str(getattr(uploaded_file, "mimetype", "") or "").strip().lower()
    if mime_type:
        return mime_type

    original_name = str(getattr(uploaded_file, "filename", "") or "").lower()
    _, extension = os.path.splitext(original_name)
    return {
        ".wav": "audio/wav",
        ".mp3": "audio/mp3",
        ".aac": "audio/aac",
        ".ogg": "audio/ogg",
        ".oga": "audio/ogg",
        ".flac": "audio/flac",
        ".aiff": "audio/aiff",
        ".webm": "audio/webm",
    }.get(extension, "audio/wav")


def rewind_uploaded_file(uploaded_file: Any) -> None:
    try:
        uploaded_file.stream.seek(0)
        return
    except Exception:
        pass

    try:
        uploaded_file.seek(0)
    except Exception:
        pass


def transkriptor_enabled() -> bool:
    return bool(TRANSKRIPTOR_API_KEY)


def speech_recognition_enabled() -> bool:
    return sr is not None


def whisper_local_enabled() -> bool:
    return whisper_local is not None


def ffmpeg_available() -> bool:
    return bool(shutil.which("ffmpeg"))


def resolve_whisper_device() -> str:
    if WHISPER_DEVICE not in {"", "auto"}:
        return WHISPER_DEVICE

    try:
        import torch

        return "cuda" if bool(torch.cuda.is_available()) else "cpu"
    except Exception:
        return "cpu"


def whisper_fp16_enabled(device: str) -> bool:
    if WHISPER_USE_FP16 in {"1", "true", "yes", "on"}:
        return True
    if WHISPER_USE_FP16 in {"0", "false", "no", "off"}:
        return False
    return str(device or "").strip().lower() == "cuda"


def get_whisper_model() -> Any:
    if whisper_local is None:
        raise ValueError("openai-whisper nao instalado no backend.")

    global WHISPER_MODEL_INSTANCE, WHISPER_MODEL_NAME
    with WHISPER_MODEL_LOCK:
        if WHISPER_MODEL_INSTANCE is not None and WHISPER_MODEL_NAME == WHISPER_MODEL:
            return WHISPER_MODEL_INSTANCE

        device = resolve_whisper_device()
        print(f"Carregando Whisper local '{WHISPER_MODEL}' no device '{device}'...")
        WHISPER_MODEL_INSTANCE = whisper_local.load_model(WHISPER_MODEL, device=device)
        WHISPER_MODEL_NAME = WHISPER_MODEL
        return WHISPER_MODEL_INSTANCE


def speech_recognition_supports_file(uploaded_file: Any) -> bool:
    mime_type = str(getattr(uploaded_file, "mimetype", "") or "").strip().lower()
    supported_mimes = {
        "audio/wav",
        "audio/x-wav",
        "audio/aiff",
        "audio/x-aiff",
        "audio/flac",
    }
    if mime_type in supported_mimes:
        return True

    original_name = str(getattr(uploaded_file, "filename", "") or "").strip().lower()
    _, extension = os.path.splitext(original_name)
    return extension in {".wav", ".aiff", ".aif", ".flac"}


def get_transkriptor_headers(*, include_json_content_type: bool = True) -> dict[str, str]:
    if not TRANSKRIPTOR_API_KEY:
        raise ValueError("TRANSKRIPTOR_API_KEY nao definido no ambiente.")

    headers = {
        "Authorization": f"Bearer {TRANSKRIPTOR_API_KEY}",
        "Accept": "application/json",
    }
    if include_json_content_type:
        headers["Content-Type"] = "application/json"
    return headers


def parse_json_or_text(response: requests.Response) -> Any:
    try:
        return response.json()
    except Exception:
        return response.text.strip()


def unwrap_body(payload: Any) -> Any:
    if isinstance(payload, dict) and "body" in payload:
        return payload["body"]
    return payload


def find_first_value(payload: Any, keys: tuple[str, ...]) -> Any:
    if isinstance(payload, dict):
        for key in keys:
            if key in payload and payload[key] not in (None, ""):
                return payload[key]
        for value in payload.values():
            found = find_first_value(value, keys)
            if found not in (None, ""):
                return found

    if isinstance(payload, list):
        for item in payload:
            found = find_first_value(item, keys)
            if found not in (None, ""):
                return found

    return None


def extract_transcription_text(payload: Any) -> str:
    unwrapped = unwrap_body(payload)
    direct_text = find_first_value(
        unwrapped,
        ("text", "transcript", "transcription", "content", "plain_text", "raw_text"),
    )
    if isinstance(direct_text, str):
        return direct_text.strip()
    if isinstance(unwrapped, str):
        return unwrapped.strip()
    return ""


def extract_transkriptor_order_id(payload: Any) -> str:
    order_id = find_first_value(payload, ("order_id", "orderId", "id"))
    return str(order_id or "").strip()


def extract_transkriptor_status(payload: Any) -> str:
    status = find_first_value(payload, ("status", "state", "processing_status"))
    return str(status or "").strip().lower()


def transcribe_with_transkriptor(
    uploaded_file: Any,
    transkriptor_language: str = TRANSKRIPTOR_LANGUAGE,
) -> str:
    headers = get_transkriptor_headers()
    original_name = str(getattr(uploaded_file, "filename", "") or "auramind-capture.wav").strip()
    audio_bytes = uploaded_file.read()
    rewind_uploaded_file(uploaded_file)
    if not audio_bytes:
        return ""

    upload_url_response = requests.post(
        TRANSKRIPTOR_GET_UPLOAD_URL_ENDPOINT,
        headers=headers,
        json={"file_name": original_name},
        timeout=30,
    )
    if not upload_url_response.ok:
        raise RuntimeError(
            "Erro Transkriptor ao solicitar upload_url: "
            f"{upload_url_response.status_code} {upload_url_response.text}"
        )

    upload_url_payload = parse_json_or_text(upload_url_response)
    upload_url_data = unwrap_body(upload_url_payload)
    upload_url = str(find_first_value(upload_url_data, ("upload_url", "uploadUrl")) or "").strip()
    public_url = str(find_first_value(upload_url_data, ("public_url", "publicUrl", "url")) or "").strip()
    if not upload_url or not public_url:
        raise RuntimeError("Transkriptor nao retornou upload_url/public_url para iniciar a transcricao.")

    upload_response = requests.put(upload_url, data=audio_bytes, timeout=60)
    if not upload_response.ok:
        raise RuntimeError(
            f"Erro Transkriptor ao enviar arquivo: {upload_response.status_code} {upload_response.text}"
        )

    initiate_payload: dict[str, Any] = {
        "url": public_url,
        "language": clean_text(transkriptor_language) or TRANSKRIPTOR_LANGUAGE,
        "service": TRANSKRIPTOR_SERVICE,
    }
    if TRANSKRIPTOR_TRIGGERING_WORD:
        initiate_payload["triggering_word"] = TRANSKRIPTOR_TRIGGERING_WORD

    initiate_response = requests.post(
        TRANSKRIPTOR_INITIATE_ENDPOINT,
        headers=headers,
        json=initiate_payload,
        timeout=30,
    )
    if initiate_response.status_code not in {200, 201, 202}:
        raise RuntimeError(
            "Erro Transkriptor ao iniciar transcricao: "
            f"{initiate_response.status_code} {initiate_response.text}"
        )

    initiate_data = parse_json_or_text(initiate_response)
    order_id = extract_transkriptor_order_id(initiate_data)
    if not order_id:
        raise RuntimeError("Transkriptor nao retornou order_id para acompanhar a transcricao.")

    deadline = time.time() + max(8.0, TRANSKRIPTOR_POLL_TIMEOUT_SECONDS)
    last_status = ""
    last_detail = ""

    while time.time() < deadline:
        content_url = TRANSKRIPTOR_FILE_CONTENT_ENDPOINT_TEMPLATE.format(order_id=order_id)
        detail_url = TRANSKRIPTOR_FILE_DETAIL_ENDPOINT_TEMPLATE.format(order_id=order_id)

        content_response = requests.get(
            content_url,
            headers=get_transkriptor_headers(include_json_content_type=False),
            timeout=20,
        )
        if content_response.status_code == 200:
            transcript_text = extract_transcription_text(parse_json_or_text(content_response))
            if transcript_text:
                return transcript_text
        elif content_response.status_code == 429:
            raise RuntimeError("Rate limit do Transkriptor atingido ao consultar o conteudo.")
        elif content_response.status_code not in {202, 404}:
            last_detail = f"conteudo {content_response.status_code}: {content_response.text}"

        detail_response = requests.get(
            detail_url,
            headers=get_transkriptor_headers(include_json_content_type=False),
            timeout=20,
        )
        if detail_response.status_code == 200:
            detail_payload = parse_json_or_text(detail_response)
            transcript_text = extract_transcription_text(detail_payload)
            if transcript_text:
                return transcript_text

            last_status = extract_transkriptor_status(detail_payload)
            if last_status in {"failed", "error", "cancelled"}:
                raise RuntimeError(f"Transkriptor marcou a transcricao como {last_status}.")
        elif detail_response.status_code == 429:
            raise RuntimeError("Rate limit do Transkriptor atingido ao consultar o status.")
        elif detail_response.status_code not in {202, 404}:
            last_detail = f"detalhe {detail_response.status_code}: {detail_response.text}"

        time.sleep(max(0.4, TRANSKRIPTOR_POLL_INTERVAL_SECONDS))

    status_text = f" Ultimo status: {last_status}." if last_status else ""
    detail_text = f" Ultimo detalhe: {last_detail}" if last_detail else ""
    raise RuntimeError(f"Timeout aguardando a transcricao do Transkriptor.{status_text}{detail_text}")


def transcribe_with_speechrecognition(uploaded_file: Any, speech_language: str = "pt-BR") -> str:
    if sr is None:
        raise ValueError("SpeechRecognition nao instalado no backend.")

    if not speech_recognition_supports_file(uploaded_file):
        raise ValueError("SpeechRecognition suporta apenas WAV, AIFF/AIFC ou FLAC.")

    original_name = str(getattr(uploaded_file, "filename", "") or "auramind-capture.wav").strip()
    _, extension = os.path.splitext(original_name)
    suffix = extension.lower() if extension else ".wav"
    if suffix not in {".wav", ".aiff", ".aif", ".flac"}:
        raise ValueError("SpeechRecognition suporta apenas WAV, AIFF/AIFC ou FLAC.")

    temp_path = ""
    try:
        file_descriptor, temp_path = tempfile.mkstemp(suffix=suffix)
        os.close(file_descriptor)
        uploaded_file.save(temp_path)

        recognizer = sr.Recognizer()
        with sr.AudioFile(temp_path) as source:
            audio_data = recognizer.record(source)

        recognize_google = getattr(recognizer, "recognize_google", None)
        if not callable(recognize_google):
            raise RuntimeError("A versao instalada do SpeechRecognition nao expoe recognize_google.")

        try:
            return str(recognize_google(audio_data, language=clean_text(speech_language) or "pt-BR") or "").strip()
        except sr.UnknownValueError:
            return ""
        except sr.RequestError as error:
            raise RuntimeError(f"Erro SpeechRecognition Google: {error}") from error
    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


def transcribe_with_whisper_local(uploaded_file: Any, whisper_language: str = WHISPER_LANGUAGE) -> str:
    if whisper_local is None:
        raise ValueError("openai-whisper nao instalado no backend.")
    if not ffmpeg_available():
        raise ValueError("FFMPEG nao encontrado no ambiente para transcricao local com Whisper.")

    original_name = str(getattr(uploaded_file, "filename", "") or "auramind-capture.wav").strip()
    _, extension = os.path.splitext(original_name)
    suffix = extension if extension else ".wav"

    temp_path = ""
    try:
        file_descriptor, temp_path = tempfile.mkstemp(suffix=suffix)
        os.close(file_descriptor)
        uploaded_file.save(temp_path)

        if not os.path.exists(temp_path) or os.path.getsize(temp_path) <= 0:
            return ""

        task = WHISPER_TASK if WHISPER_TASK in WHISPER_ALLOWED_TASKS else "transcribe"
        device = resolve_whisper_device()
        model = get_whisper_model()
        transcribe_kwargs: dict[str, Any] = {
            "task": task,
            "temperature": 0,
            "condition_on_previous_text": False,
            "fp16": whisper_fp16_enabled(device),
            "initial_prompt": WHISPER_INITIAL_PROMPT,
        }
        resolved_whisper_language = clean_text(whisper_language) or WHISPER_LANGUAGE
        if resolved_whisper_language and task == "transcribe":
            transcribe_kwargs["language"] = resolved_whisper_language

        result = model.transcribe(temp_path, **transcribe_kwargs)
        transcript = str((result or {}).get("text", "") or "").strip()
        return transcript
    except Exception as error:
        if "ffmpeg" in str(error).lower():
            raise ValueError("FFMPEG nao encontrado no ambiente para transcricao local com Whisper.") from error
        raise
    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


def transcribe_with_gemini(uploaded_file: Any) -> str:
    client = get_gemini_client()
    mime_type = infer_audio_mime_type(uploaded_file)
    audio_bytes = uploaded_file.read()
    rewind_uploaded_file(uploaded_file)
    if not audio_bytes:
        return ""

    transcription_config = types.GenerateContentConfig()
    transcription_config.temperature = 0.1
    transcription_config.response_mime_type = "text/plain"
    response = client.models.generate_content(
        model=GEMINI_AUDIO_MODEL,
        contents=[
            TRANSCRIPTION_PROMPT,
            types.Part.from_bytes(
                data=audio_bytes,
                mime_type=mime_type,
            ),
        ],
        config=transcription_config,
    )
    transcript_text = str(getattr(response, "text", "") or "").strip()
    if transcript_text.upper() == NO_SPEECH_SENTINEL:
        return ""
    return transcript_text


def transcribe_with_openai(uploaded_file: Any, openai_language: str = "pt") -> str:
    client = get_openai_client()
    original_name = str(getattr(uploaded_file, "filename", "") or "capture.webm").strip()
    _, extension = os.path.splitext(original_name)
    suffix = extension if extension else ".webm"

    temp_path = ""
    try:
        file_descriptor, temp_path = tempfile.mkstemp(suffix=suffix)
        os.close(file_descriptor)
        uploaded_file.save(temp_path)

        with open(temp_path, "rb") as audio_file:
            transcript = client.audio.transcriptions.create(
                model=OPENAI_STT_MODEL,
                file=audio_file,
                language=clean_text(openai_language) or "pt",
                prompt="AuraMind, Aura, Eco Mind, Lucas, foco, produtividade, luz semantica.",
                response_format="text",
            )

        if isinstance(transcript, str):
            return transcript.strip()
        text = str(getattr(transcript, "text", "") or "").strip()
        return text
    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


def transcribe_with_fallbacks(
    provider: str,
    uploaded_file: Any,
    locale_code: str = "pt-BR",
) -> tuple[str, str]:
    normalized_provider = str(provider or "").strip().lower()
    transcription_languages = resolve_transcription_language_map(locale_code)
    speech_language = transcription_languages["speech_recognition"]
    whisper_language = transcription_languages["whisper"]
    openai_language = transcription_languages["openai"]
    transkriptor_language = transcription_languages["transkriptor"]

    if normalized_provider == "whisper_local":
        if not whisper_local_enabled():
            raise ValueError("openai-whisper nao instalado no backend.")
        if not ffmpeg_available():
            raise ValueError("FFMPEG nao encontrado no ambiente para transcricao local com Whisper.")
        attempt_order = [
            (
                "whisper_local",
                lambda uploaded: transcribe_with_whisper_local(
                    uploaded,
                    whisper_language=whisper_language,
                ),
            ),
        ]
    elif normalized_provider == "openai":
        attempt_order = [
            ("openai", lambda uploaded: transcribe_with_openai(uploaded, openai_language=openai_language)),
            (
                "whisper_local",
                lambda uploaded: transcribe_with_whisper_local(
                    uploaded,
                    whisper_language=whisper_language,
                ),
            ),
            (
                "speechrecognition",
                lambda uploaded: transcribe_with_speechrecognition(
                    uploaded,
                    speech_language=speech_language,
                ),
            ),
            (
                "transkriptor",
                lambda uploaded: transcribe_with_transkriptor(
                    uploaded,
                    transkriptor_language=transkriptor_language,
                ),
            ),
            ("gemini", transcribe_with_gemini),
        ]
    elif normalized_provider == "gemini":
        attempt_order = [
            ("gemini", transcribe_with_gemini),
            (
                "whisper_local",
                lambda uploaded: transcribe_with_whisper_local(
                    uploaded,
                    whisper_language=whisper_language,
                ),
            ),
            (
                "speechrecognition",
                lambda uploaded: transcribe_with_speechrecognition(
                    uploaded,
                    speech_language=speech_language,
                ),
            ),
            (
                "transkriptor",
                lambda uploaded: transcribe_with_transkriptor(
                    uploaded,
                    transkriptor_language=transkriptor_language,
                ),
            ),
            ("openai", lambda uploaded: transcribe_with_openai(uploaded, openai_language=openai_language)),
        ]
    else:
        # No modo automatico, prioriza transcricao local/alternativa para reduzir impacto de cota do Gemini.
        attempt_order = [
            (
                "whisper_local",
                lambda uploaded: transcribe_with_whisper_local(
                    uploaded,
                    whisper_language=whisper_language,
                ),
            ),
            (
                "speechrecognition",
                lambda uploaded: transcribe_with_speechrecognition(
                    uploaded,
                    speech_language=speech_language,
                ),
            ),
            (
                "transkriptor",
                lambda uploaded: transcribe_with_transkriptor(
                    uploaded,
                    transkriptor_language=transkriptor_language,
                ),
            ),
            ("openai", lambda uploaded: transcribe_with_openai(uploaded, openai_language=openai_language)),
            ("gemini", transcribe_with_gemini),
        ]

    failures: list[str] = []
    for label, handler in attempt_order:
        if label == "whisper_local" and not whisper_local_enabled():
            continue
        if label == "whisper_local" and not ffmpeg_available():
            continue
        if label == "transkriptor" and not transkriptor_enabled():
            continue
        if label == "speechrecognition" and not speech_recognition_enabled():
            continue
        if label == "speechrecognition" and not speech_recognition_supports_file(uploaded_file):
            continue

        try:
            rewind_uploaded_file(uploaded_file)
            transcript_text = normalize_transcribed_text(handler(uploaded_file))
            if transcript_text:
                return label, transcript_text
            failures.append(f"{label}: sem texto")
        except Exception as error:
            failures.append(f"{label}: {error}")
            print(f"Falha ao transcrever com {label}: {error}")

    raise RuntimeError(" | ".join(failures) if failures else "Nenhum provider de transcricao disponivel.")


def wrap_pcm_as_wav(
    pcm_data: bytes,
    *,
    channels: int = 1,
    sample_rate: int = 24000,
    sample_width: int = 2,
) -> bytes:
    wav_buffer = io.BytesIO()
    with wave.open(wav_buffer, "wb") as wav_file:
        wav_file.setnchannels(channels)
        wav_file.setsampwidth(sample_width)
        wav_file.setframerate(sample_rate)
        wav_file.writeframes(pcm_data)
    return wav_buffer.getvalue()


def extract_gemini_audio_bytes(response: Any) -> bytes:
    candidates = getattr(response, "candidates", None) or []
    if not candidates:
        return b""

    content = getattr(candidates[0], "content", None)
    parts = getattr(content, "parts", None) or []
    if not parts:
        return b""

    for part in parts:
        inline_data = getattr(part, "inline_data", None) or getattr(part, "inlineData", None)
        data = getattr(inline_data, "data", None) if inline_data else None
        if isinstance(data, bytes):
            return data
        if isinstance(data, bytearray):
            return bytes(data)
        if isinstance(data, str):
            try:
                return base64.b64decode(data)
            except Exception:
                return data.encode("latin1", errors="ignore")
    return b""


def edge_tts_enabled() -> bool:
    return edge_tts is not None


def resolve_edge_tts_voice(locale_code: str) -> str:
    locale = normalize_locale_code(locale_code)
    if locale.startswith("en"):
        return os.getenv("EDGE_TTS_VOICE_EN", "en-US-AriaNeural").strip()
    if locale.startswith("es"):
        return os.getenv("EDGE_TTS_VOICE_ES", "es-ES-ElviraNeural").strip()
    return EDGE_TTS_VOICE


async def _synthesize_with_edge_tts_async(text: str, voice_name: str) -> bytes:
    if edge_tts is None:
        raise ValueError("edge-tts nao instalado no backend.")

    communicate = edge_tts.Communicate(
        text=text,
        voice=voice_name,
        rate=EDGE_TTS_RATE,
        pitch=EDGE_TTS_PITCH,
        volume=EDGE_TTS_VOLUME,
    )
    audio_chunks: list[bytes] = []
    async for chunk in communicate.stream():
        if chunk.get("type") == "audio":
            chunk_data = chunk.get("data")
            if isinstance(chunk_data, (bytes, bytearray)):
                audio_chunks.append(bytes(chunk_data))
    return b"".join(audio_chunks)


def synthesize_with_edge_tts(text: str, locale_code: str = "pt-BR") -> bytes:
    if edge_tts is None:
        raise ValueError("edge-tts nao instalado no backend.")

    audio_bytes = asyncio.run(
        _synthesize_with_edge_tts_async(
            text,
            voice_name=resolve_edge_tts_voice(locale_code),
        )
    )
    if not audio_bytes:
        raise RuntimeError("edge-tts nao retornou audio.")
    return audio_bytes


def synthesize_with_gemini(text: str, locale_code: str = "pt-BR") -> bytes:
    client = get_gemini_client()
    prompt = build_gemini_tts_prompt(text, locale_code=locale_code)
    prebuilt_voice = types.PrebuiltVoiceConfig()
    prebuilt_voice.voice_name = GEMINI_TTS_VOICE
    voice_config = types.VoiceConfig()
    voice_config.prebuilt_voice_config = prebuilt_voice
    speech_config = types.SpeechConfig()
    speech_config.voice_config = voice_config
    tts_config = types.GenerateContentConfig()
    tts_config.response_modalities = ["AUDIO"]
    tts_config.speech_config = speech_config
    response = client.models.generate_content(
        model=GEMINI_TTS_MODEL,
        contents=prompt,
        config=tts_config,
    )
    pcm_audio = extract_gemini_audio_bytes(response)
    if not pcm_audio:
        raise RuntimeError("Gemini TTS nao retornou audio.")
    return wrap_pcm_as_wav(pcm_audio)


def synthesize_with_openai(text: str, locale_code: str = "pt-BR") -> bytes:
    client = get_openai_client()
    response = client.audio.speech.create(
        model=OPENAI_TTS_MODEL,
        voice=OPENAI_TTS_VOICE,
        input=text,
        instructions=build_voice_prompt_for_locale(locale_code),
        response_format="mp3",
    )
    return response.read()


def synthesize_with_elevenlabs(text: str, locale_code: str = "pt-BR") -> bytes:
    elevenlabs_key = os.getenv("ELEVENLABS_API_KEY", "").strip()
    if not elevenlabs_key:
        raise ValueError("Falta ELEVENLABS_API_KEY no ambiente.")

    response = requests.post(
        f"https://api.elevenlabs.io/v1/text-to-speech/{ELEVENLABS_VOICE_ID}",
        headers={
            "Accept": "audio/mpeg",
            "Content-Type": "application/json",
            "xi-api-key": elevenlabs_key,
        },
        json={
            "text": text,
            "model_id": "eleven_multilingual_v2",
            "voice_settings": {
                "stability": 0.35,
                "similarity_boost": 0.82,
                "style": 0.3,
                "speaker_boost": True,
            },
        },
        timeout=45,
    )
    if not response.ok:
        raise RuntimeError(f"Erro ElevenLabs TTS: {response.status_code} {response.text}")
    return response.content


def generate_response(
    provider: str,
    message: str,
    history: list[dict[str, str]],
    payload: dict[str, Any],
    client_context: dict[str, Any] | None = None,
) -> tuple[str, str, dict[str, Any] | None]:
    response_locale = resolve_response_locale(client_context, payload.get("locale"))
    effective_system_prompt = build_effective_system_prompt(response_locale)
    runtime_context = build_runtime_context(
        message,
        client_context=client_context,
        locale_code=response_locale,
    )
    if is_music_stop_request_candidate(message):
        return (
            build_music_stop_response_text(response_locale),
            "music_stop",
            build_music_stop_payload(),
        )

    effective_message = build_augmented_message(message, runtime_context)
    music_result = resolve_music_playback(message, history, locale_code=response_locale)
    if music_result and music_result.get("handled"):
        return (
            str(music_result.get("response_text") or ""),
            str(music_result.get("provider_used") or "music"),
            music_result.get("music") if isinstance(music_result.get("music"), dict) else None,
        )

    if provider == "llama":
        return (
            ask_llama(effective_message, history, payload, system_prompt=effective_system_prompt),
            "llama",
            None,
        )

    if provider == "openai":
        return (
            ask_openai(effective_message, history, payload, system_prompt=effective_system_prompt),
            "openai",
            None,
        )

    try:
        return ask_gemini(effective_message, history, system_prompt=effective_system_prompt), "gemini", None
    except Exception as gemini_error:
        print(f"Falha no provider Gemini: {gemini_error}")

        if should_fallback_to_llama(gemini_error) and llama_enabled():
            try:
                print("Tentando fallback de chat com Llama.")
                return (
                    ask_llama(
                        effective_message,
                        history,
                        payload,
                        system_prompt=effective_system_prompt,
                    ),
                    "llama_fallback",
                    None,
                )
            except Exception as llama_error:
                print(f"Falha no fallback Llama: {llama_error}")

        if openai_enabled():
            try:
                print("Tentando fallback de chat com OpenAI.")
                return (
                    ask_openai(
                        effective_message,
                        history,
                        payload,
                        system_prompt=effective_system_prompt,
                    ),
                    "openai_fallback",
                    None,
                )
            except Exception as openai_error:
                print(f"Falha no fallback OpenAI: {openai_error}")

        if "nao definido no ambiente" not in str(gemini_error).lower():
            if is_quota_error(gemini_error):
                print("Usando fallback local da Aura por cota do Gemini.")
            else:
                print("Usando fallback local da Aura por indisponibilidade do provider.")
            fallback_text = build_local_aura_fallback_response(message, history, runtime_context)
            if response_locale.startswith("en"):
                fallback_text = (
                    "I am temporarily in resilience mode. "
                    "I can still help with focus, organization and product guidance while the main AI recovers."
                )
            elif response_locale.startswith("es"):
                fallback_text = (
                    "Estoy temporalmente en modo de resiliencia. "
                    "Aun puedo ayudarte con enfoque, organizacion y orientacion del producto mientras la IA principal se recupera."
                )
            return fallback_text, "local_fallback", None

        raise gemini_error


def translate_provider_error(error: Exception, provider: str, action: str) -> tuple[str, int]:
    raw_message = str(error)
    normalized = raw_message.lower()
    provider_label = {
        "gemini": "Gemini",
        "openai": "OpenAI",
        "llama": "Llama",
        "transkriptor": "Transkriptor",
        "whisper_local": "Whisper local",
    }.get(provider, "provider")

    if "openai-whisper nao instalado" in normalized:
        return (
            "O Whisper local nao esta instalado no backend. Instale com `pip install -U openai-whisper`.",
            500,
        )

    if "ffmpeg nao encontrado" in normalized and "whisper" in normalized:
        return (
            "FFMPEG nao foi encontrado no servidor. Instale o ffmpeg para ativar a transcricao local com Whisper.",
            500,
        )

    if (
        "resource_exhausted" in normalized
        or "quota" in normalized
        or "rate limit" in normalized
        or "429" in normalized
    ):
        return (
            f"A cota do {provider_label} para {action} foi atingida agora. Tente novamente em instantes.",
            429,
        )

    if (
        "speechrecognition" in normalized
        and ("connection failed" in normalized or "winerror 10013" in normalized)
    ):
        return (
            "O fallback SpeechRecognition nao conseguiu acessar o servico remoto agora. "
            "Para reduzir dependencia da cota do Gemini, configure OPENAI_API_KEY ou TRANSKRIPTOR_API_KEY no backend.",
            503,
        )

    if "nao definido no ambiente" in normalized:
        return raw_message, 500

    if "timeout aguardando a transcricao do transkriptor" in normalized:
        return (
            "O Transkriptor demorou mais do que o esperado para finalizar a transcricao. Tente novamente em instantes.",
            504,
        )

    if (
        "transkriptor" in normalized
        and (
            "upload_url" in normalized
            or "order_id" in normalized
            or "conteudo" in normalized
            or "detalhe" in normalized
        )
    ):
        return (
            "Nao consegui concluir a transcricao com o Transkriptor agora. Confira a chave e os endpoints no backend Python.",
            502,
        )

    if "nenhum provider de transcricao disponivel" in normalized:
        return (
            "Nenhum transcritor esta disponivel no backend agora. Ative Whisper local (com ffmpeg), Gemini, OpenAI ou Transkriptor no .env.",
            500,
        )

    return "", 500


@app.get("/")
def health() -> tuple[str, int]:
    return "AuraMind backend Python esta vivo. Use /api/chat, /api/transcribe e /api/tts.", 200


@app.get("/api/health")
def api_health() -> ResponseReturnValue:
    knowledge_entries = load_knowledge_entries()
    connectors = load_api_connectors()
    return jsonify(
        {
            "success": True,
            "default_provider": DEFAULT_PROVIDER,
            "routes": [
                "/api/chat",
                "/api/transcribe",
                "/api/tts",
                "/api/music/status",
                "/api/music/next",
                "/api/music/spotify/login",
                "/api/music/spotify/callback",
                "/api/brain/status",
                "/api/brain/knowledge",
                "/api/brain/connectors",
                "/api/brain/connectors/invoke",
            ],
            "features": {
                "gemini": bool(os.getenv("GEMINI_API_KEY", "").strip() or os.getenv("GOOGLE_API_KEY", "").strip()),
                "openai": bool(os.getenv("OPENAI_API_KEY", "").strip()),
                "llama": llama_enabled(),
                "edge_tts": edge_tts_enabled(),
                "speech_recognition": speech_recognition_enabled(),
                "whisper_local": whisper_local_enabled(),
                "ffmpeg": ffmpeg_available(),
                "transkriptor": transkriptor_enabled(),
                "home_assistant": home_assistant_enabled(),
                "spotify": spotify_configured(),
                "spotify_oauth": spotify_oauth_configured(),
                "spotify_authenticated": spotify_user_authenticated(),
                "youtube": youtube_configured(),
                "music_search": music_search_configured(),
            },
            "brain": {
                "knowledge_count": len(knowledge_entries),
                "connector_count": len(connectors),
                "enabled_connector_count": sum(1 for connector in connectors if connector.get("enabled")),
            },
        }
    )


@app.get("/api/brain/status")
def brain_status() -> ResponseReturnValue:
    entries = load_knowledge_entries()
    connector_summary = connector_training_summary()
    return jsonify(
        {
            "success": True,
            "knowledge_file": str(AURA_KNOWLEDGE_FILE),
            "connector_file": str(AURA_API_CONNECTORS_FILE),
            "knowledge_count": len(entries),
            "connector_count": connector_summary["connector_count"],
            "enabled_connector_count": connector_summary["enabled_count"],
        }
    )


@app.get("/api/brain/knowledge")
def list_knowledge_entries() -> ResponseReturnValue:
    return jsonify({"success": True, "entries": load_knowledge_entries()})


@app.post("/api/brain/knowledge")
def create_knowledge_entry() -> ResponseReturnValue:
    payload = request.get_json(silent=True) or {}
    title = clean_text(payload.get("title"))
    content = clean_text(payload.get("content"))
    tags = split_csv_values(payload.get("tags", "")) if isinstance(payload.get("tags"), str) else [
        clean_text(tag) for tag in (payload.get("tags") or []) if clean_text(tag)
    ]

    if not title or not content:
        return jsonify({"success": False, "error": "title e content sao obrigatorios."}), 400

    entries = load_knowledge_entries()
    entry = {
        "id": str(payload.get("id") or f"entry_{uuid.uuid4().hex[:12]}"),
        "title": title,
        "content": content,
        "tags": tags,
        "created_at": datetime.utcnow().isoformat() + "Z",
    }
    entries.append(entry)
    save_knowledge_entries(entries)
    return jsonify({"success": True, "entry": entry}), 201


@app.get("/api/brain/connectors")
def list_connectors() -> ResponseReturnValue:
    return jsonify({"success": True, "connectors": load_api_connectors()})


@app.post("/api/brain/connectors")
def create_connector() -> ResponseReturnValue:
    payload = request.get_json(silent=True) or {}
    connector_id = clean_text(payload.get("id"))
    name = clean_text(payload.get("name"))
    url = str(payload.get("url", "")).strip()

    if not connector_id or not name or not url:
        return jsonify({"success": False, "error": "id, name e url sao obrigatorios."}), 400

    connectors = load_api_connectors()
    if any(item.get("id") == connector_id for item in connectors):
        return jsonify({"success": False, "error": "Ja existe um conector com esse id."}), 409

    connector = {
        "id": connector_id,
        "name": name,
        "description": clean_text(payload.get("description")),
        "enabled": bool(payload.get("enabled", False)),
        "method": str(payload.get("method", "GET")).strip().upper(),
        "url": url,
        "headers": payload.get("headers", {}) if isinstance(payload.get("headers"), dict) else {},
        "params": payload.get("params", {}) if isinstance(payload.get("params"), dict) else {},
        "json_body": payload.get("json_body", {}) if isinstance(payload.get("json_body"), dict) else {},
        "extract_path": str(payload.get("extract_path", "")).strip(),
        "timeout_seconds": float(payload.get("timeout_seconds", 15)),
        "created_at": datetime.utcnow().isoformat() + "Z",
    }
    connectors.append(connector)
    save_api_connectors(connectors)
    return jsonify({"success": True, "connector": connector}), 201


@app.post("/api/brain/connectors/invoke")
def invoke_connector_route() -> ResponseReturnValue:
    payload = request.get_json(silent=True) or {}
    connector_id = clean_text(payload.get("connector_id"))
    query = clean_text(payload.get("query"))
    params_payload = payload.get("params", {})
    params_json = json.dumps(params_payload, ensure_ascii=False) if isinstance(params_payload, dict) else ""

    if not connector_id:
        return jsonify({"success": False, "error": "connector_id e obrigatorio."}), 400

    try:
        result = invoke_registered_api_connector(
            connector_id=connector_id,
            query=query,
            params_json=params_json,
        )
        return jsonify({"success": True, "result": result})
    except Exception as error:
        return jsonify({"success": False, "error": str(error)}), 500


@app.get("/api/music/status")
def music_status() -> ResponseReturnValue:
    login_url = ""
    if spotify_oauth_configured():
        login_url = request.host_url.rstrip("/") + "/api/music/spotify/login"

    return jsonify(
        {
            "success": True,
            "configured": {
                "spotify": spotify_configured(),
                "spotify_oauth": spotify_oauth_configured(),
                "youtube": youtube_configured(),
                "music_search": music_search_configured(),
            },
            "spotify": {
                "authenticated": spotify_user_authenticated(),
                "scope": str(SPOTIFY_USER_TOKEN_CACHE.get("scope") or "").strip(),
                "login_url": login_url,
                "redirect_uri": SPOTIFY_REDIRECT_URI,
            },
        }
    )


@app.post("/api/music/next")
def next_music_track() -> ResponseReturnValue:
    if not music_search_configured():
        return jsonify(
            {
                "success": False,
                "error": "A busca musical nao esta configurada no backend.",
            }
        ), 503

    payload = request.get_json(silent=True) or {}
    locale_code = resolve_response_locale(None, payload.get("locale"))
    current_video_id = clean_text(payload.get("video_id"))
    search_query = normalize_music_search_query(clean_text(payload.get("search_query")))
    title = clean_text(payload.get("title"))
    artist = clean_text(payload.get("artist"))
    exclude_video_ids = normalize_music_video_id_list(payload.get("exclude_video_ids"))

    if not search_query:
        search_query = normalize_music_search_query(" ".join(part for part in [title, artist] if part).strip())

    if not current_video_id and not search_query:
        return jsonify(
            {
                "success": False,
                "error": "video_id ou search_query e obrigatorio.",
            }
        ), 400

    next_video = resolve_next_music_track(
        current_video_id=current_video_id,
        search_query=search_query,
        locale_code=locale_code,
        exclude_video_ids=exclude_video_ids,
    )
    if not next_video:
        return jsonify(
            {
                "success": True,
                "music": None,
            }
        )

    return jsonify(
        {
            "success": True,
            "music": build_music_payload(
                search_query,
                next_video,
                fallback_artist=artist,
                radio_mode=True,
            ),
        }
    )


@app.get("/api/music/spotify/login")
def spotify_login() -> ResponseReturnValue:
    if not spotify_oauth_configured():
        return jsonify({"success": False, "error": "Spotify OAuth nao configurado no ambiente."}), 500

    state = uuid.uuid4().hex
    next_url = str(request.args.get("next") or SPOTIFY_POST_AUTH_REDIRECT or "").strip()
    scope = str(request.args.get("scope") or SPOTIFY_SCOPES or "").strip()
    show_dialog = str(request.args.get("show_dialog") or "true").strip().lower() in {"1", "true", "yes"}
    SPOTIFY_OAUTH_STATE_CACHE[state] = {
        "next_url": next_url,
        "created_at": time.time(),
    }

    authorize_url = (
        f"{SPOTIFY_ACCOUNTS_BASE_URL}/authorize?"
        + urlencode(
            {
                "client_id": SPOTIFY_CLIENT_ID,
                "response_type": "code",
                "redirect_uri": SPOTIFY_REDIRECT_URI,
                "scope": scope,
                "state": state,
                "show_dialog": "true" if show_dialog else "false",
            }
        )
    )

    if str(request.args.get("mode") or "").strip().lower() == "json":
        return jsonify({"success": True, "authorize_url": authorize_url})
    return redirect(authorize_url, code=302)


@app.get("/api/music/spotify/callback")
def spotify_callback() -> ResponseReturnValue:
    error = str(request.args.get("error") or "").strip()
    state = str(request.args.get("state") or "").strip()
    code = str(request.args.get("code") or "").strip()
    state_entry = SPOTIFY_OAUTH_STATE_CACHE.pop(state, None) if state else None

    if error:
        return Response(
            f"<html><body><h2>Spotify OAuth falhou</h2><p>{error}</p></body></html>",
            mimetype="text/html",
            status=400,
        )

    if not code:
        return Response(
            "<html><body><h2>Codigo do Spotify ausente.</h2></body></html>",
            mimetype="text/html",
            status=400,
        )

    if not spotify_oauth_configured():
        return Response(
            "<html><body><h2>Spotify OAuth nao configurado no ambiente.</h2></body></html>",
            mimetype="text/html",
            status=500,
        )

    if state and state_entry is None:
        return Response(
            "<html><body><h2>Estado do Spotify invalido ou expirado.</h2></body></html>",
            mimetype="text/html",
            status=400,
        )

    try:
        payload = request_spotify_token(
            {
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": SPOTIFY_REDIRECT_URI,
            }
        )
        access_token = str(payload.get("access_token") or "").strip()
        refresh_token = str(payload.get("refresh_token") or "").strip()
        expires_in = int(payload.get("expires_in") or 3600)
        token_type = str(payload.get("token_type") or "Bearer").strip() or "Bearer"
        scope = str(payload.get("scope") or SPOTIFY_SCOPES or "").strip()
        if not access_token:
            raise RuntimeError("Spotify nao retornou access token de usuario.")

        SPOTIFY_USER_TOKEN_CACHE["access_token"] = access_token
        SPOTIFY_USER_TOKEN_CACHE["refresh_token"] = refresh_token
        SPOTIFY_USER_TOKEN_CACHE["expires_at"] = time.time() + max(expires_in - 30, 30)
        SPOTIFY_USER_TOKEN_CACHE["scope"] = scope
        SPOTIFY_USER_TOKEN_CACHE["token_type"] = token_type

        next_url = str((state_entry or {}).get("next_url") or SPOTIFY_POST_AUTH_REDIRECT or "").strip()
        if next_url:
            separator = "&" if "?" in next_url else "?"
            return redirect(f"{next_url}{separator}spotify=connected", code=302)

        return Response(
            "<html><body><h2>Spotify conectado com sucesso.</h2><p>Voce ja pode fechar esta janela e voltar para a Aura.</p></body></html>",
            mimetype="text/html",
        )
    except Exception as callback_error:
        return Response(
            f"<html><body><h2>Falha ao concluir autenticacao com Spotify.</h2><p>{clean_text(callback_error)}</p></body></html>",
            mimetype="text/html",
            status=500,
        )


@app.post("/api/music/spotify/logout")
def spotify_logout() -> ResponseReturnValue:
    SPOTIFY_USER_TOKEN_CACHE["access_token"] = ""
    SPOTIFY_USER_TOKEN_CACHE["refresh_token"] = ""
    SPOTIFY_USER_TOKEN_CACHE["expires_at"] = 0.0
    SPOTIFY_USER_TOKEN_CACHE["scope"] = ""
    SPOTIFY_USER_TOKEN_CACHE["token_type"] = "Bearer"
    return jsonify({"success": True})


@app.post("/api/chat")
def chat():
    provider = DEFAULT_PROVIDER
    try:
        payload = request.get_json(silent=True) or {}
        message = clean_text(payload.get("message"))
        provider = str(payload.get("provider", DEFAULT_PROVIDER)).strip().lower()
        history = normalize_history(payload.get("history", []))
        client_context = normalize_client_context(payload.get("client_context"))

        recaptcha_error = verify_recaptcha_or_response("chat", payload.get("recaptcha_token") or payload.get("recaptchaToken"))
        if recaptcha_error is not None:
            return recaptcha_error

        if not message:
            return jsonify({"success": False, "error": "Mensagem e obrigatoria"}), 400

        if provider not in {"gemini", "openai", "llama"}:
            return (
                jsonify({"success": False, "error": "Provider invalido. Use gemini, llama ou openai."}),
                400,
            )

        response_text, provider_used, music_payload = generate_response(
            provider,
            message,
            history,
            payload,
            client_context=client_context,
        )
        print(f"Resposta gerada com o provider {provider_used}")
        return jsonify(
            {
                "success": True,
                "provider": provider,
                "provider_used": provider_used,
                "response": response_text,
                "music": music_payload,
            }
        )
    except ValueError as error:
        print(f"Erro de configuracao no /api/chat: {error}")
        return jsonify({"success": False, "error": str(error)}), 500
    except Exception as error:
        print(f"Erro no /api/chat: {error}")
        translated_error, status_code = translate_provider_error(error, provider, "responder")
        if translated_error:
            return jsonify({"success": False, "error": translated_error}), status_code
        return jsonify({"success": False, "error": "Erro ao processar a IA."}), 500


@app.get("/api/chat")
def chat_info() -> ResponseReturnValue:
    return jsonify(
        {
            "success": True,
            "endpoint": "/api/chat",
            "method": "POST",
            "content_type": "application/json",
            "required_fields": ["message"],
            "optional_fields": ["locale", "client_context"],
        }
    )


@app.post("/api/transcribe")
def transcribe():
    provider = DEFAULT_PROVIDER
    try:
        audio_file = request.files.get("audio")
        provider = str(request.form.get("provider", DEFAULT_PROVIDER)).strip().lower()
        locale_code = normalize_locale_code(request.form.get("locale", "pt-BR"))

        recaptcha_error = verify_recaptcha_or_response(
            "transcribe",
            request.form.get("recaptcha_token") or request.form.get("recaptchaToken"),
        )
        if recaptcha_error is not None:
            return recaptcha_error

        if audio_file is None or not getattr(audio_file, "filename", ""):
            return jsonify({"success": False, "error": "Arquivo de audio e obrigatorio."}), 400

        if provider not in {"gemini", "openai", "auto", "whisper_local"}:
            return (
                jsonify({"success": False, "error": "Provider invalido. Use auto, gemini, openai ou whisper_local."}),
                400,
            )

        provider_used, transcript_text = transcribe_with_fallbacks(
            provider,
            audio_file,
            locale_code=locale_code,
        )
        if not transcript_text:
            return jsonify({"success": False, "error": "Nao consegui transcrever o audio."}), 422

        return jsonify(
            {
                "success": True,
                "provider": provider,
                "provider_used": provider_used,
                "text": transcript_text,
            }
        )
    except ValueError as error:
        print(f"Erro de configuracao no /api/transcribe: {error}")
        translated_error, status_code = translate_provider_error(error, provider, "transcrever audio")
        if translated_error:
            return jsonify({"success": False, "error": translated_error}), status_code
        return jsonify({"success": False, "error": str(error)}), 500
    except Exception as error:
        print(f"Erro no /api/transcribe: {error}")
        translated_error, status_code = translate_provider_error(error, provider, "transcrever audio")
        if translated_error:
            return jsonify({"success": False, "error": translated_error}), status_code
        return jsonify({"success": False, "error": "Erro ao transcrever o audio."}), 500


@app.get("/api/transcribe")
def transcribe_info() -> ResponseReturnValue:
    return jsonify(
        {
            "success": True,
            "endpoint": "/api/transcribe",
            "method": "POST",
            "content_type": "multipart/form-data",
            "required_fields": ["audio"],
            "optional_fields": ["locale"],
            "providers_supported": ["auto", "gemini", "openai", "whisper_local"],
        }
    )


@app.post("/api/tts")
def tts():
    provider = DEFAULT_PROVIDER
    try:
        payload = request.get_json(silent=True) or {}
        text = clean_text(payload.get("text"))
        provider = str(payload.get("provider", DEFAULT_PROVIDER)).strip().lower()
        locale_code = normalize_locale_code(payload.get("locale", "pt-BR"))

        recaptcha_error = verify_recaptcha_or_response("tts", payload.get("recaptcha_token") or payload.get("recaptchaToken"))
        if recaptcha_error is not None:
            return recaptcha_error

        if not text:
            return jsonify({"success": False, "error": "Texto e obrigatorio"}), 400

        if provider not in {"gemini", "openai"}:
            return (
                jsonify({"success": False, "error": "Provider invalido. Use gemini ou openai."}),
                400,
            )

        content_type = "audio/mpeg"
        if provider == "gemini":
            try:
                audio_content = synthesize_with_gemini(text, locale_code=locale_code)
                content_type = "audio/wav"
                print("TTS gerado com Gemini Audio")
            except Exception as gemini_error:
                print(f"Falha no Gemini TTS, tentando Edge TTS: {gemini_error}")
                try:
                    audio_content = synthesize_with_edge_tts(text, locale_code=locale_code)
                    print("TTS gerado com Edge TTS")
                except Exception as edge_error:
                    print(f"Falha no Edge TTS, tentando OpenAI: {edge_error}")
                    try:
                        audio_content = synthesize_with_openai(text, locale_code=locale_code)
                        print("TTS gerado com OpenAI Audio")
                    except Exception as openai_error:
                        print(f"Falha no OpenAI TTS, tentando ElevenLabs: {openai_error}")
                        audio_content = synthesize_with_elevenlabs(text, locale_code=locale_code)
                        print("TTS gerado com ElevenLabs")
        else:
            try:
                audio_content = synthesize_with_openai(text, locale_code=locale_code)
                print("TTS gerado com OpenAI Audio")
            except Exception as openai_error:
                print(f"Falha no OpenAI TTS, tentando Edge TTS: {openai_error}")
                try:
                    audio_content = synthesize_with_edge_tts(text, locale_code=locale_code)
                    print("TTS gerado com Edge TTS")
                except Exception as edge_error:
                    print(f"Falha no Edge TTS, tentando Gemini: {edge_error}")
                    try:
                        audio_content = synthesize_with_gemini(text, locale_code=locale_code)
                        content_type = "audio/wav"
                        print("TTS gerado com Gemini Audio")
                    except Exception as gemini_error:
                        print(f"Falha no Gemini TTS, tentando ElevenLabs: {gemini_error}")
                        audio_content = synthesize_with_elevenlabs(text, locale_code=locale_code)
                        print("TTS gerado com ElevenLabs")

        response = Response(audio_content, mimetype=content_type)
        response.headers["X-AuraMind-Tts-Provider"] = provider
        return response
    except ValueError as error:
        print(f"Erro de configuracao no /api/tts: {error}")
        return jsonify({"success": False, "error": str(error)}), 500
    except Exception as error:
        print(f"Erro no /api/tts: {error}")
        translated_error, status_code = translate_provider_error(error, provider, "gerar voz")
        if translated_error:
            return jsonify({"success": False, "error": translated_error}), status_code
        return jsonify({"success": False, "error": "Erro ao gerar TTS."}), 500


@app.get("/api/tts")
def tts_info() -> ResponseReturnValue:
    return jsonify(
        {
            "success": True,
            "endpoint": "/api/tts",
            "method": "POST",
            "content_type": "application/json",
            "required_fields": ["text"],
            "optional_fields": ["locale"],
        }
    )


if __name__ == "__main__":
    print(f"Servidor backend Python rodando em http://localhost:{PORT}")
    if waitress_serve is not None:
        print("WSGI server ativo: waitress")
        waitress_serve(app, host="0.0.0.0", port=PORT)
    else:
        print("waitress nao encontrado. Instale waitress para remover o warning do servidor Flask.")
        app.run(host="0.0.0.0", port=PORT, debug=False)





