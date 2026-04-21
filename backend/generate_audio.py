"""Generate Arabic TTS audio for all questions that don't have audio yet."""

import asyncio
import os
import uuid

from gtts import gTTS

from app.database import init_db
from app.models.models import Question

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")


async def generate():
    await init_db()
    os.makedirs(UPLOAD_DIR, exist_ok=True)

    questions = await Question.find().to_list()
    generated = 0
    skipped = 0

    for q in questions:
        if q.audio_url:
            skipped += 1
            continue

        filename = f"tts_{uuid.uuid4().hex}.mp3"
        filepath = os.path.join(UPLOAD_DIR, filename)

        try:
            tts = gTTS(text=q.question_text, lang="ar", slow=False)
            tts.save(filepath)
            q.audio_url = f"/uploads/{filename}"
            await q.save()
            generated += 1
            print(f"  ✓ {q.question_text[:50]}...")
        except Exception as e:
            print(f"  ✗ Error for '{q.question_text[:40]}': {e}")

    print(f"\n✅ Done! Generated: {generated}, Skipped (already had audio): {skipped}")


if __name__ == "__main__":
    asyncio.run(generate())
