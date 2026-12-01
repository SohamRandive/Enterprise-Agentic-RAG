import re
from typing import List, Tuple
import logfire


def _units(text: str, size: int) -> List[Tuple[str, str]]:
    """
    Breaks text into (piece, separator) pairs no longer than `size`:
    paragraphs first, then lines, then words. Sources without blank lines
    (e.g. parsed HTML) are one huge paragraph, so lines are needed there.
    """
    units: List[Tuple[str, str]] = []
    for para in re.split(r"\n\s*\n", text):
        if not para.strip():
            continue
        if len(para) <= size:
            units.append((para.strip("\n"), "\n\n"))
            continue
        for line in para.split("\n"):
            while len(line) > size:
                cut = line.rfind(" ", 0, size)
                cut = cut if cut > 0 else size
                units.append((line[:cut], " "))
                line = line[cut:].lstrip()
            if line.strip():
                units.append((line, "\n"))
        if units:
            units[-1] = (units[-1][0], "\n\n")
    return units


def chunk_text(text: str, chunk_size: int = 1500, overlap: int = 250, title: str = "") -> List[str]:
    """
    Packs paragraphs/lines into chunks that never exceed `chunk_size` (title label included).
    Each chunk repeats up to `overlap` characters from the end of the previous one, so an
    instruction ("Run the following commands:") is not separated from what it introduces.
    `title` labels every chunk with its document, so a chunk still says what it is about.
    """
    with logfire.span("✂️ Text Chunking", text_length=len(text)):
        if not text.strip():
            return []

        label = f"[{title}]\n" if title else ""
        size = chunk_size - len(label)
        chunks: List[str] = []
        current: List[Tuple[str, str]] = []
        length = 0

        def flush():
            body = "".join(piece + sep for piece, sep in current).strip()
            if body:
                chunks.append(label + body)

        for piece, sep in _units(text, size):
            if current and length + len(piece) > size:
                flush()
                tail: List[Tuple[str, str]] = []
                tail_len = 0
                for p, s in reversed(current):
                    if tail_len + len(p) > overlap:
                        break
                    tail.insert(0, (p, s))
                    tail_len += len(p) + len(s)
                # Drop the overlap rather than exceed the size limit
                current, length = (tail, tail_len) if tail_len + len(piece) <= size else ([], 0)
            current.append((piece, sep))
            length += len(piece) + len(sep)
        flush()

        logfire.info(f"✅ Generated {len(chunks)} chunks")
        return chunks
