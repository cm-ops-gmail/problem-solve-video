"""Speaks a text file with an online voice, saves the sound, and prints when each word is said."""
import asyncio, json, sys
import edge_tts

async def main(txt, voice, rate, out):
    words = []
    with open(txt, encoding="utf-8") as f:
        said = f.read()
    with open(out, "wb") as f:
        async for x in edge_tts.Communicate(said, voice, rate=rate, boundary="WordBoundary").stream():
            if x["type"] == "audio":
                f.write(x["data"])
            else:
                words.append([x["text"], x["offset"] / 1e7, x["duration"] / 1e7])
    print(json.dumps(words, ensure_ascii=False))

asyncio.run(main(*sys.argv[1:5]))
