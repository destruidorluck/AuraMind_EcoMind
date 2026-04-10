import argparse
import os
import sys

from google import genai
from google.genai import types


DEFAULT_MODEL = "gemini-robotics-er-1.5-preview"
DEFAULT_PROMPT = "Explique brevemente como este modelo pode ser usado."


def build_prompt(cli_prompt: str | None) -> str:
    prompt = (
        cli_prompt
        or os.environ.get("GEMINI_ROBOTICS_PROMPT")
        or DEFAULT_PROMPT
    ).strip()
    if not prompt:
        raise ValueError("Forneca um prompt com --prompt ou GEMINI_ROBOTICS_PROMPT.")
    return prompt


def generate(prompt: str, model: str) -> None:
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
        thinking_config=types.ThinkingConfig(
            thinking_budget=-1,
        ),
        media_resolution="MEDIA_RESOLUTION_HIGH",
        safety_settings=[
            types.SafetySetting(
                category="HARM_CATEGORY_HARASSMENT",
                threshold="BLOCK_LOW_AND_ABOVE",
            ),
            types.SafetySetting(
                category="HARM_CATEGORY_HATE_SPEECH",
                threshold="BLOCK_LOW_AND_ABOVE",
            ),
            types.SafetySetting(
                category="HARM_CATEGORY_SEXUALLY_EXPLICIT",
                threshold="BLOCK_LOW_AND_ABOVE",
            ),
            types.SafetySetting(
                category="HARM_CATEGORY_DANGEROUS_CONTENT",
                threshold="BLOCK_LOW_AND_ABOVE",
            ),
        ],
        response_mime_type="application/json",
    )

    for chunk in client.models.generate_content_stream(
        model=model,
        contents=contents,
        config=generate_content_config,
    ):
        if getattr(chunk, "text", None):
            print(chunk.text, end="")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Executa um teste simples com o modelo Gemini Robotics preview.",
    )
    parser.add_argument(
        "--prompt",
        help="Prompt enviado ao modelo. Se omitido, usa GEMINI_ROBOTICS_PROMPT.",
    )
    parser.add_argument(
        "--model",
        default=os.environ.get("GEMINI_ROBOTICS_MODEL", DEFAULT_MODEL),
        help=f"Modelo Gemini a usar. Padrao: {DEFAULT_MODEL}",
    )
    args = parser.parse_args()

    try:
        prompt = build_prompt(args.prompt)
        generate(prompt=prompt, model=args.model)
        print()
        return 0
    except KeyboardInterrupt:
        print("\nExecucao cancelada pelo usuario.", file=sys.stderr)
        return 130
    except Exception as error:
        print(f"Erro ao executar o teste Gemini Robotics: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
