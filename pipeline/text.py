"""Shorter wording for O*NET task statements, and slugs for links."""
import re

LIMIT = 92
# Clauses that explain how or why. The task still reads correctly without them.
TAIL = re.compile(
    r",? (?:such as|including|in accordance with|according to|in compliance with|in order to|"
    r"so that|as well as|based on|by using|using|through the use of|with the use of) .*$"
)
# "to" that belongs to the word before it, as in "respond to calls"
STUCK = {
    "related", "relating", "pertaining", "respond", "responding", "attend", "due", "up", "prior", "assigned", "access",
    "contribute", "refer", "listen", "apply", "adhere", "lead", "subject", "next", "close", "adjacent", "similar", "damage",
    "changes", "repairs", "attention", "limited", "exposed", "opposed", "respect", "how", "need", "ability", "able", "order",
    "is", "are", "be", "used", "where", "when", "what", "whether", "referred", "applied", "attached", "delivered", "and", "or",
}
# After these, "to" introduces a thing and not an action
THINGS = {"the", "a", "an", "their", "its", "his", "other", "others", "all", "any", "each", "clients", "customers", "patients"}


def before_purpose(text: str) -> str | None:
    """Cuts at the last "to do something" that leaves a complete sentence in front of it."""
    words = text.split(" ")
    best = None
    size = 0
    for i, word in enumerate(words):
        if word == "to" and 34 <= size <= LIMIT and i + 1 < len(words):
            if words[i - 1].strip(",").lower() not in STUCK and words[i + 1].lower() not in THINGS:
                best = i
        size += len(word) + 1
    return " ".join(words[:best]) if best else None


def shorten(task: str) -> str:
    text = task.strip().rstrip(".").split(";")[0]
    cut = TAIL.sub("", text)
    if len(cut) >= 18:
        text = cut
    text = re.sub(r"\s*\([^)]*\)", "", text)
    if len(text) > LIMIT:
        # Nothing safe to cut means the task stays whole. The page trims it to two lines.
        text = before_purpose(text) or text
    return re.sub(r"(?:,| and| or| to| the| of| for| with| in| a)+$", "", text.rstrip(" ,"))


def slugify(title: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
