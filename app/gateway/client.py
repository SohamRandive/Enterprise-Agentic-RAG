"""
LLM gateway — LiteLLM Router.

Replaces the Portkey gateway (Portkey closed new sign-ups) with an open-source, in-process
equivalent. No extra account or key is needed: it calls Groq directly with GROQ_API_KEY.

Behaviour kept from the Portkey config:
  - Fallback: GROQ_MODEL (llama-3.3-70b-versatile) → GROQ_FAST_MODEL (llama-3.1-8b-instant) when the primary fails
  - Retry:    2 retries on rate limits / server errors before falling back
  - Cache:    exact-match response cache (Portkey "simple" mode) — the responder surfaces a hit
              as "Cache: Hit ⚡" in thought_process, exactly as before

The three public names are unchanged, so app/agents/nodes/planner.py and responder.py need no edits:
  portkey_client         — kept under its old name; exposes .chat.completions.create(...)
  get_langchain_llm()    — LangChain chat model with the same .invoke() interface (LangSmith still traces it)
  extract_cache_status() — "HIT" | "MISS"
"""
import os
from typing import Any, List, Optional

# Use LiteLLM's bundled model-price map instead of downloading it from GitHub at import time
# (that fetch can stall startup / the first request by ~20 s on slow or filtered networks).
os.environ.setdefault("LITELLM_LOCAL_MODEL_COST_MAP", "True")

import logfire
import litellm
from litellm import Router
from langchain_core.callbacks import CallbackManagerForLLMRun
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import AIMessage, BaseMessage
from langchain_core.outputs import ChatGeneration, ChatResult

from app.config import settings

PRIMARY_MODEL = f"groq/{settings.GROQ_MODEL}"        # default llama-3.3-70b-versatile
FALLBACK_MODEL = f"groq/{settings.GROQ_FAST_MODEL}"  # default llama-3.1-8b-instant
REQUEST_TIMEOUT_S = 30

litellm.suppress_debug_info = True

# Router = routing + fallback + retries + cache, in-process. Building it makes no network calls,
# so importing this module stays cheap (same reason the original lazy-loads Gemini and FlashRank).
router = Router(
    model_list=[
        {
            "model_name": "primary",
            "litellm_params": {"model": PRIMARY_MODEL, "api_key": settings.GROQ_API_KEY},
        },
        {
            "model_name": "fallback",
            "litellm_params": {
                "model": FALLBACK_MODEL,
                "api_key": settings.GROQ_FALLBACK_API_KEY or settings.GROQ_API_KEY,
            },
        },
    ],
    fallbacks=[{"primary": ["fallback"]}],
    num_retries=2,
    timeout=REQUEST_TIMEOUT_S,
    cache_responses=True,  # in-memory, exact match
)


def _complete(messages: list[dict], feature: str, **kwargs: Any):
    """One gateway call. Logs when the fallback model answered."""
    response = router.completion(
        model="primary",
        messages=messages,
        metadata={"feature": feature, "_user": "rag-system", "environment": "production"},
        **kwargs,
    )
    served_by = str(getattr(response, "model", "") or "")
    if served_by and served_by in FALLBACK_MODEL and served_by not in PRIMARY_MODEL:
        logfire.warning(f"🔀 Gateway fallback used → {served_by}")
    return response


# ── Native client (used by the Responder) ─────────────────────────────────────

class _Completions:
    def create(self, messages: list[dict], **kwargs: Any):
        return _complete(messages, feature="responder", **kwargs)


class _Chat:
    completions = _Completions()


class GatewayClient:
    """OpenAI-style surface: gateway_client.chat.completions.create(messages=..., temperature=...)."""

    chat = _Chat()


gateway_client = GatewayClient()
portkey_client = gateway_client  # backwards-compatible name imported by responder.py


# ── LangChain model (used by the Planner) ─────────────────────────────────────

_ROLE = {"human": "user", "ai": "assistant", "system": "system", "tool": "tool"}


class LiteLLMRouterChat(BaseChatModel):
    """Minimal LangChain chat model backed by the router, so LangSmith keeps tracing planner calls."""

    feature: str = "rag"
    temperature: float = 0.0

    @property
    def _llm_type(self) -> str:
        return "litellm-router"

    def _generate(
        self,
        messages: List[BaseMessage],
        stop: Optional[List[str]] = None,
        run_manager: Optional[CallbackManagerForLLMRun] = None,
        **kwargs: Any,
    ) -> ChatResult:
        payload = [{"role": _ROLE.get(m.type, "user"), "content": m.content} for m in messages]
        if stop:
            kwargs["stop"] = stop
        response = _complete(payload, feature=self.feature, temperature=self.temperature, **kwargs)
        content = response.choices[0].message.content or ""
        meta = {"model_name": getattr(response, "model", None), "cache": extract_cache_status(response)}
        return ChatResult(
            generations=[ChatGeneration(message=AIMessage(content=content, response_metadata=meta))],
            llm_output=meta,
        )


def get_langchain_llm(feature: str = "rag") -> LiteLLMRouterChat:
    """Router-backed chat model — same .invoke(prompt).content interface the planner relies on."""
    return LiteLLMRouterChat(feature=feature, temperature=0)


def extract_cache_status(response) -> str:
    """'HIT' when LiteLLM served the response from its cache, otherwise 'MISS'."""
    hidden = getattr(response, "_hidden_params", None) or {}
    return "HIT" if hidden.get("cache_hit") else "MISS"
