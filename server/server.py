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
from urllib.parse import quote, urlencode
from xml.etree import ElementTree
from zoneinfo import ZoneInfo

import requests
from dotenv import load_dotenv
from flask import Flask, Response, has_request_context, jsonify, redirect, request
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

try:
    Groq = getattr(import_module("groq"), "Groq")
    GROQ_IMPORT_ERROR = ""
except Exception as groq_import_error:
    Groq = None
    GROQ_IMPORT_ERROR = str(groq_import_error)

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")
load_dotenv()

app = Flask(__name__)
CORS(app)

PORT = int(os.getenv("PORT", "3002"))
DEFAULT_PROVIDER = os.getenv("AI_PROVIDER", "gemini").strip().lower()
AURA_PROVIDER_ORDER_RAW = os.getenv("AURA_PROVIDER_ORDER", "gemini,groq,openai,llama,local").strip()
AURA_NEWS_DEFAULT_QUERY = os.getenv("AURA_NEWS_DEFAULT_QUERY", "Brasil").strip() or "Brasil"
AURA_NEWS_CACHE_TTL_SECONDS = int(os.getenv("AURA_NEWS_CACHE_TTL_SECONDS", "300") or "300")
AURA_NEWS_STALE_TTL_SECONDS = int(os.getenv("AURA_NEWS_STALE_TTL_SECONDS", "3600") or "3600")
GDELT_MIN_INTERVAL_SECONDS = float(os.getenv("GDELT_MIN_INTERVAL_SECONDS", "5.2") or "5.2")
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

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile").strip()
GROQ_TEMPERATURE = float(os.getenv("GROQ_TEMPERATURE", "0.6") or "0.6")
GROQ_MAX_COMPLETION_TOKENS = int(os.getenv("GROQ_MAX_COMPLETION_TOKENS", "700") or "700")

EDGE_TTS_VOICE = os.getenv("EDGE_TTS_VOICE", "pt-BR-FranciscaNeural").strip()
EDGE_TTS_RATE = os.getenv("EDGE_TTS_RATE", "-4%").strip()
EDGE_TTS_PITCH = os.getenv("EDGE_TTS_PITCH", "+0Hz").strip()
EDGE_TTS_VOLUME = os.getenv("EDGE_TTS_VOLUME", "+0%").strip()

ELEVENLABS_VOICE_ID = os.getenv("ELEVENLABS_VOICE_ID", "21m00Tcm4TlvDq8ikWAM").strip()

HOME_ASSISTANT_URL = os.getenv("HOME_ASSISTANT_URL", "").strip().rstrip("/")
HOME_ASSISTANT_TOKEN = os.getenv("HOME_ASSISTANT_TOKEN", "").strip()
HOME_ASSISTANT_LIGHT_ENTITY = os.getenv("HOME_ASSISTANT_LIGHT_ENTITY", "").strip()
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
YOUTUBE_RELATED_SEARCH_ENABLED = os.getenv("YOUTUBE_RELATED_SEARCH_ENABLED", "false").strip().lower() in {
    "1",
    "true",
    "yes",
    "on",
}
YOUTUBE_RELATED_FAILURE_TTL_SECONDS = 60 * 30
YOUTUBE_VIDEO_ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]{11}$")
YOUTUBE_AUDIO_STREAM_CACHE_TTL_SECONDS = int(os.getenv("YOUTUBE_AUDIO_STREAM_CACHE_TTL_SECONDS", "900") or "900")
YOUTUBE_AUDIO_FAILURE_CACHE_TTL_SECONDS = int(
    os.getenv("YOUTUBE_AUDIO_FAILURE_CACHE_TTL_SECONDS", "120") or "120"
)
AURA_PUBLIC_BASE_URL = os.getenv("AURA_PUBLIC_BASE_URL", "").strip().rstrip("/")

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
YOUTUBE_RELATED_FAILURE_CACHE: dict[str, float] = {}
YOUTUBE_AUDIO_STREAM_CACHE: dict[str, dict[str, Any]] = {}
YOUTUBE_AUDIO_FAILURE_CACHE: dict[str, dict[str, Any]] = {}
NEWS_LOOKUP_CACHE: dict[str, dict[str, Any]] = {}
NEWS_LOOKUP_LOCK = threading.Lock()
MUSIC_AUDIO_LOCK = threading.Lock()
GDELT_THROTTLE_STATE = {"last_call_at": 0.0}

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
- A base local e os conectores sao apoio, nao limite. Se nao houver dado local relevante, responda normalmente usando conhecimento geral.
- Nao diga que houve erro, problema tecnico, falha de busca ou falta de informacoes na base local quando a pergunta puder ser respondida por conhecimento geral.
- So mencione indisponibilidade de ferramenta externa quando o usuario pedir explicitamente uma consulta externa ou dado em tempo real e essa consulta falhar.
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
AURA_MEMORY_FILE = resolve_env_path(
    os.getenv("AURA_MEMORY_FILE", "data/aura_memory.json"),
    "data/aura_memory.json",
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


def is_configured_secret(value: Any) -> bool:
    normalized = str(value or "").strip()
    if not normalized:
        return False
    lowered = normalized.lower()
    return not (
        lowered.startswith("your_")
        or lowered.startswith("seu_")
        or lowered.startswith("sua_")
        or lowered in {"changeme", "change_me", "example", "placeholder"}
    )


def spotify_configured() -> bool:
    return is_configured_secret(SPOTIFY_CLIENT_ID) and is_configured_secret(SPOTIFY_CLIENT_SECRET)


def spotify_oauth_configured() -> bool:
    return spotify_configured() and bool(SPOTIFY_REDIRECT_URI)


def spotify_user_authenticated() -> bool:
    expires_at = float(SPOTIFY_USER_TOKEN_CACHE.get("expires_at") or 0)
    return bool(SPOTIFY_USER_TOKEN_CACHE.get("access_token")) and expires_at > time.time() + 15


def youtube_configured() -> bool:
    return is_configured_secret(YOUTUBE_API_KEY)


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
    if not is_valid_youtube_video_id(video_id):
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
        "audio_url": build_music_audio_url(video_id),
        "audioUrl": build_music_audio_url(video_id),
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
        candidate = clean_raw(raw_item)
        if not candidate:
            continue
        if candidate in seen:
            continue
        seen.add(candidate)
        normalized_ids.append(candidate)
    return normalized_ids


def clean_raw(value: Any) -> str:
    # Para IDs e URLs: nao remove "_" nem "*" como clean_text (que limpa Markdown).
    # Links assinados do YouTube e IDs de video contem "_" e quebram se forem alterados.
    return str(value or "").strip()


def is_valid_youtube_video_id(video_id: str) -> bool:
    return bool(YOUTUBE_VIDEO_ID_PATTERN.match(clean_raw(video_id)))


def build_absolute_backend_url(path: str) -> str:
    normalized_path = "/" + str(path or "").lstrip("/")
    if AURA_PUBLIC_BASE_URL:
        return f"{AURA_PUBLIC_BASE_URL}{normalized_path}"
    if has_request_context():
        forwarded_host = clean_text(request.headers.get("X-Forwarded-Host")).split(",", 1)[0].strip()
        forwarded_proto = clean_text(request.headers.get("X-Forwarded-Proto")).split(",", 1)[0].strip().lower()
        host = forwarded_host or clean_text(request.host)
        scheme = forwarded_proto or clean_text(request.scheme).lower() or "http"
        if "ngrok-free." in host.lower():
            scheme = "https"
        return f"{scheme}://{host.rstrip('/')}{normalized_path}"
    return normalized_path


def build_music_audio_url(video_id: str) -> str:
    normalized_id = clean_raw(video_id)
    if not is_valid_youtube_video_id(normalized_id):
        return ""
    return build_absolute_backend_url(f"/api/music/audio/{normalized_id}")


def get_cached_youtube_audio_stream(video_id: str) -> str:
    with MUSIC_AUDIO_LOCK:
        cached = YOUTUBE_AUDIO_STREAM_CACHE.get(video_id)
        if not cached:
            return ""
        expires_at = float(cached.get("expires_at") or 0)
        if expires_at <= time.time():
            YOUTUBE_AUDIO_STREAM_CACHE.pop(video_id, None)
            return ""
        return clean_raw(cached.get("url"))


def cache_youtube_audio_stream(video_id: str, stream_url: str) -> None:
    if not video_id or not stream_url:
        return
    with MUSIC_AUDIO_LOCK:
        YOUTUBE_AUDIO_FAILURE_CACHE.pop(video_id, None)
        YOUTUBE_AUDIO_STREAM_CACHE[video_id] = {
            "url": stream_url,
            "expires_at": time.time() + YOUTUBE_AUDIO_STREAM_CACHE_TTL_SECONDS,
        }


def get_cached_youtube_audio_failure(video_id: str) -> str:
    with MUSIC_AUDIO_LOCK:
        cached = YOUTUBE_AUDIO_FAILURE_CACHE.get(video_id)
        if not cached:
            return ""
        if float(cached.get("expires_at") or 0) <= time.time():
            YOUTUBE_AUDIO_FAILURE_CACHE.pop(video_id, None)
            return ""
        return clean_text(cached.get("error"))


def cache_youtube_audio_failure(video_id: str, error: Any) -> None:
    message = clean_text(error) or "Nao foi possivel resolver o audio agora."
    with MUSIC_AUDIO_LOCK:
        YOUTUBE_AUDIO_FAILURE_CACHE[video_id] = {
            "error": message,
            "expires_at": time.time() + YOUTUBE_AUDIO_FAILURE_CACHE_TTL_SECONDS,
        }


def resolve_youtube_audio_stream_url(video_id: str, *, force_refresh: bool = False) -> str:
    normalized_id = clean_raw(video_id)
    if not is_valid_youtube_video_id(normalized_id):
        raise ValueError("video_id invalido.")

    if force_refresh:
        with MUSIC_AUDIO_LOCK:
            YOUTUBE_AUDIO_STREAM_CACHE.pop(normalized_id, None)
            YOUTUBE_AUDIO_FAILURE_CACHE.pop(normalized_id, None)

    cached_url = get_cached_youtube_audio_stream(normalized_id)
    if cached_url:
        return cached_url
    cached_error = get_cached_youtube_audio_failure(normalized_id)
    if cached_error:
        raise RuntimeError(cached_error)

    try:
        yt_dlp = import_module("yt_dlp")
    except ImportError as error:
        raise RuntimeError("yt-dlp nao esta instalado no backend. Instale as dependencias do server/requirements.txt.") from error

    try:
        source_url = f"https://www.youtube.com/watch?v={normalized_id}"
        ydl_options = {
            "quiet": True,
            "no_warnings": True,
            "skip_download": True,
            "format": "bestaudio/best",
            "noplaylist": True,
        }
        with yt_dlp.YoutubeDL(ydl_options) as ydl:
            info = ydl.extract_info(source_url, download=False)

        direct_url = clean_raw(info.get("url") if isinstance(info, dict) else "")
        formats = info.get("formats") if isinstance(info, dict) else None
        if isinstance(formats, list):
            audio_formats = [
                item
                for item in formats
                if isinstance(item, dict)
                and clean_raw(item.get("url"))
                and clean_text(item.get("vcodec")) in {"", "none"}
                and clean_text(item.get("acodec")) not in {"", "none"}
            ]
            if audio_formats:
                # Prefere m4a/AAC: toca no Chrome, Android (ExoPlayer) e Safari/iOS.
                best = max(
                    audio_formats,
                    key=lambda item: (
                        clean_text(item.get("ext")).lower() == "m4a",
                        float(item.get("abr") or item.get("tbr") or 0),
                    ),
                )
                direct_url = clean_raw(best.get("url")) or direct_url

        if not direct_url or not direct_url.lower().startswith("https://"):
            raise RuntimeError("Nao foi possivel resolver um stream de audio para esse video.")

        cache_youtube_audio_stream(normalized_id, direct_url)
        return direct_url
    except Exception as error:
        cache_youtube_audio_failure(normalized_id, error)
        raise


def related_youtube_search_blocked(video_id: str) -> bool:
    # Evita repetir chamadas que o YouTube ja recusou para o mesmo video.
    normalized_id = clean_raw(video_id)
    failed_at = YOUTUBE_RELATED_FAILURE_CACHE.get(normalized_id)
    if not failed_at:
        return False
    if time.time() - failed_at > YOUTUBE_RELATED_FAILURE_TTL_SECONDS:
        YOUTUBE_RELATED_FAILURE_CACHE.pop(normalized_id, None)
        return False
    return True


def remember_related_youtube_failure(video_id: str) -> None:
    normalized_id = clean_raw(video_id)
    if normalized_id:
        YOUTUBE_RELATED_FAILURE_CACHE[normalized_id] = time.time()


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
    seed_video_id = clean_raw(current_video_id)
    if not seed_video_id:
        return None
    if not YOUTUBE_RELATED_SEARCH_ENABLED:
        return None
    if not is_valid_youtube_video_id(seed_video_id):
        remember_related_youtube_failure(seed_video_id)
        return None
    if related_youtube_search_blocked(seed_video_id):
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
        remember_related_youtube_failure(seed_video_id)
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
        "to que ",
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
        r"^(?:toca|toque|to\s+que|tocar|coloca|coloque|bota|botar|ponha|play)\s+(.+)$",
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


def localized_text(locale_code: str, *, pt: str, en: str, es: str) -> str:
    locale = normalize_locale_code(locale_code)
    if locale.startswith("en"):
        return en
    if locale.startswith("es"):
        return es
    return pt


def build_music_stop_response_text(locale_code: str) -> str:
    return localized_text(
        locale_code,
        pt="Musica parada. Se quiser, eu retomo com faixas parecidas quando voce pedir.",
        en="Music stopped. If you want, I can resume with similar tracks any time.",
        es="Musica detenida. Si quieres, vuelvo con pistas similares cuando me lo pidas.",
    )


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
    audio_url = clean_raw(youtube_video.get("audio_url")) or clean_raw(youtube_video.get("audioUrl")) or build_music_audio_url(clean_raw(youtube_video.get("video_id")))
    return {
        "action": "play",
        "source": "youtube",
        "autoplay": True,
        "radio_mode": bool(radio_mode),
        "video_id": clean_raw(youtube_video.get("video_id")),
        "audio_url": audio_url,
        "audioUrl": audio_url,
        "youtube_url": clean_raw(youtube_video.get("youtube_url")),
        "spotify_url": clean_raw(track_payload.get("spotify_url")),
        "title": resolved_title,
        "artist": resolved_artist,
        "thumbnail_url": clean_raw(track_payload.get("thumbnail_url")) or clean_raw(youtube_video.get("thumbnail_url")),
        "search_query": clean_text(search_query),
    }


def build_music_stop_payload() -> dict[str, Any]:
    return {
        "action": "stop",
        "source": "youtube",
        "autoplay": False,
        "radio_mode": False,
    }


def build_music_control_payload(action: str) -> dict[str, Any]:
    return {
        "action": action,
        "source": "youtube",
        "autoplay": True,
        "radio_mode": True,
    }


def get_client_music_context(client_context: dict[str, Any] | None) -> dict[str, Any]:
    if not isinstance(client_context, dict):
        return {}
    music_context = client_context.get("music")
    return music_context if isinstance(music_context, dict) else {}


def client_has_active_music(client_context: dict[str, Any] | None) -> bool:
    music_context = get_client_music_context(client_context)
    return bool(
        music_context.get("active")
        or music_context.get("is_playing")
        or clean_raw(music_context.get("video_id"))
    )


def client_has_previous_music(client_context: dict[str, Any] | None) -> bool:
    return bool(get_client_music_context(client_context).get("has_previous"))


def is_music_next_request_candidate(message: str, client_context: dict[str, Any] | None = None) -> bool:
    normalized = normalize_intent_text(message)
    if not normalized:
        return False

    normalized_command = normalized.strip(" [](){}.!?,;:")
    if normalized_command in {"proxima", "proximo", "pula", "pule", "skip", "next"}:
        return client_has_active_music(client_context)

    exact_next_terms = (
        "proxima musica",
        "proxima faixa",
        "musica seguinte",
        "faixa seguinte",
        "pular musica",
        "pula musica",
        "pule musica",
        "pular a musica",
        "pula a musica",
        "pule a musica",
        "pular para proxima",
        "pula para proxima",
        "pule para proxima",
        "passa para a proxima",
        "passar para a proxima",
        "troca para a proxima",
        "trocar para a proxima",
        "skip",
        "next",
    )
    if normalized_command in exact_next_terms:
        return True

    return bool(
        re.search(
            r"^(?:pula|pule|pular|passa|passar|troca|trocar|va|vai|ir|skip|next)\s+(?:para\s+)?(?:a\s+)?(?:proxima|seguinte)(?:\s+(?:musica|faixa))?$",
            normalized,
            flags=re.IGNORECASE,
        )
    )


def is_music_previous_request_candidate(message: str, client_context: dict[str, Any] | None = None) -> bool:
    normalized = normalize_intent_text(message)
    if not normalized:
        return False
    normalized_command = normalized.strip(" [](){}.!?,;:")

    previous_terms = (
        "musica anterior",
        "faixa anterior",
        "voltar musica",
        "volta musica",
        "volte musica",
        "volta para musica anterior",
        "voltar para musica anterior",
        "volta para faixa anterior",
        "voltar para faixa anterior",
        "previous",
        "back song",
        "go back song",
    )
    if text_has_any(normalized, previous_terms):
        return True

    if normalized_command in {"voltar", "volta", "volte", "anterior", "previous", "back"} and client_has_active_music(client_context):
        return True

    return bool(
        re.search(
            r"\b(?:volta|volte|voltar|previous|back)\b.*\b(?:musica|faixa|som|anterior)\b",
            normalized,
            flags=re.IGNORECASE,
        )
    )


def build_music_next_response_text(locale_code: str, client_context: dict[str, Any] | None) -> str:
    if not client_has_active_music(client_context):
        return localized_text(
            locale_code,
            pt="Nao tem uma musica tocando agora. Me peca para tocar uma faixa primeiro.",
            en="There is no music playing right now. Ask me to play a track first.",
            es="No hay musica reproduciendose ahora. Pideme que toque una pista primero.",
        )

    return localized_text(
        locale_code,
        pt="Pulando para a proxima faixa.",
        en="Skipping to the next track.",
        es="Saltando a la siguiente pista.",
    )


def build_music_previous_response_text(locale_code: str, client_context: dict[str, Any] | None) -> str:
    if not client_has_active_music(client_context):
        return localized_text(
            locale_code,
            pt="Nao tem uma musica tocando agora. Me peca para tocar uma faixa primeiro.",
            en="There is no music playing right now. Ask me to play a track first.",
            es="No hay musica reproduciendose ahora. Pideme que toque una pista primero.",
        )

    if not client_has_previous_music(client_context):
        return localized_text(
            locale_code,
            pt="Ainda nao tenho uma faixa anterior nesta sessao.",
            en="I do not have a previous track in this session yet.",
            es="Todavia no tengo una pista anterior en esta sesion.",
        )

    return localized_text(
        locale_code,
        pt="Voltando para a faixa anterior.",
        en="Going back to the previous track.",
        es="Volviendo a la pista anterior.",
    )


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
    normalized_video_id = clean_raw(current_video_id)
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
    return is_configured_secret(os.getenv("OPENAI_API_KEY", ""))


def llama_enabled() -> bool:
    return is_configured_secret(LLAMA_API_KEY) and bool(LLAMA_MODEL and LlamaAPIClient is not None)


def groq_enabled() -> bool:
    return is_configured_secret(GROQ_API_KEY) and bool(GROQ_MODEL and Groq is not None)


def gemini_enabled() -> bool:
    return is_configured_secret(os.getenv("GEMINI_API_KEY", "")) or is_configured_secret(os.getenv("GOOGLE_API_KEY", ""))


def normalize_chat_provider_name(provider: Any) -> str:
    normalized = str(provider or "").strip().lower()
    return normalized if normalized in {"gemini", "openai", "llama", "groq", "local"} else ""


def chat_provider_enabled(provider: str) -> bool:
    if provider == "gemini":
        return gemini_enabled()
    if provider == "openai":
        return openai_enabled()
    if provider == "llama":
        return llama_enabled()
    if provider == "groq":
        return groq_enabled()
    return provider == "local"


def resolve_chat_provider_order(requested_provider: str) -> list[str]:
    # A ordem configurada tira a Aura da dependencia de um unico LLM.
    candidates = [normalize_chat_provider_name(requested_provider)]
    candidates.extend(
        normalize_chat_provider_name(item)
        for item in AURA_PROVIDER_ORDER_RAW.split(",")
    )
    candidates.extend(["gemini", "groq", "openai", "llama", "local"])

    ordered: list[str] = []
    seen: set[str] = set()
    for provider in candidates:
        if not provider or provider in seen:
            continue
        seen.add(provider)
        if chat_provider_enabled(provider):
            ordered.append(provider)

    return ordered or ["local"]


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
                "intent": "reference",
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
                "intent": "reference",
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
                "intent": "reference",
                "method": "GET",
                "url": "https://es.wikipedia.org/api/rest_v1/page/summary/{query}",
                "headers": {
                    "Accept": "application/json",
                },
                "query_template": "{query}",
                "extract_path": "extract",
                "timeout_seconds": 15,
            },
            {
                "id": "wikipedia_search_pt",
                "name": "Wikipedia Search PT",
                "description": "Busca paginas da Wikipedia em portugues antes do resumo.",
                "enabled": True,
                "intent": "reference",
                "method": "GET",
                "url": "https://pt.wikipedia.org/w/rest.php/v1/search/page",
                "headers": {
                    "Accept": "application/json",
                    "User-Agent": "AuraMind/1.0",
                },
                "params": {
                    "q": "{query}",
                    "limit": "5",
                },
                "query_template": "{query}",
                "extract_path": "pages",
                "timeout_seconds": 15,
            },
            {
                "id": "wikidata_entity_search",
                "name": "Wikidata Entity Search",
                "description": "Busca entidades estruturadas no Wikidata.",
                "enabled": True,
                "intent": "structured_fact",
                "method": "GET",
                "url": "https://www.wikidata.org/w/api.php",
                "headers": {
                    "Accept": "application/json",
                    "User-Agent": "AuraMind/1.0",
                },
                "params": {
                    "action": "wbsearchentities",
                    "search": "{query}",
                    "language": "pt",
                    "format": "json",
                    "limit": "5",
                },
                "query_template": "{query}",
                "extract_path": "search",
                "timeout_seconds": 15,
            },
            {
                "id": "brasilapi_cep_v2",
                "name": "BrasilAPI CEP",
                "description": "Consulta endereco brasileiro por CEP.",
                "enabled": True,
                "intent": "location",
                "method": "GET",
                "url": "https://brasilapi.com.br/api/cep/v2/{query}",
                "headers": {
                    "Accept": "application/json",
                },
                "query_template": "{query}",
                "extract_path": "",
                "timeout_seconds": 15,
            },
            {
                "id": "brasilapi_ddd",
                "name": "BrasilAPI DDD",
                "description": "Consulta cidades brasileiras por DDD.",
                "enabled": True,
                "intent": "location",
                "method": "GET",
                "url": "https://brasilapi.com.br/api/ddd/v1/{query}",
                "headers": {
                    "Accept": "application/json",
                },
                "query_template": "{query}",
                "extract_path": "",
                "timeout_seconds": 15,
            },
            {
                "id": "brasilapi_holidays",
                "name": "BrasilAPI Feriados",
                "description": "Consulta feriados nacionais do Brasil por ano.",
                "enabled": True,
                "intent": "holiday",
                "method": "GET",
                "url": "https://brasilapi.com.br/api/feriados/v1/{query}",
                "headers": {
                    "Accept": "application/json",
                },
                "query_template": "{query}",
                "extract_path": "",
                "timeout_seconds": 15,
            },
            {
                "id": "nager_holidays",
                "name": "Nager.Date Holidays",
                "description": "Consulta feriados globais por ano e pais.",
                "enabled": True,
                "intent": "holiday",
                "method": "GET",
                "url": "https://date.nager.at/api/v3/PublicHolidays/{year}/{country}",
                "headers": {
                    "Accept": "application/json",
                },
                "query_template": "{query}",
                "extract_path": "",
                "timeout_seconds": 15,
            },
            {
                "id": "open_meteo_air_quality",
                "name": "Open-Meteo Air Quality",
                "description": "Consulta qualidade do ar por latitude e longitude.",
                "enabled": True,
                "intent": "air_quality",
                "method": "GET",
                "url": "https://air-quality-api.open-meteo.com/v1/air-quality",
                "headers": {
                    "Accept": "application/json",
                },
                "params": {
                    "latitude": "{latitude}",
                    "longitude": "{longitude}",
                    "current": "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,ozone,us_aqi",
                    "timezone": "auto",
                },
                "query_template": "{query}",
                "extract_path": "current",
                "timeout_seconds": 15,
            },
            {
                "id": "frankfurter_currency",
                "name": "Frankfurter Currency",
                "description": "Consulta cambio basico sem chave.",
                "enabled": True,
                "intent": "currency",
                "method": "GET",
                "url": "https://api.frankfurter.app/latest",
                "headers": {
                    "Accept": "application/json",
                },
                "params": {
                    "from": "{from}",
                    "to": "{to}",
                },
                "query_template": "{query}",
                "extract_path": "",
                "timeout_seconds": 15,
            },
            {
                "id": "tvmaze_show_search",
                "name": "TVMaze Show Search",
                "description": "Busca series, episodios e informacoes de programas de TV sem chave.",
                "enabled": True,
                "intent": "entertainment",
                "method": "GET",
                "url": "https://api.tvmaze.com/search/shows",
                "headers": {
                    "Accept": "application/json",
                },
                "params": {
                    "q": "{query}",
                },
                "query_template": "{query}",
                "extract_path": "",
                "timeout_seconds": 15,
            },
            {
                "id": "jikan_anime_search",
                "name": "Jikan Anime Search",
                "description": "Busca animes e mangas na base publica do MyAnimeList via Jikan.",
                "enabled": True,
                "intent": "entertainment",
                "method": "GET",
                "url": "https://api.jikan.moe/v4/anime",
                "headers": {
                    "Accept": "application/json",
                },
                "params": {
                    "q": "{query}",
                    "limit": "1",
                },
                "query_template": "{query}",
                "extract_path": "data",
                "timeout_seconds": 15,
            },
            {
                "id": "jikan_character_search",
                "name": "Jikan Character Search",
                "description": "Busca personagens de anime e manga na base publica do MyAnimeList via Jikan.",
                "enabled": True,
                "intent": "entertainment",
                "method": "GET",
                "url": "https://api.jikan.moe/v4/characters",
                "headers": {
                    "Accept": "application/json",
                },
                "params": {
                    "q": "{query}",
                    "limit": "1",
                },
                "query_template": "{query}",
                "extract_path": "data",
                "timeout_seconds": 15,
            },
            {
                "id": "steam_store_search",
                "name": "Steam Store Search",
                "description": "Busca jogos, precos e lancamentos publicos da Steam sem chave.",
                "enabled": True,
                "intent": "games",
                "method": "GET",
                "url": "https://store.steampowered.com/api/storesearch/",
                "headers": {
                    "Accept": "application/json",
                },
                "params": {
                    "term": "{query}",
                    "cc": "BR",
                    "l": "portuguese",
                },
                "query_template": "{query}",
                "extract_path": "items",
                "timeout_seconds": 15,
            },
            {
                "id": "dailymed_drug_names",
                "name": "DailyMed Drug Names",
                "description": "Busca nomes de medicamentos e bulas publicas do DailyMed para apoio seguro.",
                "enabled": True,
                "intent": "medicine",
                "method": "GET",
                "url": "https://dailymed.nlm.nih.gov/dailymed/services/v2/drugnames.json",
                "headers": {
                    "Accept": "application/json",
                },
                "params": {
                    "drug_name": "{query}",
                },
                "query_template": "{query}",
                "extract_path": "data",
                "timeout_seconds": 15,
            },
            {
                "id": "google_news_rss_search",
                "name": "Google News RSS Search",
                "description": "Fallback publico de noticias em RSS quando GDELT estiver limitado.",
                "enabled": True,
                "intent": "news",
                "method": "GET",
                "url": "https://news.google.com/rss/search",
                "headers": {
                    "Accept": "application/rss+xml",
                    "User-Agent": "AuraMind/1.0",
                },
                "params": {
                    "q": "{query}",
                    "hl": "pt-BR",
                    "gl": "BR",
                    "ceid": "BR:pt-419",
                },
                "query_template": "{query}",
                "extract_path": "",
                "timeout_seconds": 15,
            },
            {
                "id": "gdelt_news_search",
                "name": "GDELT News Search",
                "description": "Busca noticias recentes sem chave de API usando GDELT.",
                "enabled": True,
                "intent": "news",
                "method": "GET",
                "url": "https://api.gdeltproject.org/api/v2/doc/doc",
                "headers": {
                    "Accept": "application/json",
                },
                "params": {
                    "query": "{query}",
                    "mode": "ArtList",
                    "format": "json",
                    "maxrecords": "5",
                    "sort": "HybridRel",
                },
                "query_template": "{query}",
                "extract_path": "articles",
                "timeout_seconds": 15,
            },
        ]
    }


def default_memory_payload() -> dict[str, Any]:
    # Memoria local salva apenas preferencias/fatos explicitamente pedidos.
    return {"entries": []}


def ensure_brain_files() -> None:
    if not AURA_KNOWLEDGE_FILE.exists():
        save_json_file(AURA_KNOWLEDGE_FILE, default_knowledge_payload())
    if not AURA_API_CONNECTORS_FILE.exists():
        save_json_file(AURA_API_CONNECTORS_FILE, default_connector_payload())
    if not AURA_MEMORY_FILE.exists():
        save_json_file(AURA_MEMORY_FILE, default_memory_payload())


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


def format_knowledge_context(matches: list[dict[str, Any]]) -> str:
    if not matches:
        return ""

    lines = ["Base local de conhecimento relevante:"]
    for entry in matches:
        title = str(entry.get("title", "Sem titulo")).strip()
        content = clean_text(entry.get("content", ""))
        lines.append(f"- {title}: {content}")
    return "\n".join(lines)


# Local memory stores explicit preferences/facts and keeps full chat logs out of disk.
def load_memory_entries() -> list[dict[str, Any]]:
    payload = load_json_file(AURA_MEMORY_FILE, default_memory_payload())
    entries = payload.get("entries", []) if isinstance(payload, dict) else []
    return [entry for entry in entries if isinstance(entry, dict)]


def save_memory_entries(entries: list[dict[str, Any]]) -> None:
    save_json_file(AURA_MEMORY_FILE, {"entries": entries})


def normalize_memory_kind(kind: Any) -> str:
    normalized = normalize_intent_text(str(kind or ""))
    if normalized in {"fact", "fato", "memory", "memoria"}:
        return "fact"
    if normalized in {"feedback", "retorno"}:
        return "feedback"
    if normalized in {"style", "estilo", "style_preference"}:
        return "style_preference"
    return "preference"


def build_memory_entry(
    *,
    content: str,
    kind: str = "preference",
    title: str = "",
    tags: list[str] | None = None,
    source: str = "explicit_user_request",
) -> dict[str, Any]:
    now = datetime.utcnow().isoformat() + "Z"
    normalized_kind = normalize_memory_kind(kind)
    resolved_title = clean_text(title) or {
        "fact": "Fato lembrado",
        "feedback": "Feedback do usuario",
        "style_preference": "Preferencia de estilo",
        "preference": "Preferencia do usuario",
    }.get(normalized_kind, "Memoria da Aura")
    return {
        "id": f"memory_{uuid.uuid4().hex[:12]}",
        "kind": normalized_kind,
        "title": resolved_title,
        "content": clean_text(content),
        "tags": [clean_text(tag) for tag in (tags or []) if clean_text(tag)],
        "source": source,
        "confidence": 0.75,
        "created_at": now,
        "updated_at": now,
        "reinforcement_count": 1,
    }


def upsert_memory_entry(entry: dict[str, Any]) -> dict[str, Any]:
    entries = load_memory_entries()
    normalized_content = normalize_intent_text(clean_text(entry.get("content")))
    normalized_kind = normalize_memory_kind(entry.get("kind"))
    now = datetime.utcnow().isoformat() + "Z"

    for existing in entries:
        if (
            normalize_memory_kind(existing.get("kind")) == normalized_kind
            and normalize_intent_text(clean_text(existing.get("content"))) == normalized_content
        ):
            existing["updated_at"] = now
            existing["reinforcement_count"] = int(existing.get("reinforcement_count") or 1) + 1
            save_memory_entries(entries)
            return existing

    entries.append(entry)
    save_memory_entries(entries)
    return entry


def score_memory_entry(query_tokens: list[str], entry: dict[str, Any]) -> int:
    searchable = " ".join(
        [
            str(entry.get("title", "")),
            str(entry.get("content", "")),
            " ".join(str(tag) for tag in entry.get("tags", []) if tag),
        ]
    )
    searchable_normalized = normalize_intent_text(searchable)
    searchable_tokens = set(tokenize_search_text(searchable))
    score = 0
    for token in query_tokens:
        if token in searchable_tokens:
            score += 3
        elif token in searchable_normalized:
            score += 1
    return score


def should_include_memory_by_default(entry: dict[str, Any]) -> bool:
    kind = normalize_memory_kind(entry.get("kind"))
    return kind in {"preference", "style_preference"}


def memory_sort_key(item: tuple[int, dict[str, Any]]) -> tuple[int, str]:
    score, entry = item
    return (score, clean_text(entry.get("updated_at") or entry.get("created_at")))


def search_memory_entries(query: str, *, limit: int = 5) -> list[dict[str, Any]]:
    entries = load_memory_entries()
    if not entries:
        return []

    query_tokens = tokenize_search_text(query)
    scored_entries: list[tuple[int, dict[str, Any]]] = []
    for entry in entries:
        score = score_memory_entry(query_tokens, entry) if query_tokens else 0
        if should_include_memory_by_default(entry):
            score += 2
        if score > 0:
            scored_entries.append((score, entry))

    scored_entries.sort(key=memory_sort_key, reverse=True)
    return [entry for _, entry in scored_entries[:limit]]


def format_memory_context(matches: list[dict[str, Any]]) -> str:
    if not matches:
        return ""

    lines = ["Memoria local relevante da Aura:"]
    for entry in matches:
        title = clean_text(entry.get("title")) or "Memoria"
        content = clean_text(entry.get("content"))
        if content:
            lines.append(f"- {title}: {content}")
    return "\n".join(lines)


def build_memory_ack(locale_code: str, kind: str) -> str:
    normalized_kind = normalize_memory_kind(kind)
    if locale_code.startswith("en"):
        if normalized_kind == "feedback":
            return "Got it. I will use that feedback to adjust my next replies."
        return "Done. I will keep that in mind for our next conversations."
    if locale_code.startswith("es"):
        if normalized_kind == "feedback":
            return "Entendido. Voy a usar ese feedback para ajustar mis proximas respuestas."
        return "Listo. Voy a guardar eso para nuestras proximas conversaciones."
    if normalized_kind == "feedback":
        return "Entendido. Vou usar esse feedback para ajustar minhas proximas respostas."
    return "Pronto. Vou guardar isso para as proximas conversas."


def detect_memory_capture(message: str) -> dict[str, Any] | None:
    cleaned = clean_text(message)
    normalized = normalize_intent_text(cleaned)
    if not cleaned:
        return None

    explicit_patterns = [
        (r"\b(?:lembre que|guarde que|memorize que|salve que|anote que)\s+(.+)$", "fact"),
        (r"\b(?:remember that|save that|note that)\s+(.+)$", "fact"),
    ]
    for pattern, kind in explicit_patterns:
        match = re.search(pattern, cleaned, flags=re.IGNORECASE)
        if not match:
            continue
        content = clean_text(match.group(1)).strip(" ?.!,:;")
        if content:
            return {
                "kind": kind,
                "title": "Fato lembrado",
                "content": content,
                "tags": ["memoria", "usuario"],
                "source": "explicit_user_request",
            }

    preference_patterns = [
        r"\b(?:eu prefiro|prefiro)\s+(.+)$",
        r"\b(?:gosto que voce|gosto quando voce)\s+(.+)$",
        r"\b(?:me responda|responda pra mim|responda para mim)\s+(.+)$",
    ]
    for pattern in preference_patterns:
        match = re.search(pattern, cleaned, flags=re.IGNORECASE)
        if not match:
            continue
        preference = clean_text(match.group(1)).strip(" ?.!,:;")
        if preference:
            return {
                "kind": "style_preference",
                "title": "Preferencia de estilo",
                "content": f"O usuario prefere {preference}.",
                "tags": ["preferencia", "estilo"],
                "source": "explicit_user_request",
            }

    feedback_map = [
        (
            ("resposta longa demais", "muito longo", "respondeu longo demais"),
            "style_preference",
            "Preferencia de estilo",
            "O usuario prefere respostas mais curtas e diretas.",
            ["preferencia", "estilo"],
        ),
        (
            ("resposta curta demais", "curto demais", "faltou detalhe"),
            "style_preference",
            "Preferencia de estilo",
            "O usuario prefere respostas com um pouco mais de contexto quando fizer sentido.",
            ["preferencia", "estilo"],
        ),
        (
            ("isso ajudou", "foi util", "foi bom", "boa resposta"),
            "feedback",
            "Feedback do usuario",
            "O usuario sinalizou que a resposta ajudou.",
            ["feedback"],
        ),
        (
            ("nao era isso", "nao foi isso", "nao ajudou", "resposta errada"),
            "feedback",
            "Feedback do usuario",
            "O usuario sinalizou que a resposta anterior nao atendeu bem ao pedido.",
            ["feedback"],
        ),
    ]
    for terms, kind, title, content, tags in feedback_map:
        if text_has_any(normalized, terms):
            return {
                "kind": kind,
                "title": title,
                "content": content,
                "tags": tags,
                "source": "explicit_feedback",
            }

    return None


def handle_memory_capture(message: str, locale_code: str) -> tuple[str, str, dict[str, Any] | None] | None:
    detected = detect_memory_capture(message)
    if not detected:
        return None

    entry = build_memory_entry(
        content=str(detected.get("content") or ""),
        kind=str(detected.get("kind") or "preference"),
        title=str(detected.get("title") or ""),
        tags=detected.get("tags") if isinstance(detected.get("tags"), list) else [],
        source=str(detected.get("source") or "explicit_user_request"),
    )
    if not entry["content"]:
        return None

    saved = upsert_memory_entry(entry)
    return build_memory_ack(locale_code, str(saved.get("kind") or "preference")), "memory_saved", None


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

    raw_query = clean_text(query)
    query_template = str(connector.get("query_template") or "{query}").strip() or "{query}"
    resolved_query = resolve_template_string(query_template, {"query": raw_query, **params_payload})
    template_values = {
        "query": resolved_query,
        "raw_query": raw_query,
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
    for key, value in params_payload.items():
        normalized_key = str(key or "").strip()
        if normalized_key:
            request_params[normalized_key] = resolve_template_string(str(value), template_values)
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
        "manchetes",
        "news",
        "headlines",
    )
    return text_has_any(normalized, intent_terms) or is_reference_lookup_intent(message)


def is_reference_lookup_intent(message: str) -> bool:
    normalized = normalize_intent_text(message)
    if not normalized:
        return False
    return bool(
        re.search(
            r"\b(?:me\s+)?(?:fala|fale|conte|conta|explique|explica|resuma|resumo)\s+(?:sobre|quem foi|quem e|quem eh)\b",
            normalized,
        )
        or re.search(r"\b(?:quem foi|quem e|quem eh|o que foi|o que e|o que eh)\b", normalized)
    )


def is_news_lookup_intent(message: str) -> bool:
    normalized = normalize_intent_text(message)
    news_terms = (
        "noticia",
        "noticias",
        "manchete",
        "manchetes",
        "ultimas noticias",
        "news",
        "headlines",
    )
    return text_has_any(normalized, news_terms)


def is_generic_news_query(query: str) -> bool:
    normalized = normalize_intent_text(query)
    generic_terms = (
        "",
        "hoje",
        "de hoje",
        "do dia",
        "atuais",
        "recentes",
        "ultimas",
        "ultimas noticias",
        "latest",
        "today",
        "headlines",
    )
    return normalized in generic_terms


def strip_assistant_invocation(message: str) -> str:
    text = clean_text(message)
    for _ in range(3):
        updated = re.sub(
            r"^\s*(?:oi|ola|ol\u00e1|hey|e ai|e a\u00ed)?\s*(?:aura(?:\s*mind)?|auramind)\s*[,:\-]*\s*",
            "",
            text,
            flags=re.IGNORECASE,
        ).strip()
        if updated == text:
            break
        text = updated
    return re.sub(
        r"[\s,;:!\-]*(?:aura(?:\s*mind)?|auramind)[\s,;:!.?\-]*$",
        "",
        text,
        flags=re.IGNORECASE,
    ).strip()


def clean_news_query_candidate(candidate: str) -> str:
    cleaned = strip_assistant_invocation(candidate)
    cleaned = re.sub(
        r"\b(?:por favor|pfv|please|me conte|me conta|me fala|me fale|fale|fala|diga|traga|mostre|quais|as|os|not(?:i|\u00ed)cias?|manchetes?|news|headlines|ultimas|\u00faltimas|recentes|atuais|principais|mais importantes|mais relevante|mais relevantes)\b",
        "",
        cleaned,
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(
        r"\b(?:de hoje|do dia|hoje|today|latest)\b",
        "",
        cleaned,
        flags=re.IGNORECASE,
    )
    cleaned = clean_text(cleaned).strip(" ?.!,:;")
    normalized = normalize_intent_text(cleaned)
    if normalized in {"ia", "ai"}:
        return "inteligencia artificial"
    return cleaned


def is_today_news_request(message: str) -> bool:
    normalized = normalize_intent_text(message)
    return text_has_any(
        normalized,
        (
            "hoje",
            "de hoje",
            "do dia",
            "ultimas",
            "ultimas noticias",
            "recentes",
            "today",
            "latest",
            "headlines",
        ),
    )


def extract_news_query(message: str) -> str:
    cleaned = strip_assistant_invocation(message)
    if not cleaned:
        return AURA_NEWS_DEFAULT_QUERY

    patterns = [
        r"\b(?:not(?:i|\u00ed)cias?|manchetes?|news|headlines)\s+(?:sobre|about|de|do|da|dos|das|em|no|na|para)\s+(.+)$",
        r"\b(?:sobre|about)\s+(.+)$",
    ]
    for pattern in patterns:
        match = re.search(pattern, cleaned, flags=re.IGNORECASE)
        if not match:
            continue
        candidate = clean_news_query_candidate(match.group(1))
        if candidate and not is_generic_news_query(candidate):
            return candidate

    fallback = clean_news_query_candidate(cleaned)
    return fallback if fallback and not is_generic_news_query(fallback) else AURA_NEWS_DEFAULT_QUERY


def quote_gdelt_phrase(query: str) -> str:
    cleaned = clean_text(query)
    if not cleaned:
        return AURA_NEWS_DEFAULT_QUERY
    if re.search(r"\s", cleaned):
        escaped = cleaned.replace('"', "")
        return f'"{escaped}"'
    return cleaned


def build_gdelt_news_query(display_query: str, message: str, locale_code: str) -> str:
    normalized = normalize_intent_text(display_query)
    if normalized in {"brasil", "brazil"}:
        base_query = "(Brasil OR Brazil)"
    elif normalized in {"ia", "ai", "inteligencia artificial", "inteligencia artificial hoje"}:
        base_query = '("inteligencia artificial" OR "artificial intelligence" OR IA OR AI)'
    elif normalized in {"sao paulo", "sao paulo sp"}:
        base_query = '("Sao Paulo" OR "São Paulo")'
    else:
        base_query = quote_gdelt_phrase(display_query)

    filters = ["sourcecountry:BR"]
    if normalize_locale_code(locale_code).startswith("pt"):
        filters.append("sourcelang:portuguese")
    return " ".join([base_query, *filters]).strip()


def build_news_connector_params(message: str) -> dict[str, str]:
    return {
        "timespan": "1d" if is_today_news_request(message) else "3d",
        "sort": "DateDesc" if is_today_news_request(message) else "HybridRel",
    }


def build_news_cache_key(display_query: str, message: str, locale_code: str) -> str:
    window = "today" if is_today_news_request(message) else "recent"
    return f"{normalize_locale_code(locale_code)}:{window}:{normalize_intent_text(display_query)}"


def copy_cached_news_payload(payload: dict[str, Any], *, stale: bool) -> dict[str, Any]:
    copied = json.loads(json.dumps(payload, ensure_ascii=False))
    articles = copied.get("articles")
    if isinstance(articles, list):
        normalized_articles = normalize_cached_news_articles(articles)
        copied["articles"] = normalized_articles
        copied["summary"] = format_news_articles(normalized_articles)
    copied["cached"] = True
    copied["stale"] = stale
    return copied


def read_cached_news_lookup(cache_key: str, *, max_age_seconds: int) -> dict[str, Any] | None:
    with NEWS_LOOKUP_LOCK:
        cached = NEWS_LOOKUP_CACHE.get(cache_key)
        if not cached:
            return None
        age_seconds = time.time() - float(cached.get("stored_at") or 0)
        if age_seconds > max_age_seconds:
            return None
        payload = cached.get("payload")
        return copy_cached_news_payload(payload, stale=age_seconds > AURA_NEWS_CACHE_TTL_SECONDS) if isinstance(payload, dict) else None


def write_cached_news_lookup(cache_key: str, payload: dict[str, Any]) -> None:
    with NEWS_LOOKUP_LOCK:
        NEWS_LOOKUP_CACHE[cache_key] = {
            "stored_at": time.time(),
            "payload": payload,
        }


def wait_for_gdelt_slot() -> None:
    with NEWS_LOOKUP_LOCK:
        elapsed = time.monotonic() - float(GDELT_THROTTLE_STATE.get("last_call_at") or 0.0)
        wait_seconds = max(0.0, GDELT_MIN_INTERVAL_SECONDS - elapsed)
        if wait_seconds:
            time.sleep(wait_seconds)
        GDELT_THROTTLE_STATE["last_call_at"] = time.monotonic()


def is_external_rate_limit_error(error_text: Any) -> bool:
    normalized = normalize_intent_text(str(error_text or ""))
    return text_has_any(
        normalized,
        (
            "429",
            "rate limit",
            "limit requests",
            "muitas requisicoes",
            "limitando consultas",
            "temporariamente limitada",
            "fonte de noticias esta limitando",
        ),
    )


def sanitize_connector_error(error_text: Any, connector_name: str = "") -> str:
    normalized_connector = normalize_intent_text(connector_name)
    if "gdelt" in normalized_connector and is_external_rate_limit_error(error_text):
        return "A fonte de noticias esta limitando consultas por alguns segundos. Vou usar dados em cache quando houver."
    cleaned = re.sub(r"[\w.\-+]+@[\w.\-]+\.\w+", "", clean_text(error_text))
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" .")
    return cleaned or "A fonte externa nao respondeu agora."


def format_external_date(value: Any) -> str:
    text = clean_text(value)
    normalized_text = text.rstrip("Z")
    if re.fullmatch(r"\d{8}T\d{6}", normalized_text):
        normalized_text = normalized_text.replace("T", "")
    if re.fullmatch(r"\d{14}", normalized_text):
        text = normalized_text
    if re.fullmatch(r"\d{14}", text):
        return f"{text[6:8]}/{text[4:6]}/{text[0:4]} as {text[8:10]}:{text[10:12]}"
    if re.fullmatch(r"\d{8}", text):
        return f"{text[6:8]}/{text[4:6]}/{text[0:4]}"
    return text


def clean_news_title(title: Any) -> str:
    cleaned = strip_html_tags(title)
    cleaned = re.sub(r"\s+([,.;:!?])", r"\1", cleaned)
    cleaned = re.sub(r"\s*/\s*", "/", cleaned)
    cleaned = re.sub(r"\s{2,}", " ", cleaned)
    cleaned = re.sub(r"\s+-\s+\d{1,2}\s*/\s*\d{1,2}\s*/\s*\d{2,4}.*$", "", cleaned)
    return cleaned.strip(" -")


def friendly_news_source(source: Any) -> str:
    cleaned = clean_text(source).lower()
    cleaned = re.sub(r"^https?://", "", cleaned)
    cleaned = cleaned.split("/")[0].removeprefix("www.").removeprefix("www1.")
    source_map = {
        "ig": "IG",
        "odia.ig.com.br": "IG",
        "ig.com.br": "IG",
        "g1": "G1",
        "ge": "GE",
        "ge.globo.com": "GE",
        "globoesporte.globo.com": "GE",
        "cnn brasil": "CNN Brasil",
        "folha.uol.com.br": "Folha",
        "g1.globo.com": "G1",
        "globo.com": "Globo",
        "valor.globo.com": "Valor",
        "uol.com.br": "UOL",
        "uol economia": "UOL Economia",
        "cnnbrasil.com.br": "CNN Brasil",
        "jornal de brasilia": "Jornal de Brasilia",
        "jornaldebrasilia.com.br": "Jornal de Brasilia",
        "brasil247": "Brasil 247",
        "brasil247.com": "Brasil 247",
        "novoeste.com": "Novoeste",
        "band.com.br": "Band",
        "istoe.com.br": "IstoE",
        "istoedinheiro.com.br": "IstoE Dinheiro",
        "estadao.com.br": "Estadao",
        "agenciabrasil.ebc.com.br": "Agencia Brasil",
        "npr.org": "NPR",
        "bbc.com": "BBC",
        "bbc.co.uk": "BBC",
    }
    if cleaned in source_map:
        return source_map[cleaned]
    parts = [part for part in cleaned.split(".") if part and part not in {"com", "com.br", "br", "org", "net"}]
    if parts:
        return parts[-1].replace("-", " ").title()
    return clean_text(source)


def remove_news_source_from_title(title: Any, source: Any) -> str:
    cleaned_title = clean_news_title(title)
    friendly_source = friendly_news_source(source)
    if not cleaned_title or not friendly_source or " - " not in cleaned_title:
        return cleaned_title

    title_part, suffix = cleaned_title.rsplit(" - ", 1)
    normalized_suffix = normalize_intent_text(friendly_news_source(suffix))
    normalized_source = normalize_intent_text(friendly_source)
    if normalized_suffix and normalized_suffix == normalized_source:
        return clean_news_title(title_part)
    return cleaned_title


def normalize_cached_news_articles(articles: list[Any]) -> list[dict[str, str]]:
    normalized: list[dict[str, str]] = []
    seen_urls: set[str] = set()
    for item in articles[:8]:
        if not isinstance(item, dict):
            continue
        source = friendly_news_source(item.get("source") or item.get("domain") or item.get("source_name"))
        title = remove_news_source_from_title(item.get("title"), source)
        if not title:
            continue
        url = clean_text(item.get("url") or item.get("link"))
        if url and url in seen_urls:
            continue
        if url:
            seen_urls.add(url)
        normalized.append(
            {
                "title": title,
                "source": source,
                "published_at": format_external_date(item.get("published_at") or item.get("seendate") or item.get("date")),
                "url": url,
            }
        )
        if len(normalized) >= 5:
            break
    return normalized


def normalize_news_articles(result: Any) -> list[dict[str, str]]:
    if not isinstance(result, list):
        return []

    articles: list[dict[str, str]] = []
    seen_urls: set[str] = set()
    for item in result[:8]:
        if not isinstance(item, dict):
            continue
        url = clean_text(item.get("url") or item.get("link"))
        source = friendly_news_source(item.get("domain") or item.get("source") or item.get("source_name"))
        title = remove_news_source_from_title(
            item.get("title") or item.get("headline") or item.get("name"),
            source,
        )
        if not title:
            continue
        if url and url in seen_urls:
            continue
        if url:
            seen_urls.add(url)
        articles.append(
            {
                "title": title,
                "source": source,
                "published_at": format_external_date(
                    item.get("seendate")
                    or item.get("publishedAt")
                    or item.get("published_at")
                    or item.get("date")
                ),
                "url": url,
            }
        )
        if len(articles) >= 5:
            break
    return articles


def format_news_articles(articles: list[dict[str, str]]) -> str:
    chunks: list[str] = []
    for index, article in enumerate(articles[:5], start=1):
        source = friendly_news_source(article.get("source", ""))
        line = clean_news_title(article.get("title"))
        if source:
            line = f"{line} - {source}"
        chunks.append(f"{index}. {line}")
    return "\n\n".join(chunks)


def build_spoken_news_text(text: str, locale_code: str = "pt-BR") -> str:
    items: list[tuple[str, str]] = []
    for raw_line in str(text or "").splitlines():
        match = re.match(r"^\s*\d+[.)]\s+(.+?)\s*$", raw_line)
        if not match:
            continue
        item_text = re.sub(r"https?://\S+", "", clean_text(match.group(1))).strip(" -")
        if not item_text:
            continue
        title = item_text
        source = ""
        if " - " in item_text:
            maybe_title, maybe_source = item_text.rsplit(" - ", 1)
            if maybe_title and maybe_source:
                title = clean_news_title(maybe_title)
                source = friendly_news_source(maybe_source)
        items.append((title, source))
        if len(items) >= 3:
            break

    if not items:
        return clean_text(text)

    locale = normalize_locale_code(locale_code)
    sentences: list[str] = []
    if locale.startswith("en"):
        transitions = ("In the spotlight", "Also making news", "And finally")
        for index, (title, source) in enumerate(items):
            attribution = f", according to {source}" if source else ""
            sentences.append(f"{transitions[index]}: {title}{attribution}.")
    elif locale.startswith("es"):
        transitions = ("En destaque", "Otra noticia importante", "Y por ultimo")
        for index, (title, source) in enumerate(items):
            attribution = f", segun {source}" if source else ""
            sentences.append(f"{transitions[index]}: {title}{attribution}.")
    else:
        transitions = ("Em destaque", "Outra notícia importante", "E, por fim")
        for index, (title, source) in enumerate(items):
            attribution = f", segundo {source}" if source else ""
            sentences.append(f"{transitions[index]}: {title}{attribution}.")
    return " ".join(sentences)


def strip_html_tags(value: Any) -> str:
    text = html.unescape(str(value or ""))
    return clean_text(re.sub(r"<[^>]+>", " ", text))


def build_google_news_query(display_query: str, message: str) -> str:
    query = clean_text(display_query) or AURA_NEWS_DEFAULT_QUERY
    if normalize_intent_text(query) in {"brasil", "brazil"}:
        query = "Brasil"
    elif normalize_intent_text(query) in {"ia", "ai", "inteligencia artificial"}:
        query = "inteligencia artificial OR artificial intelligence"
    if is_today_news_request(message):
        query = f"{query} when:1d"
    return query


def parse_google_news_rss(xml_content: bytes | str) -> list[dict[str, str]]:
    try:
        root = ElementTree.fromstring(xml_content)
    except ElementTree.ParseError:
        return []

    articles: list[dict[str, str]] = []
    seen_urls: set[str] = set()
    for item in root.findall("./channel/item"):
        raw_title = clean_news_title(item.findtext("title"))
        link = clean_text(item.findtext("link"))
        published_at = format_external_date(item.findtext("pubDate"))
        source = ""
        source_node = item.find("source")
        if source_node is not None:
            source = strip_html_tags(source_node.text)
        if not source and " - " in raw_title:
            maybe_title, maybe_source = raw_title.rsplit(" - ", 1)
            if maybe_title and maybe_source:
                raw_title = maybe_title
                source = maybe_source
        source = friendly_news_source(source or "Google News")
        title = remove_news_source_from_title(raw_title, source)
        if not title:
            continue
        if link and link in seen_urls:
            continue
        if link:
            seen_urls.add(link)
        articles.append(
            {
                "title": title,
                "source": source,
                "published_at": published_at,
                "url": link,
            }
        )
        if len(articles) >= 5:
            break
    return articles


def run_google_news_rss_lookup(
    display_query: str,
    message: str,
    locale_code: str,
    cache_key: str,
) -> dict[str, Any] | None:
    query = build_google_news_query(display_query, message)
    params = {
        "q": query,
        "hl": "pt-BR" if normalize_locale_code(locale_code).startswith("pt") else "en-US",
        "gl": "BR",
        "ceid": "BR:pt-419",
    }
    response = requests.get(
        "https://news.google.com/rss/search",
        params=params,
        headers={"User-Agent": "AuraMind/1.0"},
        timeout=15,
    )
    if not response.ok:
        raise RuntimeError(f"Google News RSS: {response.status_code}")

    articles = parse_google_news_rss(response.content)
    summary = format_news_articles(articles) if articles else ""
    if not summary:
        return None

    lookup_payload = {
        "connector_id": "google_news_rss_search",
        "connector_name": "Google News RSS",
        "intent": "news",
        "query": display_query,
        "source_query": query,
        "summary": summary,
        "articles": articles,
        "cached": False,
        "stale": False,
    }
    write_cached_news_lookup(cache_key, lookup_payload)
    return lookup_payload


def stringify_connector_result(result: Any) -> str:
    if isinstance(result, str):
        return clean_text(result)
    if isinstance(result, (int, float, bool)):
        return str(result)
    if isinstance(result, list):
        news_articles = normalize_news_articles(result)
        if news_articles:
            return format_news_articles(news_articles)
        chunks: list[str] = []
        for item in result[:5]:
            if isinstance(item, dict):
                title = clean_text(item.get("title") or item.get("headline") or item.get("name"))
                source = clean_text(item.get("domain") or item.get("source") or item.get("source_name"))
                published_at = clean_text(
                    item.get("seendate")
                    or item.get("publishedAt")
                    or item.get("published_at")
                    or item.get("date")
                )
                url = clean_text(item.get("url") or item.get("link"))
                parts = [part for part in [title, source, published_at, url] if part]
                if parts:
                    chunks.append(" | ".join(parts))
            else:
                text = clean_text(item)
                if text:
                    chunks.append(text)
        if chunks:
            return "\n".join(f"- {chunk}" for chunk in chunks)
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


def connector_matches_intent(connector: dict[str, Any], intent: str) -> bool:
    connector_intent = normalize_intent_text(str(connector.get("intent") or "reference"))
    normalized_intent = normalize_intent_text(intent or "reference")
    return connector_intent == normalized_intent


def select_connector_for_locale(
    locale_code: str,
    connectors: list[dict[str, Any]],
    *,
    intent: str = "reference",
) -> dict[str, Any] | None:
    enabled = [item for item in connectors if item.get("enabled")]
    if not enabled:
        return None

    intent_matches = [item for item in enabled if connector_matches_intent(item, intent)]
    if intent_matches:
        enabled = intent_matches
    elif intent != "reference":
        return None

    locale = normalize_locale_code(locale_code)
    if intent == "news":
        preferred_ids = ["gdelt_news_search"]
    else:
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


def run_news_lookup(message: str, locale_code: str) -> dict[str, Any] | None:
    display_query = extract_news_query(message)
    if not display_query:
        return None

    cache_key = build_news_cache_key(display_query, message, locale_code)
    cached = read_cached_news_lookup(cache_key, max_age_seconds=AURA_NEWS_CACHE_TTL_SECONDS)
    if cached:
        return cached

    connectors = load_api_connectors()
    selected = select_connector_for_locale(locale_code, connectors, intent="news")
    if not selected:
        return None

    connector_id = str(selected.get("id", "")).strip()
    if not connector_id:
        return None

    connector_query = build_gdelt_news_query(display_query, message, locale_code)
    params_json = json.dumps(build_news_connector_params(message), ensure_ascii=False)

    try:
        if connector_id == "gdelt_news_search":
            wait_for_gdelt_slot()
        payload = invoke_registered_api_connector(
            connector_id=connector_id,
            query=connector_query,
            params_json=params_json,
        )
        result = payload.get("result")
        articles = normalize_news_articles(result)
        summary = format_news_articles(articles) if articles else ""
        if not summary:
            return None
        lookup_payload = {
            "connector_id": connector_id,
            "connector_name": clean_text(payload.get("name") or connector_id),
            "intent": "news",
            "query": display_query,
            "source_query": connector_query,
            "summary": summary,
            "articles": articles,
            "cached": False,
            "stale": False,
        }
        write_cached_news_lookup(cache_key, lookup_payload)
        return lookup_payload
    except Exception as error:
        stale = read_cached_news_lookup(cache_key, max_age_seconds=AURA_NEWS_STALE_TTL_SECONDS)
        if stale:
            stale["error"] = sanitize_connector_error(error, connector_id)
            return stale
        try:
            fallback = run_google_news_rss_lookup(display_query, message, locale_code, cache_key)
            if fallback:
                fallback["fallback_from"] = connector_id
                return fallback
        except Exception as fallback_error:
            return {
                "connector_id": "news_lookup",
                "connector_name": "News Lookup",
                "intent": "news",
                "query": display_query,
                "source_query": connector_query,
                "error": sanitize_connector_error(fallback_error, "google_news_rss_search"),
            }
        return {
            "connector_id": connector_id,
            "connector_name": clean_text(selected.get("name") or connector_id),
            "intent": "news",
            "query": display_query,
            "source_query": connector_query,
            "error": sanitize_connector_error(error, connector_id),
        }


def wikipedia_language_for_locale(locale_code: str) -> str:
    locale = normalize_locale_code(locale_code)
    if locale.startswith("en"):
        return "en"
    if locale.startswith("es"):
        return "es"
    return "pt"


def clean_reference_query(query: str) -> str:
    cleaned = strip_assistant_invocation(query)
    cleaned = re.sub(
        r"\b(?:pela|pelo|na|no|da|do)?\s*(?:wikipedia|wikip\u00e9dia|wikimedia|internet|web)\b",
        "",
        cleaned,
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(
        r"\b(?:me fala|me fale|me conte|pesquise|busque|procure|sobre|about|por favor|pfv)\b",
        "",
        cleaned,
        flags=re.IGNORECASE,
    )
    cleaned = clean_text(cleaned).strip(" ?.!,:;")
    cleaned = re.sub(r"^(?:o|a|os|as|um|uma)\s+", "", cleaned, flags=re.IGNORECASE).strip()
    normalized = normalize_intent_text(cleaned)
    corrections = {
        "eistem": "Albert Einstein",
        "eisten": "Albert Einstein",
        "einsten": "Albert Einstein",
        "aistem": "Albert Einstein",
    }
    return corrections.get(normalized, cleaned)


def extract_reference_query(message: str) -> str:
    query = clean_reference_query(extract_connector_query(message))
    if query:
        return query
    return clean_reference_query(message)


def run_wikipedia_lookup(message: str, locale_code: str) -> dict[str, Any] | None:
    query = extract_reference_query(message)
    if not query:
        return None

    language = wikipedia_language_for_locale(locale_code)
    headers = {
        "Accept": "application/json",
        "User-Agent": "AuraMind/1.0 (local assistant)",
    }
    search_response = requests.get(
        f"https://{language}.wikipedia.org/w/rest.php/v1/search/page",
        headers=headers,
        params={"q": query, "limit": "1"},
        timeout=15,
    )
    if not search_response.ok:
        raise RuntimeError(f"Erro Wikipedia search: {search_response.status_code} {search_response.text}")

    search_payload = search_response.json()
    pages = search_payload.get("pages") if isinstance(search_payload, dict) else None
    if not isinstance(pages, list) or not pages:
        return None

    page = pages[0] if isinstance(pages[0], dict) else {}
    page_key = clean_text(page.get("key") or page.get("title"))
    page_title = clean_text(page.get("title") or page_key)
    page_excerpt = strip_html_tags(page.get("excerpt") or page.get("description"))
    if not page_key:
        return None

    summary = ""
    url = ""
    summary_errors: list[str] = []
    for title_candidate in [page_key, page_title, query]:
        title_candidate = clean_text(title_candidate)
        if not title_candidate:
            continue
        try:
            summary_response = requests.get(
                f"https://{language}.wikipedia.org/api/rest_v1/page/summary/{quote(title_candidate.replace(' ', '_'), safe='')}",
                headers=headers,
                timeout=15,
            )
            if not summary_response.ok:
                summary_errors.append(f"{summary_response.status_code}")
                continue
            summary_payload = summary_response.json()
            if isinstance(summary_payload, dict):
                summary = clean_text(summary_payload.get("extract"))
                content_urls = summary_payload.get("content_urls")
                desktop = content_urls.get("desktop") if isinstance(content_urls, dict) else None
                if isinstance(desktop, dict):
                    url = clean_text(desktop.get("page"))
            if summary:
                break
        except Exception as error:
            summary_errors.append(clean_text(error))

    if not summary:
        try:
            extract_response = requests.get(
                f"https://{language}.wikipedia.org/w/api.php",
                headers=headers,
                params={
                    "action": "query",
                    "prop": "extracts|info",
                    "exintro": "1",
                    "explaintext": "1",
                    "redirects": "1",
                    "inprop": "url",
                    "titles": page_title or page_key,
                    "format": "json",
                },
                timeout=15,
            )
            if extract_response.ok:
                extract_payload = extract_response.json()
                pages_payload = (
                    extract_payload.get("query", {}).get("pages", {})
                    if isinstance(extract_payload, dict)
                    else {}
                )
                first_page = next(
                    (item for item in pages_payload.values() if isinstance(item, dict)),
                    {},
                )
                summary = clean_text(first_page.get("extract"))
                url = url or clean_text(first_page.get("fullurl"))
                page_title = clean_text(first_page.get("title") or page_title)
        except Exception as error:
            summary_errors.append(clean_text(error))

    if not summary and page_excerpt:
        summary = page_excerpt
    if not summary:
        raise RuntimeError("Wikipedia nao retornou resumo para a pagina encontrada.")

    return {
        "connector_id": f"wikipedia_search_{language}",
        "connector_name": f"Wikipedia Search {language.upper()}",
        "intent": "reference",
        "query": query,
        "summary": summary,
        "title": page_title,
        "url": url,
    }


def run_internet_lookup(message: str, locale_code: str) -> dict[str, Any] | None:
    if not should_use_internet_lookup(message):
        return None

    lookup_intent = "news" if is_news_lookup_intent(message) else "reference"
    if lookup_intent == "news":
        return run_news_lookup(message, locale_code)
    if lookup_intent == "reference":
        try:
            wikipedia_lookup = run_wikipedia_lookup(message, locale_code)
            if wikipedia_lookup:
                return wikipedia_lookup
        except Exception as error:
            return {
                "connector_id": "wikipedia_search",
                "connector_name": "Wikipedia Search",
                "intent": "reference",
                "query": extract_reference_query(message),
                "error": sanitize_connector_error(error, "wikipedia_search"),
            }

    query = extract_news_query(message) if lookup_intent == "news" else extract_connector_query(message)
    if not query:
        return None

    connectors = load_api_connectors()
    selected = select_connector_for_locale(locale_code, connectors, intent=lookup_intent)
    if not selected:
        return None

    connector_id = str(selected.get("id", "")).strip()
    if not connector_id:
        return None

    try:
        payload = invoke_registered_api_connector(connector_id=connector_id, query=query)
        result = payload.get("result")
        articles = normalize_news_articles(result) if lookup_intent == "news" else []
        summary = format_news_articles(articles) if articles else ""
        if lookup_intent != "news":
            summary = stringify_connector_result(result)
        if not summary:
            return None
        return {
            "connector_id": connector_id,
            "connector_name": clean_text(payload.get("name") or connector_id),
            "intent": lookup_intent,
            "query": query,
            "summary": summary,
            "articles": articles,
        }
    except Exception as error:
        return {
            "connector_id": connector_id,
            "connector_name": clean_text(selected.get("name") or connector_id),
            "intent": lookup_intent,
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


def extract_explicit_weather_location(message: str) -> str:
    text = strip_assistant_invocation(message)
    patterns = [
        r"\b(?:em|no|na|para)\s+(.+)$",
        r"\b(?:clima|tempo|temperatura)\s+(?:de|do|da|em|no|na)\s+(.+)$",
    ]
    for pattern in patterns:
        match = re.search(pattern, text, flags=re.IGNORECASE)
        if not match:
            continue
        candidate = clean_text(match.group(1))
        candidate = re.sub(
            r"\b(?:hoje|agora|atual|nesse momento|neste momento|por favor|pfv)\b",
            "",
            candidate,
            flags=re.IGNORECASE,
        ).strip(" ?.!,:;")
        if candidate:
            return candidate
    return ""


def build_weather_location_candidates(location: str) -> list[str]:
    cleaned = clean_text(location)
    candidates: list[str] = []
    for candidate in [cleaned]:
        if candidate and candidate not in candidates:
            candidates.append(candidate)

    normalized = normalize_intent_text(cleaned)
    if "sao paulo" in normalized:
        for candidate in ["Sao Paulo SP", "Sao Paulo"]:
            if candidate not in candidates:
                candidates.append(candidate)

    state_match = re.search(r"\b([A-Za-z\u00c0-\u00ff ]+?)\s+([A-Z]{2})$", cleaned.strip(), flags=re.IGNORECASE)
    if state_match:
        city_state = f"{clean_text(state_match.group(1))} {state_match.group(2).upper()}"
        if city_state not in candidates:
            candidates.append(city_state)

    return candidates or [AURA_DEFAULT_LOCATION]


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
    geo: dict[str, Any] | None = None
    resolved_query = location_name
    geocode_errors: list[str] = []
    for candidate in build_weather_location_candidates(location_name):
        try:
            geo = geocode_location(candidate, locale_code=locale)
            resolved_query = candidate
            break
        except Exception as error:
            geocode_errors.append(str(error))
    if geo is None:
        raise ValueError(geocode_errors[0] if geocode_errors else f"Nao encontrei a localidade {location_name}.")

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
    used_location_fallback = normalize_intent_text(resolved_query) != normalize_intent_text(location_name)

    if locale.startswith("en"):
        summary = (
            f"Right now in {city_label}, weather is {weather_label}, "
            f"temperature {current.get('temperature_2m')}C, feels like {current.get('apparent_temperature')}C "
            f"and wind at {current.get('wind_speed_10m')} km/h."
        )
        if used_location_fallback:
            summary = f"I used {city_label} as the closest weather reference for {location_name}. {summary}"
    elif locale.startswith("es"):
        summary = (
            f"Ahora en {city_label}, el clima esta {weather_label}, "
            f"temperatura de {current.get('temperature_2m')}C, sensacion de {current.get('apparent_temperature')}C "
            f"y viento de {current.get('wind_speed_10m')} km/h."
        )
        if used_location_fallback:
            summary = f"Use {city_label} como referencia climatica para {location_name}. {summary}"
    else:
        summary = (
            f"Agora em {city_label}, o tempo esta em {weather_label}, "
            f"com temperatura de {current.get('temperature_2m')}C, sensacao de {current.get('apparent_temperature')}C "
            f"e vento em {current.get('wind_speed_10m')} km/h."
        )
        if used_location_fallback:
            summary = f"Usei {city_label} como referencia de clima para {location_name}. {summary}"

    return {
        "location": city_label,
        "requested_location": location_name,
        "resolved_query": resolved_query,
        "used_location_fallback": used_location_fallback,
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

    music_payload = raw_context.get("music")
    if isinstance(music_payload, dict):
        context["music"] = {
            "active": bool(music_payload.get("active")),
            "is_playing": bool(music_payload.get("is_playing")),
            "has_previous": bool(music_payload.get("has_previous")),
            "video_id": clean_raw(music_payload.get("video_id")),
            "title": clean_text(music_payload.get("title")),
            "artist": clean_text(music_payload.get("artist")),
            "search_query": clean_text(music_payload.get("search_query")),
        }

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


def should_prefer_direct_personal_api(message: str) -> bool:
    # Evita uma busca enciclopedica antes de fontes mais especificas, como Jikan, TVMaze e Steam.
    normalized = normalize_intent_text(message)
    if not normalized:
        return False

    direct_terms = (
        "anime",
        "manga",
        "serie",
        "seriado",
        "episodio",
        "jogo",
        "game",
        "steam",
        "personagem",
        "marvel",
        "dc comics",
        "super heroi",
        "super-heroi",
        "cep",
        "ddd",
        "feriado",
        "qualidade do ar",
        "poluicao",
        "remedio",
        "medicamento",
        "dipirona",
        "paracetamol",
        "ibuprofeno",
        "dosagem",
        "dose",
    )
    if text_has_any(normalized, direct_terms):
        return True

    return bool(
        re.search(r"\d+(?:[,.]\d+)?\s*%\s*(?:de|do|da)\s*\d+(?:[,.]\d+)?", normalized)
        or re.search(r"(?:dividir|divide|rachar)\s+(?:a\s+)?(?:conta\s+)?", normalized)
    )


def build_runtime_context(
    message: str,
    client_context: dict[str, Any] | None = None,
    locale_code: str = "pt-BR",
) -> dict[str, Any]:
    normalized = normalize_intent_text(message)
    normalized_client_context = normalize_client_context(client_context)
    context: dict[str, Any] = {
        "knowledge_matches": search_knowledge_entries(message),
        "memory_matches": search_memory_entries(message),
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
        explicit_weather_location = extract_explicit_weather_location(message)
        weather_from_client = (
            None
            if explicit_weather_location
            else build_weather_from_client_context(normalized_client_context)
        )
        if weather_from_client:
            context["weather"] = weather_from_client
        else:
            try:
                context["weather"] = get_current_weather(
                    explicit_weather_location or extract_location_hint(message),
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

    internet_lookup = None if should_prefer_direct_personal_api(message) else run_internet_lookup(message, locale_code=locale_code)
    if internet_lookup:
        context["internet_lookup"] = internet_lookup

    return context


def format_runtime_context_for_prompt(runtime_context: dict[str, Any]) -> str:
    blocks: list[str] = []
    knowledge_context = format_knowledge_context(runtime_context.get("knowledge_matches", []))
    if knowledge_context:
        blocks.append(knowledge_context)

    memory_context = format_memory_context(runtime_context.get("memory_matches", []))
    if memory_context:
        blocks.append(memory_context)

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
        "Use esse contexto apenas quando ele realmente ajudar na resposta. "
        "Se o contexto local nao cobrir a pergunta, responda normalmente com conhecimento geral "
        "sem tratar a ausencia de contexto como erro."
    )


def is_weather_lookup_intent(message: str) -> bool:
    normalized = normalize_intent_text(message)
    return text_has_any(
        normalized,
        (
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
        ),
    )


def build_direct_news_response(
    message: str,
    runtime_context: dict[str, Any],
    locale_code: str,
) -> tuple[str, str, dict[str, Any] | None] | None:
    if not is_news_lookup_intent(message):
        return None

    lookup = runtime_context.get("internet_lookup")
    if not isinstance(lookup, dict):
        return (
            localized_text(
                locale_code,
                pt="Nao consegui consultar as noticias agora porque o conector externo nao retornou dados.",
                en="I could not fetch news right now because the external connector returned no data.",
                es="No pude consultar las noticias ahora porque el conector externo no devolvio datos.",
            ),
            "news_unavailable",
            None,
        )

    query = clean_text(lookup.get("query")) or AURA_NEWS_DEFAULT_QUERY
    if lookup.get("summary"):
        cache_note = ""
        if lookup.get("stale"):
            cache_note = localized_text(
                locale_code,
                pt=" Usei a consulta mais recente salva enquanto a fonte se recupera.",
                en=" I used the latest saved lookup while the source recovers.",
                es=" Use la consulta guardada mas reciente mientras la fuente se recupera.",
            )
        elif lookup.get("cached"):
            cache_note = localized_text(
                locale_code,
                pt=" Usei uma consulta recente para responder mais rápido.",
                en=" I used a recent lookup to answer faster.",
                es=" Use una consulta reciente para responder mas rapido.",
            )
        elif lookup.get("fallback_from"):
            cache_note = localized_text(
                locale_code,
                pt=" Consultei uma fonte pública alternativa para manter as manchetes atualizadas.",
                en=" I used an alternative public source to keep the headlines current.",
                es=" Consulte una fuente publica alternativa para mantener los titulares actualizados.",
            )
        normalized_query = normalize_intent_text(query)
        if normalized_query in {"brasil", "brazil"}:
            pt_intro = "Estas são as principais notícias do Brasil."
        elif normalized_query in {"mundo", "world", "internacional"}:
            pt_intro = "Estas são as principais notícias do mundo."
        elif normalized_query in {"sao paulo", "sao paulo sp"}:
            pt_intro = "Estas são as principais notícias de São Paulo."
        else:
            pt_intro = f"Estas são as principais notícias sobre {query}."
        intro = localized_text(
            locale_code,
            pt=f"{pt_intro}{cache_note}",
            en=f"Here are the main recent stories about {query}.{cache_note}",
            es=f"Estas son las principales noticias recientes sobre {query}.{cache_note}",
        )
        return f"{intro}\n{lookup['summary']}", "gdelt_news", None

    detail = sanitize_connector_error(
        lookup.get("error"),
        clean_text(lookup.get("connector_id")),
    )
    if is_external_rate_limit_error(detail):
        detail = localized_text(
            locale_code,
            pt="A fonte de noticias esta temporariamente limitada e ainda nao tenho cache para essa busca.",
            en="The news source is temporarily limited and I do not have a cache entry for this query yet.",
            es="La fuente de noticias esta temporalmente limitada y todavia no tengo cache para esta busqueda.",
        )
    message_text = localized_text(
        locale_code,
        pt=f"Nao consegui consultar noticias em tempo real sobre {query} agora. {detail}",
        en=f"I could not fetch real-time news about {query} right now. {detail}",
        es=f"No pude consultar noticias en tiempo real sobre {query} ahora. {detail}",
    )
    return message_text.strip(), "news_error", None


def build_direct_weather_response(
    message: str,
    runtime_context: dict[str, Any],
    locale_code: str,
) -> tuple[str, str, dict[str, Any] | None] | None:
    if not is_weather_lookup_intent(message):
        return None

    weather = runtime_context.get("weather")
    if isinstance(weather, dict) and weather.get("summary"):
        return str(weather["summary"]), "open_meteo", None

    weather_error = clean_text(runtime_context.get("weather_error"))
    if weather_error:
        location = extract_location_hint(message) or AURA_DEFAULT_LOCATION
        response_text = localized_text(
            locale_code,
            pt=f"Nao consegui consultar o clima em tempo real de {location} agora.",
            en=f"I could not fetch real-time weather for {location} right now.",
            es=f"No pude consultar el clima en tiempo real de {location} ahora.",
        )
        return f"{response_text} Detalhe: {weather_error}", "open_meteo_error", None

    return None


def build_direct_reference_response(
    message: str,
    runtime_context: dict[str, Any],
    locale_code: str,
) -> tuple[str, str, dict[str, Any] | None] | None:
    lookup = runtime_context.get("internet_lookup")
    if not isinstance(lookup, dict) or lookup.get("intent") != "reference":
        return None
    if not (
        text_has_any(normalize_intent_text(message), ("wikipedia", "wikipedia", "pesquise", "busque", "procure", "internet", "web"))
        or is_reference_lookup_intent(message)
    ):
        return None

    if lookup.get("summary"):
        title = clean_text(lookup.get("title") or lookup.get("query"))
        url = clean_text(lookup.get("url"))
        intro = localized_text(
            locale_code,
            pt=f"Segundo a Wikipedia, {title}:",
            en=f"According to Wikipedia, {title}:",
            es=f"Segun Wikipedia, {title}:",
        )
        link = f"\nFonte: {url}" if url else ""
        return f"{intro} {lookup['summary']}{link}", "wikipedia_search", None

    if lookup.get("error"):
        response_text = localized_text(
            locale_code,
            pt="Nao consegui consultar a Wikipedia agora.",
            en="I could not query Wikipedia right now.",
            es="No pude consultar Wikipedia ahora.",
        )
        return (
            f"{response_text} "
            f"{sanitize_connector_error(lookup.get('error'), clean_text(lookup.get('connector_id')))}",
            "wikipedia_error",
            None,
        )
    return None


def extract_cep_value(message: str) -> str:
    match = re.search(r"\b(\d{5})-?(\d{3})\b", message)
    return f"{match.group(1)}{match.group(2)}" if match else ""


def build_direct_cep_response(message: str, locale_code: str) -> tuple[str, str, dict[str, Any] | None] | None:
    cep = extract_cep_value(message)
    if not cep or "cep" not in normalize_intent_text(message):
        return None
    try:
        response = requests.get(f"https://brasilapi.com.br/api/cep/v2/{cep}", timeout=15)
        if not response.ok:
            raise RuntimeError(f"BrasilAPI CEP: {response.status_code}")
        payload = response.json()
        street = clean_text(payload.get("street"))
        neighborhood = clean_text(payload.get("neighborhood"))
        city = clean_text(payload.get("city"))
        state = clean_text(payload.get("state"))
        location = ", ".join(part for part in [street, neighborhood, city, state] if part)
        return f"O CEP {cep} fica em {location}.", "brasilapi_cep", None
    except Exception as error:
        return f"Nao consegui consultar esse CEP agora. {sanitize_connector_error(error, 'brasilapi_cep')}", "brasilapi_cep_error", None


def extract_ddd_value(message: str) -> str:
    match = re.search(r"\bddd\s*(\d{2})\b", normalize_intent_text(message))
    return match.group(1) if match else ""


def build_direct_ddd_response(message: str, locale_code: str) -> tuple[str, str, dict[str, Any] | None] | None:
    ddd = extract_ddd_value(message)
    if not ddd:
        return None
    try:
        response = requests.get(f"https://brasilapi.com.br/api/ddd/v1/{ddd}", timeout=15)
        if not response.ok:
            raise RuntimeError(f"BrasilAPI DDD: {response.status_code}")
        payload = response.json()
        state = clean_text(payload.get("state"))
        cities = [clean_text(city) for city in (payload.get("cities") or []) if clean_text(city)]
        preview = ", ".join(cities[:8])
        return f"O DDD {ddd} pertence a {state}. Algumas cidades: {preview}.", "brasilapi_ddd", None
    except Exception as error:
        return f"Nao consegui consultar esse DDD agora. {sanitize_connector_error(error, 'brasilapi_ddd')}", "brasilapi_ddd_error", None


def extract_holiday_year(message: str) -> int:
    match = re.search(r"\b(20\d{2})\b", message)
    if match:
        return int(match.group(1))
    return datetime.now().year


def build_direct_holiday_response(message: str, locale_code: str) -> tuple[str, str, dict[str, Any] | None] | None:
    normalized = normalize_intent_text(message)
    if not text_has_any(normalized, ("feriado", "feriados", "holiday", "holidays")):
        return None

    year = extract_holiday_year(message)
    try:
        response = requests.get(f"https://brasilapi.com.br/api/feriados/v1/{year}", timeout=15)
        if not response.ok:
            response = requests.get(f"https://date.nager.at/api/v3/PublicHolidays/{year}/BR", timeout=15)
        if not response.ok:
            raise RuntimeError(f"Holiday API: {response.status_code}")
        payload = response.json()
        holidays = payload if isinstance(payload, list) else []
        today = datetime.now().date().isoformat()
        upcoming = [
            item
            for item in holidays
            if isinstance(item, dict) and clean_text(item.get("date")) >= today
        ] or holidays
        lines = []
        for item in upcoming[:6]:
            if not isinstance(item, dict):
                continue
            name = clean_text(item.get("name") or item.get("localName"))
            date_value = clean_text(item.get("date"))
            if name and date_value:
                lines.append(f"- {date_value}: {name}")
        if not lines:
            return f"Nao encontrei feriados para {year}.", "holiday_lookup", None
        return f"Feriados no Brasil em {year}:\n" + "\n".join(lines), "holiday_lookup", None
    except Exception as error:
        return f"Nao consegui consultar feriados agora. {sanitize_connector_error(error, 'holiday_lookup')}", "holiday_lookup_error", None


def build_direct_air_quality_response(message: str, locale_code: str) -> tuple[str, str, dict[str, Any] | None] | None:
    normalized = normalize_intent_text(message)
    if not text_has_any(normalized, ("qualidade do ar", "poluicao", "poluicao do ar", "air quality")):
        return None

    location = extract_explicit_weather_location(message) or extract_location_hint(message)
    try:
        geo = geocode_location(location, locale_code=locale_code)
        response = requests.get(
            "https://air-quality-api.open-meteo.com/v1/air-quality",
            params={
                "latitude": geo["latitude"],
                "longitude": geo["longitude"],
                "current": "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,ozone,us_aqi",
                "timezone": "auto",
            },
            timeout=15,
        )
        if not response.ok:
            raise RuntimeError(f"Open-Meteo Air Quality: {response.status_code}")
        payload = response.json()
        current = payload.get("current", {}) if isinstance(payload, dict) else {}
        city_label = ", ".join(item for item in [geo.get("name"), geo.get("admin1"), geo.get("country")] if item)
        return (
            f"Qualidade do ar em {city_label}: AQI {current.get('us_aqi')}, "
            f"PM2.5 {current.get('pm2_5')} ug/m3 e PM10 {current.get('pm10')} ug/m3.",
            "open_meteo_air_quality",
            None,
        )
    except Exception as error:
        return f"Nao consegui consultar a qualidade do ar agora. {sanitize_connector_error(error, 'open_meteo_air_quality')}", "open_meteo_air_quality_error", None


def extract_after_terms(message: str, terms: tuple[str, ...]) -> str:
    cleaned = clean_text(message)
    normalized = normalize_intent_text(cleaned)
    for term in terms:
        normalized_term = normalize_intent_text(term)
        index = normalized.find(normalized_term)
        if index >= 0:
            candidate = cleaned[index + len(term):]
            candidate = re.sub(r"^(?:sobre|de|do|da|dos|das|o|a|um|uma|para|pra)\s+", "", candidate, flags=re.IGNORECASE)
            return clean_text(candidate).strip(" ?.!,:;")
    return ""


def build_movie_recommendation_response(message: str, locale_code: str) -> tuple[str, str, dict[str, Any] | None] | None:
    # Recomendacoes simples ficam locais para responder rapido mesmo sem chave de API de filmes.
    normalized = normalize_intent_text(message)
    if not text_has_any(normalized, ("filme", "movie")):
        return None
    if not text_has_any(normalized, ("indica", "indique", "recomenda", "recomende", "sugere", "sugira", "assistir", "ver")):
        return None

    if text_has_any(normalized, ("comedia romantica", "romance comedia", "romcom", "romantica")):
        picks = [
            ("Questao de Tempo", "romance leve, divertido e emocionante, com uma ideia de viagem no tempo bem humana"),
            ("10 Coisas que Eu Odeio em Voce", "classico adolescente espirituoso, rapido e muito carismatico"),
            ("Simplesmente Amor", "varias historias romanticas costuradas com humor e clima acolhedor"),
            ("Como Perder um Homem em 10 Dias", "comedia romantica direta, bem anos 2000, boa para ver sem peso"),
        ]
        intro = "Eu iria de comedia romantica leve. Minhas melhores apostas:"
    else:
        picks = [
            ("A Vida Secreta de Walter Mitty", "aventura leve, inspiradora e facil de gostar"),
            ("O Grande Hotel Budapeste", "comedia visual, estilosa e muito bem ritmada"),
            ("Questao de Tempo", "romance com humor e uma historia bem calorosa"),
        ]
        intro = "Posso te indicar estes filmes que costumam funcionar bem:"

    lines = [f"{index}. {title} - {reason}." for index, (title, reason) in enumerate(picks, start=1)]
    return f"{intro}\n" + "\n".join(lines), "movie_recommendation", None


def search_tvmaze_show(query: str) -> dict[str, Any] | None:
    response = requests.get(
        "https://api.tvmaze.com/search/shows",
        params={"q": query},
        timeout=15,
    )
    if not response.ok:
        raise RuntimeError(f"TVMaze: {response.status_code}")
    payload = response.json()
    if not isinstance(payload, list) or not payload:
        return None
    show = payload[0].get("show") if isinstance(payload[0], dict) else None
    return show if isinstance(show, dict) else None


def build_series_response(message: str, locale_code: str) -> tuple[str, str, dict[str, Any] | None] | None:
    normalized = normalize_intent_text(message)
    if not text_has_any(normalized, ("serie", "series", "seriado", "temporada", "episodio")):
        return None
    query = extract_after_terms(message, ("serie", "série", "seriado", "sobre", "me fale sobre", "me fala sobre"))
    if not query or normalize_intent_text(query) in {"serie", "series", "seriado"}:
        return None
    try:
        show = search_tvmaze_show(query)
        if not show:
            return None
        name = clean_text(show.get("name"))
        genres = ", ".join(show.get("genres") or [])
        status = clean_text(show.get("status"))
        premiered = clean_text(show.get("premiered"))
        summary = strip_html_tags(show.get("summary"))
        network = show.get("network") if isinstance(show.get("network"), dict) else show.get("webChannel")
        network_name = clean_text(network.get("name")) if isinstance(network, dict) else ""
        parts = [f"{name}"]
        if premiered:
            parts.append(f"estreou em {premiered}")
        if status:
            parts.append(f"status: {status}")
        if genres:
            parts.append(f"generos: {genres}")
        if network_name:
            parts.append(f"canal/plataforma: {network_name}")
        text = ". ".join(parts) + "."
        if summary:
            text = f"{text}\n{summary}"
        return text, "tvmaze_show", None
    except Exception as error:
        return f"Nao consegui consultar essa serie agora. {sanitize_connector_error(error, 'tvmaze')}", "tvmaze_error", None


def search_jikan(endpoint: str, query: str) -> dict[str, Any] | None:
    response = requests.get(
        f"https://api.jikan.moe/v4/{endpoint}",
        params={"q": query, "limit": 1},
        timeout=15,
    )
    if not response.ok:
        raise RuntimeError(f"Jikan: {response.status_code}")
    payload = response.json()
    data = payload.get("data") if isinstance(payload, dict) else None
    if not isinstance(data, list) or not data:
        return None
    return data[0] if isinstance(data[0], dict) else None


def build_anime_response(message: str, locale_code: str) -> tuple[str, str, dict[str, Any] | None] | None:
    normalized = normalize_intent_text(message)
    if not text_has_any(normalized, ("anime", "manga", "personagem de anime", "personagem do anime")):
        return None
    is_character = text_has_any(normalized, ("personagem", "character"))
    terms = ("personagem", "anime", "manga", "sobre", "me fale sobre", "me fala sobre")
    query = extract_after_terms(message, terms) or clean_reference_query(message)
    if not query:
        return None
    try:
        item = search_jikan("characters" if is_character else "anime", query)
        if not item:
            return None
        if is_character:
            name = clean_text(item.get("name"))
            about = strip_html_tags(item.get("about"))
            favorites = item.get("favorites")
            text = f"{name} e um personagem catalogado no MyAnimeList via Jikan."
            if favorites:
                text += f" Ele aparece com {favorites} favoritos na base."
            if about:
                text += f"\n{about[:900]}"
            return text, "jikan_character", None

        title = clean_text(item.get("title") or item.get("title_english") or item.get("title_japanese"))
        anime_type = clean_text(item.get("type"))
        episodes = item.get("episodes")
        status = clean_text(item.get("status"))
        score = item.get("score")
        synopsis = strip_html_tags(item.get("synopsis"))
        text = f"{title}"
        details = [part for part in [anime_type, f"{episodes} episodios" if episodes else "", status, f"nota {score}" if score else ""] if part]
        if details:
            text += " - " + ", ".join(details)
        text += "."
        if synopsis:
            text += f"\n{synopsis[:900]}"
        return text, "jikan_anime", None
    except Exception as error:
        return f"Nao consegui consultar anime/personagem agora. {sanitize_connector_error(error, 'jikan')}", "jikan_error", None


def search_steam_game(query: str) -> dict[str, Any] | None:
    search_response = requests.get(
        "https://store.steampowered.com/api/storesearch/",
        params={"term": query, "cc": "BR", "l": "portuguese"},
        timeout=15,
    )
    if not search_response.ok:
        raise RuntimeError(f"Steam search: {search_response.status_code}")
    search_payload = search_response.json()
    items = search_payload.get("items") if isinstance(search_payload, dict) else None
    if not isinstance(items, list) or not items:
        return None
    first = items[0] if isinstance(items[0], dict) else {}
    app_id = first.get("id")
    if not app_id:
        return first
    detail_response = requests.get(
        "https://store.steampowered.com/api/appdetails",
        params={"appids": app_id, "cc": "BR", "l": "portuguese"},
        timeout=15,
    )
    if not detail_response.ok:
        return first
    detail_payload = detail_response.json()
    app_payload = detail_payload.get(str(app_id)) if isinstance(detail_payload, dict) else None
    data = app_payload.get("data") if isinstance(app_payload, dict) and app_payload.get("success") else None
    if isinstance(data, dict):
        data.setdefault("appid", app_id)
        return data
    return first


def build_game_response(message: str, locale_code: str) -> tuple[str, str, dict[str, Any] | None] | None:
    normalized = normalize_intent_text(message)
    if not text_has_any(normalized, ("jogo", "game", "games", "steam", "lancamento de jogo", "lançamento de jogo")):
        return None
    query = extract_after_terms(message, ("jogo", "game", "steam", "sobre", "me fale sobre", "me fala sobre", "lancamento", "lançamento"))
    if not query:
        return None
    try:
        game = search_steam_game(query)
        if not game:
            return None
        name = clean_text(game.get("name"))
        description = strip_html_tags(game.get("short_description"))
        release = game.get("release_date") if isinstance(game.get("release_date"), dict) else {}
        release_text = clean_text(release.get("date")) if isinstance(release, dict) else ""
        coming_soon = bool(release.get("coming_soon")) if isinstance(release, dict) else False
        genres = ", ".join(clean_text(item.get("description")) for item in (game.get("genres") or []) if isinstance(item, dict) and clean_text(item.get("description")))
        price = game.get("price_overview") if isinstance(game.get("price_overview"), dict) else {}
        price_text = clean_text(price.get("final_formatted")) if isinstance(price, dict) else ""
        text = f"{name}"
        details = []
        if release_text:
            details.append(("lancamento previsto" if coming_soon else "lancado") + f": {release_text}")
        if genres:
            details.append(f"generos: {genres}")
        if price_text:
            details.append(f"preco na Steam: {price_text}")
        if details:
            text += " - " + "; ".join(details)
        text += "."
        if description:
            text += f"\n{description}"
        return text, "steam_store", None
    except Exception as error:
        return f"Nao consegui consultar esse jogo agora. {sanitize_connector_error(error, 'steam')}", "steam_error", None


def build_character_response(message: str, locale_code: str) -> tuple[str, str, dict[str, Any] | None] | None:
    normalized = normalize_intent_text(message)
    if not text_has_any(normalized, ("personagem", "marvel", "dc comics", "super heroi", "super-heroi")):
        return None
    if text_has_any(normalized, ("anime", "manga")):
        return build_anime_response(message, locale_code)
    query = clean_reference_query(message)
    if not query:
        return None
    if "marvel" in normalized and "marvel" not in normalize_intent_text(query):
        query = f"{query} Marvel"
    try:
        lookup = run_wikipedia_lookup(query, locale_code)
        if lookup and lookup.get("summary"):
            title = clean_text(lookup.get("title") or query)
            return f"{title}: {lookup['summary']}", "wikipedia_character", None
    except Exception:
        return None
    return None


def build_safe_medicine_response(message: str, locale_code: str) -> tuple[str, str, dict[str, Any] | None] | None:
    # Saude e medicamento exigem resposta conservadora: apoio de bula, sem dose personalizada inventada.
    normalized = normalize_intent_text(message)
    drug_terms = ("dipirona", "paracetamol", "ibuprofeno", "remedio", "medicamento")
    health_terms = ("dor de cabeca", "febre", "dor", "enxaqueca", "alergia")
    dose_terms = ("dosagem", "dose", "tomar", "quanto", "posso")
    has_drug = text_has_any(normalized, drug_terms)
    has_health_dose_question = text_has_any(normalized, health_terms) and text_has_any(normalized, dose_terms)
    if not (has_drug or has_health_dose_question):
        return None

    drug = "dipirona" if "dipirona" in normalized else "paracetamol" if "paracetamol" in normalized else "ibuprofeno" if "ibuprofeno" in normalized else "medicamento"
    concentration_match = re.search(r"(\d+(?:[,.]\d+)?)\s*(?:mg\s*/\s*ml|mg/ml|mg por ml|mg)", normalized)
    concentration = concentration_match.group(0) if concentration_match else ""

    label_note = ""
    if drug != "dipirona":
        try:
            response = requests.get(
                "https://dailymed.nlm.nih.gov/dailymed/services/v2/drugnames.json",
                params={"drug_name": drug},
                timeout=15,
            )
            if response.ok:
                label_note = " Encontrei referencia de bula no DailyMed, mas a dose ainda depende da apresentacao exata do produto."
        except Exception:
            label_note = ""

    if not concentration:
        return (
            f"Para {drug}, eu nao vou chutar dose sem a concentracao do frasco. Em medicamento liquido, a quantidade muda conforme mg/mL, mg por gota, idade, peso, doencas, alergias e outros remedios. Confira a bula do produto exato ou fale com um farmaceutico/medico. Se houver falta de ar, alergia, sonolencia intensa, dor muito forte, febre persistente ou piora rapida, procure atendimento.{label_note}",
            "medicine_safety",
            None,
        )

    return (
        f"Voce informou {concentration}, mas ainda assim eu nao devo definir uma dose personalizada por aqui. Use a posologia da bula desse frasco ou confirme com um profissional, porque gotas e mL variam por fabricante e concentracao. Posso te ajudar a interpretar a bula se voce me mandar exatamente o texto de posologia do rotulo.",
        "medicine_safety",
        None,
    )


def build_calculation_response(message: str, locale_code: str) -> tuple[str, str, dict[str, Any] | None] | None:
    normalized = normalize_intent_text(message)
    percent_match = re.search(r"(\d+(?:[,.]\d+)?)\s*%\s*(?:de|do|da)\s*(\d+(?:[,.]\d+)?)", normalized)
    if percent_match:
        percent = float(percent_match.group(1).replace(",", "."))
        base = float(percent_match.group(2).replace(",", "."))
        result = base * percent / 100
        return f"{percent:g}% de {base:g} e {result:g}.", "calculator", None

    split_match = re.search(r"(?:dividir|divide|rachar)\s+(?:a\s+)?(?:conta\s+)?(?:de\s+)?(\d+(?:[,.]\d+)?)\s+(?:por|para|entre)\s+(\d+)", normalized)
    if split_match:
        total = float(split_match.group(1).replace(",", "."))
        people = int(split_match.group(2))
        if people > 0:
            return f"Dividindo {total:g} por {people}, fica {total / people:.2f} para cada pessoa.", "calculator", None
    return None


def build_direct_personal_api_response(
    message: str,
    runtime_context: dict[str, Any],
    locale_code: str,
) -> tuple[str, str, dict[str, Any] | None] | None:
    for builder in (
        build_safe_medicine_response,
        build_calculation_response,
        build_movie_recommendation_response,
        build_anime_response,
        build_series_response,
        build_game_response,
        build_character_response,
        build_direct_cep_response,
        build_direct_ddd_response,
        build_direct_holiday_response,
        build_direct_air_quality_response,
    ):
        response = builder(message, locale_code)
        if response:
            return response
    return None


def build_direct_runtime_response(
    message: str,
    runtime_context: dict[str, Any],
    locale_code: str,
) -> tuple[str, str, dict[str, Any] | None] | None:
    # Dados em tempo real devem responder direto da fonte para evitar recusas do LLM.
    for builder in (
        build_direct_news_response,
        build_direct_weather_response,
        build_direct_personal_api_response,
        build_direct_reference_response,
    ):
        response = builder(message, runtime_context, locale_code)
        if response:
            return response
    return None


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
        "turnon": "turn_on",
        "turn_on": "turn_on",
        "ligar": "turn_on",
        "acender": "turn_on",
        "ativar": "turn_on",
        "turnoff": "turn_off",
        "turn_off": "turn_off",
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


def build_home_assistant_not_configured_response() -> dict[str, Any]:
    return {
        "success": False,
        "configured": False,
        "mode": "not_configured",
        "error": "Home Assistant nao configurado. Defina HOME_ASSISTANT_URL e HOME_ASSISTANT_TOKEN.",
    }


def summarize_home_assistant_light(state: dict[str, Any]) -> dict[str, Any]:
    attributes = state.get("attributes") if isinstance(state.get("attributes"), dict) else {}
    entity_id = str(state.get("entity_id") or "").strip()
    brightness = attributes.get("brightness")
    brightness_pct = None
    if isinstance(brightness, (int, float)):
        brightness_pct = max(0, min(round((brightness / 255) * 100), 100))
    return {
        "entity_id": entity_id,
        "name": str(attributes.get("friendly_name") or entity_id or "Lampada").strip(),
        "state": str(state.get("state") or "unknown").strip(),
        "brightness": brightness,
        "brightness_pct": brightness_pct,
        "supported_color_modes": attributes.get("supported_color_modes") or [],
        "color_mode": attributes.get("color_mode"),
        "rgb_color": attributes.get("rgb_color"),
        "effect": attributes.get("effect"),
        "effect_list": attributes.get("effect_list") or [],
        "attributes": {
            "friendly_name": attributes.get("friendly_name"),
            "supported_color_modes": attributes.get("supported_color_modes") or [],
            "color_mode": attributes.get("color_mode"),
            "brightness": brightness,
        },
    }


def fetch_home_assistant_state(entity_id: str) -> dict[str, Any]:
    if not home_assistant_enabled():
        raise ValueError("Home Assistant nao configurado no ambiente.")
    clean_entity_id = str(entity_id or "").strip().lower()
    if not clean_entity_id.startswith("light."):
        raise ValueError("A entidade precisa comecar com light.")
    response = requests.get(
        f"{HOME_ASSISTANT_URL}/api/states/{clean_entity_id}",
        headers=get_home_assistant_headers(),
        timeout=15,
        verify=HOME_ASSISTANT_VERIFY_SSL,
    )
    if response.status_code == 404:
        raise ValueError(f"Entidade nao encontrada no Home Assistant: {clean_entity_id}")
    if not response.ok:
        raise RuntimeError(
            f"Erro Home Assistant ao consultar {clean_entity_id}: {response.status_code} {response.text}"
        )
    return response.json()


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
    color_hex: str = "",
    rgb_color: list[int] | None = None,
    color_temperature_kelvin: int | None = None,
    effect: str = "",
    mode: str = "",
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
    if color_hex:
        state["color_hex"] = color_hex
    if rgb_color is not None:
        state["rgb_color"] = rgb_color
    if color_temperature_kelvin is not None:
        state["color_temperature_kelvin"] = max(2700, min(int(color_temperature_kelvin), 6500))
    if effect:
        state["effect"] = effect
    if mode:
        state["mode"] = mode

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
    color_hex: str = "",
    rgb_color: list[int] | None = None,
    color_temperature_kelvin: int | None = None,
    effect: str = "",
    mode: str = "",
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
            color_hex=color_hex,
            rgb_color=rgb_color,
            color_temperature_kelvin=color_temperature_kelvin,
            effect=effect,
            mode=mode,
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
    if domain == "light" and normalized_action == "turn_on":
        normalized_mode = str(mode or "").strip().lower()
        if rgb_color is not None and normalized_mode != "white":
            payload["rgb_color"] = [max(0, min(int(value), 255)) for value in rgb_color[:3]]
        if color_temperature_kelvin is not None and normalized_mode in {"", "white"}:
            payload["color_temp_kelvin"] = max(2700, min(int(color_temperature_kelvin), 6500))
        if effect:
            payload["effect"] = effect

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
    get_current_weather,
    get_current_time_for_location,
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
    internet_lookup = runtime_context.get("internet_lookup")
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

    if isinstance(internet_lookup, dict) and internet_lookup.get("intent") == "news":
        if internet_lookup.get("summary"):
            return f"Encontrei estas noticias recentes sobre {internet_lookup.get('query') or AURA_NEWS_DEFAULT_QUERY}:\n{internet_lookup['summary']}"
        if internet_lookup.get("error"):
            return (
                f"Nao consegui consultar noticias em tempo real sobre {internet_lookup.get('query') or AURA_NEWS_DEFAULT_QUERY} agora. "
                f"Detalhe: {internet_lookup.get('error')}"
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


def ask_groq(
    message: str,
    history: list[dict[str, str]],
    payload: dict[str, Any],
    system_prompt: str = SYSTEM_PROMPT,
) -> str:
    client = get_groq_client()
    model = str(payload.get("model") or payload.get("groqModel") or GROQ_MODEL).strip()
    instructions = str(payload.get("instructions") or system_prompt).strip()
    max_completion_tokens = int(
        payload.get("maxCompletionTokens") or GROQ_MAX_COMPLETION_TOKENS
    )
    temperature = float(payload.get("temperature") or GROQ_TEMPERATURE)

    response = client.chat.completions.create(
        model=model,
        messages=build_llama_messages(message, history, instructions),
        temperature=temperature,
        max_completion_tokens=max_completion_tokens,
    )
    choices = getattr(response, "choices", None) or []
    if choices:
        message_content = getattr(choices[0].message, "content", "")
        response_text = normalize_chat_completion_content(message_content)
        if response_text:
            return response_text
    return "Desculpe, nao consegui gerar uma resposta agora."


def runtime_context_has_verified_data(runtime_context: dict[str, Any]) -> bool:
    internet_lookup = runtime_context.get("internet_lookup")
    return bool(
        runtime_context.get("weather")
        or runtime_context.get("time")
        or (
            isinstance(internet_lookup, dict)
            and internet_lookup.get("summary")
        )
    )


def provider_response_is_unhelpful(response_text: str, runtime_context: dict[str, Any]) -> bool:
    normalized = normalize_intent_text(response_text)
    if not normalized:
        return True
    if not runtime_context_has_verified_data(runtime_context):
        return False
    refusal_terms = (
        "nao consigo",
        "nao tenho acesso",
        "nao posso acessar",
        "nao consigo te dar",
        "verifique em um site",
        "site de noticias",
        "aplicativo de noticias",
        "i cannot access",
        "i can't access",
        "i do not have access",
        "check a news site",
        "no puedo acceder",
        "no tengo acceso",
    )
    return text_has_any(normalized, refusal_terms)


def ask_chat_provider(
    provider: str,
    user_message: str,
    effective_message: str,
    history: list[dict[str, str]],
    payload: dict[str, Any],
    system_prompt: str,
    runtime_context: dict[str, Any],
) -> str:
    if provider == "gemini":
        response_text = ask_gemini(effective_message, history, system_prompt=system_prompt)
    elif provider == "openai":
        response_text = ask_openai(effective_message, history, payload, system_prompt=system_prompt)
    elif provider == "llama":
        response_text = ask_llama(effective_message, history, payload, system_prompt=system_prompt)
    elif provider == "groq":
        response_text = ask_groq(effective_message, history, payload, system_prompt=system_prompt)
    elif provider == "local":
        response_text = build_local_aura_fallback_response(user_message, history, runtime_context)
    else:
        raise ValueError(f"Provider invalido: {provider}")

    if provider != "local" and provider_response_is_unhelpful(response_text, runtime_context):
        raise RuntimeError(f"Resposta inutil do provider {provider}.")
    return response_text


def generate_with_provider_order(
    requested_provider: str,
    user_message: str,
    effective_message: str,
    history: list[dict[str, str]],
    payload: dict[str, Any],
    system_prompt: str,
    runtime_context: dict[str, Any],
) -> tuple[str, str]:
    errors: list[str] = []
    for provider in resolve_chat_provider_order(requested_provider):
        try:
            response_text = ask_chat_provider(
                provider,
                user_message,
                effective_message,
                history,
                payload,
                system_prompt,
                runtime_context,
            )
            provider_used = provider if provider == requested_provider else f"{provider}_fallback"
            return response_text, provider_used
        except Exception as error:
            errors.append(f"{provider}: {clean_text(error)}")
            print(f"Falha no provider {provider}: {error}")

    fallback_text = build_local_aura_fallback_response(user_message, history, runtime_context)
    if fallback_text:
        return fallback_text, "local_fallback"
    raise RuntimeError("Nenhum provider de chat respondeu. " + " | ".join(errors))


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


def get_groq_client() -> Any:
    if not GROQ_API_KEY:
        raise ValueError("GROQ_API_KEY nao definido no ambiente.")
    if Groq is None:
        detail = clean_text(GROQ_IMPORT_ERROR) or "modulo groq nao encontrado."
        raise ValueError(f"SDK do Groq indisponivel no ambiente atual: {detail}")
    return Groq(api_key=GROQ_API_KEY)


def get_gemini_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY", "").strip() or os.getenv("GOOGLE_API_KEY", "").strip()
    if not api_key:
        raise ValueError("GEMINI_API_KEY nao definido no ambiente.")
    return genai.Client(api_key=api_key)


def infer_audio_mime_type(uploaded_file: Any) -> str:
    mime_type = str(getattr(uploaded_file, "mimetype", "") or "").strip().lower()
    # O app Flutter envia o arquivo sem tipo (application/octet-stream), que o Gemini recusa.
    # Nesse caso o tipo e deduzido pela extensao do arquivo.
    if mime_type.startswith(("audio/", "video/")):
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
        ".m4a": "audio/mp4",
        ".mp4": "audio/mp4",
        ".3gp": "audio/3gpp",
        ".opus": "audio/ogg",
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
    if is_music_next_request_candidate(message, client_context):
        response_text = build_music_next_response_text(response_locale, client_context)
        return (
            response_text,
            "music_next" if client_has_active_music(client_context) else "music_next_unavailable",
            build_music_control_payload("next") if client_has_active_music(client_context) else None,
        )

    if is_music_previous_request_candidate(message, client_context):
        response_text = build_music_previous_response_text(response_locale, client_context)
        return (
            response_text,
            "music_previous" if client_has_active_music(client_context) and client_has_previous_music(client_context) else "music_previous_unavailable",
            build_music_control_payload("previous")
            if client_has_active_music(client_context) and client_has_previous_music(client_context)
            else None,
        )

    if is_music_stop_request_candidate(message):
        return (
            build_music_stop_response_text(response_locale),
            "music_stop",
            build_music_stop_payload(),
        )

    memory_result = handle_memory_capture(message, response_locale)
    if memory_result:
        return memory_result

    direct_response = build_direct_runtime_response(message, runtime_context, response_locale)
    if direct_response:
        return direct_response

    effective_message = build_augmented_message(message, runtime_context)
    music_result = resolve_music_playback(message, history, locale_code=response_locale)
    if music_result and music_result.get("handled"):
        return (
            str(music_result.get("response_text") or ""),
            str(music_result.get("provider_used") or "music"),
            music_result.get("music") if isinstance(music_result.get("music"), dict) else None,
        )

    response_text, provider_used = generate_with_provider_order(
        provider,
        message,
        effective_message,
        history,
        payload,
        effective_system_prompt,
        runtime_context,
    )
    return response_text, provider_used, None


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
    memory_entries = load_memory_entries()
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
                "/api/ai/chat",
                "/api/smart-home/lights/control",
                "/api/home/light",
                "/api/brain/status",
                "/api/brain/knowledge",
                "/api/brain/memory",
                "/api/brain/connectors",
                "/api/brain/connectors/invoke",
            ],
            "features": {
                "gemini": gemini_enabled(),
                "groq": groq_enabled(),
                "openai": openai_enabled(),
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
                "youtube_related_search": YOUTUBE_RELATED_SEARCH_ENABLED,
                "music_search": music_search_configured(),
            },
            "provider_order": resolve_chat_provider_order(DEFAULT_PROVIDER),
            "brain": {
                "knowledge_count": len(knowledge_entries),
                "memory_count": len(memory_entries),
                "connector_count": len(connectors),
                "enabled_connector_count": sum(1 for connector in connectors if connector.get("enabled")),
            },
        }
    )


def parse_optional_int(value: Any, minimum: int, maximum: int) -> int | None:
    if value is None or value == "":
        return None
    try:
        return max(minimum, min(int(value), maximum))
    except (TypeError, ValueError):
        return None


def parse_rgb_color(value: Any, color_hex: str = "") -> list[int] | None:
    if isinstance(value, list) and len(value) >= 3:
        parsed: list[int] = []
        for channel in value[:3]:
            try:
                parsed.append(max(0, min(int(channel), 255)))
            except (TypeError, ValueError):
                return None
        return parsed

    cleaned = str(color_hex or "").strip().lstrip("#")
    if len(cleaned) == 6 and re.fullmatch(r"[0-9a-fA-F]{6}", cleaned):
        return [
            int(cleaned[0:2], 16),
            int(cleaned[2:4], 16),
            int(cleaned[4:6], 16),
        ]
    return None


def infer_light_actions(message: str, answer: str = "") -> list[dict[str, Any]]:
    text = normalize_intent_text(f"{message} {answer}")
    if not text_has_any(text, ("luz", "lampada", "iluminacao", "light")):
        return []
    color_map = {
        "azul": ("blue", [0, 110, 255]),
        "blue": ("blue", [0, 110, 255]),
        "vermelho": ("red", [255, 23, 23]),
        "red": ("red", [255, 23, 23]),
        "verde": ("green", [0, 240, 24]),
        "green": ("green", [0, 240, 24]),
        "roxo": ("purple", [168, 85, 247]),
        "purple": ("purple", [168, 85, 247]),
        "ciano": ("cyan", [21, 230, 230]),
        "cyan": ("cyan", [21, 230, 230]),
        "branco": ("white", [255, 255, 255]),
        "white": ("white", [255, 255, 255]),
        "ambar": ("amber", [255, 176, 0]),
        "amarelo": ("yellow", [255, 255, 0]),
    }
    selected_color = ""
    selected_rgb: list[int] | None = None
    for token, color_data in color_map.items():
        if token in text:
            selected_color, selected_rgb = color_data
            break

    brightness = None
    brightness_match = re.search(r"(\d{1,3})\s*%", text)
    if brightness_match:
        brightness = max(0, min(int(brightness_match.group(1)), 100))

    if selected_color or brightness is not None or text_has_any(text, ("lig", "acend", "deslig", "apag")):
        return [
            {
                "type": "light_set",
                "target": "ecomind",
                "color": selected_color,
                "rgb": selected_rgb,
                "brightness": brightness,
                "power": not text_has_any(text, ("deslig", "apag")),
            }
        ]
    return []


@app.post("/api/ai/chat")
def api_ai_chat() -> ResponseReturnValue:
    payload = request.get_json(silent=True) or {}
    if not isinstance(payload, dict):
        return jsonify({"success": False, "error": "Payload invalido."}), 400
    message = clean_text(payload.get("message"))
    provider = str(payload.get("provider") or DEFAULT_PROVIDER).strip().lower()
    history = normalize_history(payload.get("history", []))
    if not message:
        return jsonify({"success": False, "error": "message e obrigatorio."}), 400
    if provider not in {"gemini", "openai", "llama", "groq", "local"}:
        return jsonify({"success": False, "error": "Provider invalido."}), 400

    try:
        if provider == "groq":
            answer = ask_groq(message, history, payload)
            provider_used = "groq"
        else:
            answer, provider_used, _music_payload = generate_response(
                provider,
                message,
                history,
                payload,
                client_context=normalize_client_context(payload.get("client_context")),
            )
        return jsonify(
            {
                "success": True,
                "provider": provider_used,
                "answer": answer,
                "actions": infer_light_actions(message, answer),
            }
        )
    except Exception as error:
        return jsonify({"success": False, "error": str(error)}), 500


@app.get("/api/smart-home/lights/discover")
def api_smart_home_lights_discover() -> ResponseReturnValue:
    if not home_assistant_enabled():
        return jsonify(build_home_assistant_not_configured_response()), 503
    try:
        response = requests.get(
            f"{HOME_ASSISTANT_URL}/api/states",
            headers=get_home_assistant_headers(),
            timeout=20,
            verify=HOME_ASSISTANT_VERIFY_SSL,
        )
        if not response.ok:
            return (
                jsonify(
                    {
                        "success": False,
                        "configured": True,
                        "error": f"Erro Home Assistant: {response.status_code} {response.text}",
                    }
                ),
                502,
            )
        states = response.json()
        if not isinstance(states, list):
            return jsonify({"success": False, "configured": True, "error": "Resposta invalida do Home Assistant."}), 502
        lights = [
            summarize_home_assistant_light(item)
            for item in states
            if isinstance(item, dict)
            and str(item.get("entity_id") or "").strip().lower().startswith("light.")
        ]
        lights.sort(key=lambda item: item["name"].lower())
        return jsonify({"success": True, "configured": True, "lights": lights})
    except Exception as error:
        print(f"Erro no /api/smart-home/lights/discover: {error}")
        return jsonify({"success": False, "configured": True, "error": str(error)}), 502


@app.post("/api/smart-home/lights/status")
def api_smart_home_lights_status() -> ResponseReturnValue:
    payload = request.get_json(silent=True) or {}
    if not isinstance(payload, dict):
        return jsonify({"success": False, "error": "Payload invalido."}), 400
    if not home_assistant_enabled():
        return jsonify(build_home_assistant_not_configured_response()), 503
    entity_id = str(payload.get("entity_id") or "").strip()
    try:
        state = fetch_home_assistant_state(entity_id)
        return jsonify(
            {
                "success": True,
                "configured": True,
                "light": summarize_home_assistant_light(state),
            }
        )
    except ValueError as error:
        return jsonify({"success": False, "configured": True, "error": str(error)}), 400
    except Exception as error:
        print(f"Erro no /api/smart-home/lights/status: {error}")
        return jsonify({"success": False, "configured": True, "error": str(error)}), 502


@app.post("/api/smart-home/lights/control")
def api_smart_home_lights_control() -> ResponseReturnValue:
    payload = request.get_json(silent=True) or {}
    if not isinstance(payload, dict):
        return jsonify({"success": False, "error": "Payload invalido."}), 400
    if not home_assistant_enabled():
        return jsonify(build_home_assistant_not_configured_response()), 503

    device = clean_text(payload.get("device")) or "lampada"
    room = clean_text(payload.get("room"))
    entity_id = str(payload.get("entity_id") or "").strip()
    action = str(payload.get("action") or "").strip() or "status"
    color_hex = clean_text(payload.get("color_hex"))
    brightness_pct = parse_optional_int(payload.get("brightness_pct"), 0, 100)
    color_temperature_kelvin = parse_optional_int(
        payload.get("color_temperature_kelvin"),
        2700,
        6500,
    )
    rgb_color = parse_rgb_color(payload.get("rgb_color"), color_hex)
    effect = clean_text(payload.get("effect"))
    mode = clean_text(payload.get("mode"))

    try:
        result = control_home_assistant_device(
            device=device,
            action=action,
            room=room,
            explicit_entity_id=entity_id,
            brightness_pct=brightness_pct,
            color_hex=color_hex,
            rgb_color=rgb_color,
            color_temperature_kelvin=color_temperature_kelvin,
            effect=effect,
            mode=mode,
        )
        return jsonify({"success": True, **result})
    except ValueError as error:
        return jsonify({"success": False, "error": str(error)}), 400
    except Exception as error:
        print(f"Erro no /api/smart-home/lights/control: {error}")
        return jsonify({"success": False, "error": str(error)}), 502


@app.post("/api/home/light")
def api_home_light() -> ResponseReturnValue:
    payload = request.get_json(silent=True) or {}
    if not isinstance(payload, dict):
        return jsonify({"success": False, "error": "Payload invalido."}), 400

    power = payload.get("power")
    action = "turn_on" if power is not False else "turn_off"
    brightness = parse_optional_int(
        payload.get("brightness") or payload.get("brightness_pct"),
        0,
        100,
    )
    rgb = parse_rgb_color(payload.get("rgb") or payload.get("rgb_color"))
    entity_id = str(
        payload.get("entity_id") or HOME_ASSISTANT_LIGHT_ENTITY or "light.smart_lampada_wifi"
    ).strip()

    try:
        result = control_home_assistant_device(
            device="Smart Lampada Wi-Fi",
            action=action,
            explicit_entity_id=entity_id,
            brightness_pct=brightness,
            rgb_color=rgb,
            mode="color" if rgb is not None else "white",
        )
        return jsonify({"success": True, **result})
    except Exception as error:
        return jsonify({"success": False, "error": str(error)}), 502


@app.get("/api/brain/status")
def brain_status() -> ResponseReturnValue:
    entries = load_knowledge_entries()
    memory_entries = load_memory_entries()
    connector_summary = connector_training_summary()
    return jsonify(
        {
            "success": True,
            "knowledge_file": str(AURA_KNOWLEDGE_FILE),
            "memory_file": str(AURA_MEMORY_FILE),
            "connector_file": str(AURA_API_CONNECTORS_FILE),
            "knowledge_count": len(entries),
            "memory_count": len(memory_entries),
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


@app.get("/api/brain/memory")
def list_memory_entries() -> ResponseReturnValue:
    return jsonify({"success": True, "entries": load_memory_entries()})


@app.post("/api/brain/memory")
def create_memory_entry() -> ResponseReturnValue:
    payload = request.get_json(silent=True) or {}
    content = clean_text(payload.get("content"))
    title = clean_text(payload.get("title"))
    kind = normalize_memory_kind(payload.get("kind"))
    tags = split_csv_values(payload.get("tags", "")) if isinstance(payload.get("tags"), str) else [
        clean_text(tag) for tag in (payload.get("tags") or []) if clean_text(tag)
    ]

    if not content:
        return jsonify({"success": False, "error": "content e obrigatorio."}), 400

    entry = build_memory_entry(
        content=content,
        kind=kind,
        title=title,
        tags=tags,
        source=clean_text(payload.get("source")) or "manual_api",
    )
    saved = upsert_memory_entry(entry)
    return jsonify({"success": True, "entry": saved}), 201


@app.delete("/api/brain/memory/<memory_id>")
def delete_memory_entry(memory_id: str) -> ResponseReturnValue:
    normalized_id = clean_text(memory_id)
    entries = load_memory_entries()
    next_entries = [entry for entry in entries if clean_raw(entry.get("id")) != normalized_id]
    if len(next_entries) == len(entries):
        return jsonify({"success": False, "error": "Memoria nao encontrada."}), 404

    save_memory_entries(next_entries)
    return jsonify({"success": True, "deleted_id": normalized_id})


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
        "intent": clean_text(payload.get("intent")) or "reference",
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
        login_url = build_absolute_backend_url("/api/music/spotify/login")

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
    current_video_id = clean_raw(payload.get("video_id"))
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


MUSIC_AUDIO_MODE = os.getenv("MUSIC_AUDIO_MODE", "proxy").strip().lower()
MUSIC_AUDIO_PROXY_HEADERS = ("Content-Type", "Content-Length", "Content-Range", "Accept-Ranges", "Last-Modified", "ETag")


YOUTUBE_AUDIO_CHUNK_BYTES = 1024 * 1024  # o YouTube recusa (403) pedidos grandes ou "bytes=0-"
AUDIO_RANGE_PATTERN = re.compile(r"^bytes=(\d*)-(\d*)$")


def fetch_youtube_audio_range(stream_url: str, start: int, end: int) -> requests.Response:
    return requests.get(
        stream_url,
        headers={"User-Agent": "Mozilla/5.0", "Accept": "*/*", "Range": f"bytes={start}-{end}"},
        stream=True,
        timeout=(10, 60),
    )


def parse_total_size(content_range: str) -> int:
    total = str(content_range or "").rsplit("/", 1)[-1].strip()
    return int(total) if total.isdigit() else 0


def proxy_youtube_audio_stream(video_id: str, stream_url: str) -> Response:
    # Repassa o audio em pedacos de 1 MB, atendendo o Range pedido pelo player
    # (navegador ou ExoPlayer), como se fosse um arquivo comum.
    client_range = clean_raw(request.headers.get("Range"))
    match = AUDIO_RANGE_PATTERN.match(client_range) if client_range else None
    if client_range and not match:
        client_range = ""
    requested_start = match.group(1) if match else ""
    requested_end = match.group(2) if match else ""
    suffix_length = int(requested_end) if match and not requested_start and requested_end else 0

    start = int(requested_start) if requested_start else 0
    first_end = start + YOUTUBE_AUDIO_CHUNK_BYTES - 1
    if requested_end and requested_start:
        first_end = min(first_end, int(requested_end))
    if suffix_length:
        first_end = 0  # so para descobrir o tamanho total

    first = fetch_youtube_audio_range(stream_url, start, first_end)
    if first.status_code in {403, 410}:
        # Link expirado ou recusado: resolve de novo uma unica vez.
        first.close()
        stream_url = resolve_youtube_audio_stream_url(video_id, force_refresh=True)
        first = fetch_youtube_audio_range(stream_url, start, first_end)

    if first.status_code == 416:
        first.close()
        return Response(status=416)
    if first.status_code >= 400:
        status = first.status_code
        first.close()
        with MUSIC_AUDIO_LOCK:
            YOUTUBE_AUDIO_STREAM_CACHE.pop(video_id, None)
        raise RuntimeError(f"YouTube recusou o audio (HTTP {status}).")

    total = parse_total_size(first.headers.get("Content-Range")) or int(first.headers.get("Content-Length") or 0)
    if suffix_length and total:
        first.close()
        start = max(0, total - suffix_length)
        first = None
    end = total - 1 if total else first_end
    if requested_end and requested_start:
        end = min(end, int(requested_end))
    content_type = (first.headers.get("Content-Type") if first is not None else "") or "audio/mp4"

    def generate() -> Any:
        position = start
        current = first
        try:
            while position <= end:
                if current is None:
                    chunk_end = min(position + YOUTUBE_AUDIO_CHUNK_BYTES - 1, end)
                    current = fetch_youtube_audio_range(stream_url, position, chunk_end)
                    if current.status_code >= 400:
                        break
                received = 0
                for chunk in current.iter_content(chunk_size=64 * 1024):
                    if not chunk:
                        continue
                    chunk = chunk[: end - position + 1]
                    received += len(chunk)
                    position += len(chunk)
                    yield chunk
                    if position > end:
                        break
                current.close()
                current = None
                if received == 0:
                    break
        finally:
            if current is not None:
                current.close()

    response = Response(generate(), status=206 if client_range else 200, direct_passthrough=True)
    response.headers["Content-Type"] = content_type
    response.headers["Accept-Ranges"] = "bytes"
    if total:
        response.headers["Content-Length"] = str(end - start + 1)
        if client_range:
            response.headers["Content-Range"] = f"bytes {start}-{end}/{total}"
    return response


@app.get("/api/music/audio/<video_id>")
def music_audio_stream(video_id: str) -> ResponseReturnValue:
    normalized_id = clean_raw(video_id)
    if not is_valid_youtube_video_id(normalized_id):
        return jsonify({"success": False, "error": "video_id invalido."}), 400

    try:
        force_refresh = clean_text(request.args.get("refresh")).lower() in {
            "1",
            "true",
            "yes",
        }
        stream_url = resolve_youtube_audio_stream_url(
            normalized_id,
            force_refresh=force_refresh,
        )
        if MUSIC_AUDIO_MODE == "redirect":
            response = redirect(stream_url, code=302)
        else:
            # O link do YouTube so funciona no IP de quem o gerou (este servidor).
            # Por isso o backend repassa o audio, em vez de redirecionar o player.
            response = proxy_youtube_audio_stream(normalized_id, stream_url)
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
        return response
    except Exception as error:
        return (
            jsonify(
                {
                    "success": False,
                    "error": clean_text(error) or "Nao foi possivel resolver o audio agora.",
                    "video_id": normalized_id,
                    "youtube_url": f"https://www.youtube.com/watch?v={normalized_id}",
                }
            ),
            502,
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

        if provider not in {"gemini", "openai", "llama", "groq"}:
            return (
                jsonify({"success": False, "error": "Provider invalido. Use gemini, groq, llama ou openai."}),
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

        text = build_spoken_news_text(text, locale_code=locale_code)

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
        # Mais threads: cada musica tocando mantem uma conexao aberta (proxy de audio).
        waitress_serve(app, host="0.0.0.0", port=PORT, threads=int(os.getenv("WAITRESS_THREADS", "16")))
    else:
        print("waitress nao encontrado. Instale waitress para remover o warning do servidor Flask.")
        app.run(host="0.0.0.0", port=PORT, debug=False)






