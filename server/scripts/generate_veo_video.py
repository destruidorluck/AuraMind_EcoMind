import argparse
import os
import sys
import time

from google import genai
from google.genai import types


DEFAULT_MODEL = "veo-3.1-generate-preview"
DEFAULT_PROMPT = "Crie um video cinematografico curto de um produto de tecnologia premium sobre uma mesa."


def save_binary_file(file_name: str, data: bytes) -> None:
    with open(file_name, "wb") as file_handle:
        file_handle.write(data)
    print(f"Arquivo salvo em: {file_name}")


def build_prompt(cli_prompt: str | None) -> str:
    prompt = (cli_prompt or os.environ.get("GEMINI_VEO_PROMPT") or DEFAULT_PROMPT).strip()
    if not prompt:
        raise ValueError("Forneca um prompt com --prompt ou GEMINI_VEO_PROMPT.")
    return prompt


def generate(prompt: str, model: str, output_prefix: str, poll_seconds: int) -> None:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise ValueError("GEMINI_API_KEY nao definido no ambiente.")

    client = genai.Client(
        http_options={"api_version": "v1beta"},
        api_key=api_key,
    )

    video_config = types.GenerateVideosConfig(
        person_generation="dont_allow",
        aspect_ratio="16:9",
        number_of_videos=1,
        duration_seconds=8,
        resolution="720p",
    )

    operation = client.models.generate_videos(
        model=model,
        source=types.GenerateVideosSource(
            prompt=prompt,
        ),
        config=video_config,
    )

    while not operation.done:
        print(f"Video ainda nao foi gerado. Tentando novamente em {poll_seconds} segundos...")
        time.sleep(poll_seconds)
        operation = client.operations.get(operation)

    result = operation.result
    if not result:
        raise RuntimeError("Erro ao gerar o video.")

    generated_videos = result.generated_videos
    if not generated_videos:
        print("No videos were generated.")
        return

    print(f"Generated {len(generated_videos)} video(s).")
    for index, generated_video in enumerate(generated_videos):
        video_file = generated_video.video
        print(f"Video gerado: {video_file.uri}")
        binary_data = client.files.download(file=video_file)
        file_name = f"{output_prefix}_{index}.mp4"
        save_binary_file(file_name, binary_data)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Gera um video com VEO via Google GenAI.",
    )
    parser.add_argument("--prompt", help="Prompt do video.")
    parser.add_argument(
        "--model",
        default=os.environ.get("GEMINI_VEO_MODEL", DEFAULT_MODEL),
        help=f"Modelo a usar. Padrao: {DEFAULT_MODEL}",
    )
    parser.add_argument(
        "--output-prefix",
        default=os.environ.get("GEMINI_VEO_OUTPUT_PREFIX", "video"),
        help="Prefixo do arquivo de saida.",
    )
    parser.add_argument(
        "--poll-seconds",
        type=int,
        default=int(os.environ.get("GEMINI_VEO_POLL_SECONDS", "10")),
        help="Intervalo entre consultas do status da operacao.",
    )
    args = parser.parse_args()

    try:
        prompt = build_prompt(args.prompt)
        generate(
            prompt=prompt,
            model=args.model,
            output_prefix=args.output_prefix,
            poll_seconds=max(1, args.poll_seconds),
        )
        return 0
    except KeyboardInterrupt:
        print("\nExecucao cancelada pelo usuario.", file=sys.stderr)
        return 130
    except Exception as error:
        print(f"Erro ao executar VEO: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
