import sys
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

SERVER_DIR = Path(__file__).resolve().parents[1]
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

import server as aura_server


class MusicContractTests(unittest.TestCase):
    def setUp(self) -> None:
        aura_server.app.config.update(TESTING=True)
        self.client = aura_server.app.test_client()

    def test_music_payload_prefers_backend_audio_url(self) -> None:
        payload = aura_server.build_music_payload(
            "smooth operator",
            {
                "video_id": "dQw4w9WgXcQ",
                "youtube_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "audio_url": "https://api.example.test/api/music/audio/dQw4w9WgXcQ",
                "title": "Smooth Operator",
                "channel_title": "Sade",
                "thumbnail_url": "https://images.example.test/sade.jpg",
            },
        )

        self.assertEqual(
            payload["audio_url"],
            "https://api.example.test/api/music/audio/dQw4w9WgXcQ",
        )
        self.assertEqual(payload["video_id"], "dQw4w9WgXcQ")

    def test_audio_route_rejects_invalid_video_id(self) -> None:
        response = self.client.get("/api/music/audio/not-valid")
        self.assertEqual(response.status_code, 400)

    def test_audio_route_refreshes_and_disables_cache(self) -> None:
        upstream = MagicMock()
        upstream.status_code = 206
        upstream.headers = {"Content-Type": "audio/mp4", "Content-Range": "bytes 0-3/4", "Content-Length": "4"}
        upstream.iter_content.return_value = [b"abcd"]
        with patch.object(
            aura_server,
            "resolve_youtube_audio_stream_url",
            return_value="https://stream.example.test/audio",
        ) as resolver, patch.object(aura_server.requests, "get", return_value=upstream) as fetch:
            response = self.client.get(
                "/api/music/audio/dQw4w9WgXcQ?refresh=1",
                headers={"Range": "bytes=0-3"},
            )

        self.assertEqual(response.status_code, 206)
        self.assertEqual(response.headers["Content-Type"], "audio/mp4")
        self.assertEqual(response.headers["Accept-Ranges"], "bytes")
        self.assertEqual(response.get_data(), b"abcd")
        self.assertEqual(fetch.call_args.kwargs["headers"]["Range"], "bytes=0-3")
        self.assertEqual(
            response.headers["Cache-Control"],
            "no-store, no-cache, must-revalidate",
        )
        resolver.assert_called_once_with("dQw4w9WgXcQ", force_refresh=True)

    def test_audio_route_surfaces_ytdlp_failure(self) -> None:
        with patch.object(
            aura_server,
            "resolve_youtube_audio_stream_url",
            side_effect=RuntimeError("yt-dlp indisponivel"),
        ):
            response = self.client.get("/api/music/audio/dQw4w9WgXcQ")

        self.assertEqual(response.status_code, 502)
        self.assertIn("yt-dlp", response.get_json()["error"])

    def test_next_music_returns_audio_contract(self) -> None:
        next_video = {
            "video_id": "dQw4w9WgXcQ",
            "youtube_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            "audio_url": "https://api.example.test/api/music/audio/dQw4w9WgXcQ",
            "title": "Track",
            "channel_title": "Artist",
            "thumbnail_url": "",
        }
        with (
            patch.object(aura_server, "music_search_configured", return_value=True),
            patch.object(
                aura_server,
                "resolve_next_music_track",
                return_value=next_video,
            ),
        ):
            response = self.client.post(
                "/api/music/next",
                json={
                    "video_id": "abcdefghijk",
                    "search_query": "artist track",
                },
            )

        self.assertEqual(response.status_code, 200)
        payload = response.get_json()["music"]
        self.assertTrue(payload["audio_url"].startswith("https://"))

    def test_light_control_route_simulates_without_home_assistant(self) -> None:
        with (
            patch.object(aura_server, "HOME_ASSISTANT_URL", ""),
            patch.object(aura_server, "HOME_ASSISTANT_TOKEN", ""),
        ):
            response = self.client.post(
                "/api/smart-home/lights/control",
                json={
                    "device": "Smart Lampada Wi-Fi",
                    "room": "Sala",
                    "action": "turn_on",
                    "brightness_pct": 72,
                    "color_hex": "#15E6E6",
                    "rgb_color": [21, 230, 230],
                    "mode": "color",
                },
            )

        body = response.get_json()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(body["mode"], "simulated")
        self.assertEqual(body["state"]["brightness_pct"], 72)
        self.assertEqual(body["state"]["rgb_color"], [21, 230, 230])

    def test_light_control_route_calls_home_assistant(self) -> None:
        class FakeResponse:
            ok = True

            def json(self):
                return []

        with (
            patch.object(aura_server, "HOME_ASSISTANT_URL", "http://ha.local"),
            patch.object(aura_server, "HOME_ASSISTANT_TOKEN", "token"),
            patch.object(
                aura_server.requests,
                "post",
                return_value=FakeResponse(),
            ) as post,
        ):
            response = self.client.post(
                "/api/smart-home/lights/control",
                json={
                    "device": "Smart Lampada Wi-Fi",
                    "room": "Sala",
                    "entity_id": "light.sala_smart_lampada",
                    "action": "turn_on",
                    "brightness_pct": 80,
                    "color_hex": "#FF1717",
                    "rgb_color": [255, 23, 23],
                    "mode": "color",
                },
            )

        body = response.get_json()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(body["mode"], "home_assistant")
        post.assert_called_once()
        self.assertEqual(
            post.call_args.args[0],
            "http://ha.local/api/services/light/turn_on",
        )
        self.assertEqual(
            post.call_args.kwargs["json"],
            {
                "entity_id": "light.sala_smart_lampada",
                "brightness_pct": 80,
                "rgb_color": [255, 23, 23],
            },
        )

    def test_ai_chat_groq_mock_returns_light_action(self) -> None:
        with patch.object(
            aura_server,
            "ask_groq",
            return_value="Certo, vou ligar a luz azul com 70% de brilho.",
        ) as groq:
            response = self.client.post(
                "/api/ai/chat",
                json={
                    "provider": "groq",
                    "message": "Ligue a lampada azul com 70% de brilho",
                },
            )

        body = response.get_json()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(body["provider"], "groq")
        self.assertEqual(body["answer"], "Certo, vou ligar a luz azul com 70% de brilho.")
        self.assertEqual(body["actions"][0]["type"], "light_set")
        self.assertEqual(body["actions"][0]["color"], "blue")
        self.assertEqual(body["actions"][0]["brightness"], 70)
        self.assertEqual(body["actions"][0]["power"], True)
        groq.assert_called_once()

    def test_home_light_route_simulates_without_home_assistant(self) -> None:
        with (
            patch.object(aura_server, "HOME_ASSISTANT_URL", ""),
            patch.object(aura_server, "HOME_ASSISTANT_TOKEN", ""),
        ):
            response = self.client.post(
                "/api/home/light",
                json={
                    "entity_id": "light.sala_smart_lampada",
                    "power": True,
                    "brightness": 64,
                    "rgb": [21, 230, 230],
                },
            )

        body = response.get_json()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(body["mode"], "simulated")
        self.assertEqual(body["entity_id"], "light.sala_smart_lampada")
        self.assertEqual(body["state"]["brightness_pct"], 64)
        self.assertEqual(body["state"]["rgb_color"], [21, 230, 230])

    def test_home_light_route_calls_home_assistant(self) -> None:
        class FakeResponse:
            ok = True

            def json(self):
                return []

        with (
            patch.object(aura_server, "HOME_ASSISTANT_URL", "http://ha.local"),
            patch.object(aura_server, "HOME_ASSISTANT_TOKEN", "token"),
            patch.object(
                aura_server.requests,
                "post",
                return_value=FakeResponse(),
            ) as post,
        ):
            response = self.client.post(
                "/api/home/light",
                json={
                    "entity_id": "light.sala_smart_lampada",
                    "power": True,
                    "brightness": 64,
                    "rgb": [21, 230, 230],
                },
            )

        self.assertEqual(response.status_code, 200)
        post.assert_called_once()
        self.assertEqual(
            post.call_args.args[0],
            "http://ha.local/api/services/light/turn_on",
        )
        self.assertEqual(
            post.call_args.kwargs["json"],
            {
                "entity_id": "light.sala_smart_lampada",
                "brightness_pct": 64,
                "rgb_color": [21, 230, 230],
            },
        )


if __name__ == "__main__":
    unittest.main()
