import argparse
import os
import sys

from google import genai


DEFAULT_MODEL = "models/imagen-4.0-ultra-generate-001"
DEFAULT_PROMPT = "Crie uma imagem conceitual minimalista sobre inteligencia ambiental."


def build_prompt(cli_prompt: str | None) -> str:
    prompt = (cli_prompt or os.environ.get("GEMINI_IMAGEN_PROMPT") or DEFAULT_PROMPT).strip()
    if not prompt:
        raise ValueError("Forneca um prompt com --prompt ou GEMINI_IMAGEN_PROMPT.")
    return prompt


def generate(prompt: str, model: str, output_prefix: str) -> None:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise ValueError("GEMINI_API_KEY nao definido no ambiente.")

    client = genai.Client(api_key=api_key)

    result = client.models.generate_images(
        model=model,
        prompt=prompt,
        config={
            "number_of_images": 1,
            "output_mime_type": "image/jpeg",
            "person_generation": "ALLOW_ADULT",
            "aspect_ratio": "1:1",
            "image_size": "1K",
        },
    )

    if not result.generated_images:
        print("No images generated.")
        return

    if len(result.generated_images) != 1:
        print("Number of images generated does not match the requested number.")

    for index, generated_image in enumerate(result.generated_images):
        file_name = f"{output_prefix}_{index}.jpg"
        generated_image.image.save(file_name)
        print(f"Imagem salva em: {file_name}")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Gera uma imagem com Imagen via Google GenAI.",
    )
    parser.add_argument("--prompt", help="Prompt da imagem.")
    parser.add_argument(
        "--model",
        default=os.environ.get("GEMINI_IMAGEN_MODEL", DEFAULT_MODEL),
        help=f"Modelo a usar. Padrao: {DEFAULT_MODEL}",
    )
    parser.add_argument(
        "--output-prefix",
        default=os.environ.get("GEMINI_IMAGEN_OUTPUT_PREFIX", "generated_image"),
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
        print(f"Erro ao executar Imagen: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
