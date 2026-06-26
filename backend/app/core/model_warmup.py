from threading import Thread

import ollama

from app.embeddings.embedding_service import (
    get_embedding_model
)

from app.rag.reranker import (
    reranker
)

from app.vision.caption_service import (
    load_caption_model
)

from app.vision.image_embedding_service import (
    load_model as load_siglip_image_model
)

from app.vision.siglip_text_embedding_service import (
    load_model as load_siglip_text_model
)


def warmup_models():

    print("\n========== MODEL WARMUP ==========\n")

    try:
        get_embedding_model()
        print("✓ BGE embeddings loaded")
    except Exception as e:
        print("✗ Embedding warmup failed:", e)

    try:
        reranker.model
        print("✓ Reranker loaded")
    except Exception as e:
        print("✗ Reranker warmup failed:", e)

    try:
        load_caption_model()
        print("✓ BLIP caption model loaded")
    except Exception as e:
        print("✗ Caption model warmup failed:", e)

    try:
        load_siglip_image_model()
        print("✓ SigLIP image model loaded")
    except Exception as e:
        print("✗ SigLIP image warmup failed:", e)

    try:
        load_siglip_text_model()
        print("✓ SigLIP text model loaded")
    except Exception as e:
        print("✗ SigLIP text warmup failed:", e)

    try:
        ollama.chat(
            model="llama3",
            messages=[
                {
                    "role": "user",
                    "content": "warmup"
                }
            ]
        )

        print("✓ Ollama loaded")
    except Exception as e:
        print("✗ Ollama warmup failed:", e)

    print("\n========== WARMUP COMPLETE ==========\n")


def start_background_warmup():

    Thread(
        target=warmup_models,
        daemon=True
    ).start()