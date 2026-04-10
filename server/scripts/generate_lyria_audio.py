import argparse
import mimetypes
import os
import sys

from google import genai
from google.genai import types


DEFAULT_MODEL = "lyria-3-pro-preview"
DEFAULT_PROMPT = "Crie uma trilha curta, eterea e futurista para um produto de voz premium."


def save_binary_file(file_name: str, data: bytes) -> None:
    with open(file_name, "wb") as file_handle:
        file_handle.write(data)
    print(f"Arquivo salvo em: {file_name}")


def build_prompt(cli_prompt: str | None) -> str:
    prompt = (cli_prompt or os.environ.get("GEMINI_LYRIA_PROMPT") or DEFAULT_PROMPT).strip()
    if not prompt:
        raise ValueError("Forneca um prompt com --prompt ou GEMINI_LYRIA_PROMPT.")
    return prompt


def extract_parts(chunk: object) -> list[object]:
    direct_parts = getattr(chunk, "parts", None)
    if direct_parts:
        return list(direct_parts)

    candidates = getattr(chunk, "candidates", None) or []
    extracted_parts: list[object] = []
    for candidate in candidates:
        content = getattr(candidate, "content", None)
        parts = getattr(content, "parts", None) or []
        extracted_parts.extend(parts)
    return extracted_parts


def generate(prompt: str, model: str, output_prefix: str) -> None:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise ValueError("GEMINI_API_KEY nao definido no ambiente.")

    client = genai.Client(api_key=api_key)

    contents = [
        types.Content(
            role="user",
            parts=[types.Part.from_text(text=prompt)],
        ),
    ]

    generate_content_config = types.GenerateContentConfig(
        response_modalities=["AUDIO"],
    )

    file_index = 0
    for chunk in client.models.generate_content_stream(
        model=model,
        contents=contents,
        config=generate_content_config,
    ):
        parts = extract_parts(chunk)
        if not parts:
            text = getattr(chunk, "text", None)
            if text:
                print(text)
            continue

        for part in parts:
            inline_data = getattr(part, "inline_data", None)
            data_buffer = getattr(inline_data, "data", None) if inline_data else None
            mime_type = getattr(inline_data, "mime_type", None) if inline_data else None

            if inline_data and data_buffer:
                file_extension = mimetypes.guess_extension(mime_type or "") or ".bin"
                file_name = f"{output_prefix}_{file_index}{file_extension}"
                file_index += 1
                save_binary_file(file_name, data_buffer)
            else:
                text = getattr(part, "text", None)
                if text:
                    print(text)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Gera audio com Lyria via Google GenAI.",
    )
    parser.add_argument("--prompt", help="Prompt do audio.")
    parser.add_argument(
        "--model",
        default=os.environ.get("GEMINI_LYRIA_MODEL", DEFAULT_MODEL),
        help=f"Modelo a usar. Padrao: {DEFAULT_MODEL}",
    )
    parser.add_argument(
        "--output-prefix",
        default=os.environ.get("GEMINI_LYRIA_OUTPUT_PREFIX", "lyria_audio"),
        help="Prefixo do arquivo de saida.",
    )
    args = parser.parse_args()

    try:
        prompt = build_prompt(args.prompt)
        generate(prompt=prompt, model=args.model, output_prefix=args.output_prefix)
        return 0
    except KeyboardInterrupt:
        print("\nExecucao cancelada pelo usuario.", file=sys.stderr)
        return 130
    except Exception as error:
        print(f"Erro ao executar Lyria: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
