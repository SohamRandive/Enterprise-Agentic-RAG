from app.agents.state import AgentState
from app.gateway import get_langchain_llm
import logfire

# Portkey-backed LLM: fallback + cache + retry — same .invoke() interface as ChatGroq
llm = get_langchain_llm(feature="planner")

def _clean(decision: str) -> str:
    """
    Some models pad the decision with control characters or print it twice back to back
    ("redis setupredis setup"), which distorts the search embedding.
    """
    text = "".join(c if c.isprintable() else " " for c in decision).strip()
    half = len(text) // 2
    if len(text) > 8 and len(text) % 2 == 0 and text[:half] == text[half:]:
        text = text[:half].strip()
    return text


def planner_node(state: AgentState):
    """
    The Planner determines if a search is needed based on the ENTIRE conversation.
    """
    # Get the conversation history (excluding the latest message)
    history = ""
    for msg in state["messages"][:-1]:
        role = "User" if msg["role"] == "user" else "Assistant"
        history += f"{role}: {msg['content']}\n"
    
    user_message = state["messages"][-1]["content"] if state["messages"] else ""
    
    prompt = f"""
    You are an intelligent Assistant Planner. 
    Analyze the conversation history and the latest user message.
    
    CONVERSATION HISTORY:
    {history}
    
    LATEST MESSAGE:
    "{user_message}"
    
    Task:
    1. Respond with 'CONVERSATIONAL' ONLY if the latest message is a greeting (hi, hello), small talk, something the user tells you about themselves (e.g., "my name is ..."), or a question whose answer is already in the conversation history above (e.g., "what is my name").
    2. Any other question about technology (Kubernetes, Databricks, Intel, networking, or any other tool, command or configuration) requires fresh documentation: output a refined search query. Never treat a technical question as small talk. If unsure, output a search query.

    Output ONLY 'CONVERSATIONAL' or the search query.
    """
    
    with logfire.span("🧠 Planner Decision"):
        decision = _clean(llm.invoke(prompt).content) or user_message
        logfire.info(f"Intent identified: {decision}")
    
    if decision == "CONVERSATIONAL":
        return {
            "current_query": "CONVERSATIONAL",
            "status": "Handling conversationally (using memory)...",
            "plan": ["Intent: Conversational/Memory", "Retrieval: Skipped"]
        }
    
    return {
        "current_query": decision,
        "status": f"Technical research needed. Searching for: {decision}",
        "plan": ["Intent: Technical", f"Search Term: {decision}"]
    }
