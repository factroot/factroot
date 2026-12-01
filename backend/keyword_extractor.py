import math
import re
from collections import Counter, defaultdict


SEARCH_KEYWORD_PERCENTAGE = 0.40
MAX_SEARCH_KEYWORDS = 20
MAX_X_QUERY_LENGTH = 500


STOP_WORDS = frozenset({
    # Arabic stop words
    "من", "في", "على", "الى", "عن", "مع", "هذا", "هذه", "ذلك", "تلك",
    "هو", "هي", "تم", "قد", "ما", "لا", "لم", "لن", "ان", "و", "او",
    "ثم", "كما", "بعد", "قبل", "خلال", "اليوم", "امس", "غدا", "الذي",
    "التي", "الذين", "اللاتي", "اللواتي", "هناك", "حيث", "عند", "لدى",
    "بين", "ضمن", "حول", "عبر", "بها", "به", "لها", "له", "منها", "منه",
    "انها", "انه", "انهم", "كانت", "كان", "يكون", "تكون", "وقد", "وتم",
    "وذلك", "الذي", "التي", "الذين", "جدا", "ايضا", "أكثر",
    # English stop words
    "the", "a", "an", "and", "or", "but", "if", "then", "than", "of",
    "to", "in", "on", "at", "by", "for", "from", "with", "without",
    "is", "are", "was", "were", "be", "been", "being", "it", "its",
    "this", "that", "these", "those", "as", "after", "before", "during",
    "into", "over", "under", "about", "between", "among", "has", "have",
    "had", "will", "would", "can", "could", "should", "may", "might",
    "not", "no", "yes", "their", "there", "they", "them", "he", "she",
    "his", "her", "we", "our", "you", "your", "i", "me", "my",
})


def _normalize_arabic_characters(text: str) -> str:
    """Normalize common Arabic letter variants while preserving word meaning."""
    text = re.sub(r"[\u0617-\u061A\u064B-\u0652\u0670\u0640]", "", text)
    text = re.sub(r"[أإآٱ]", "ا", text)
    text = text.replace("ى", "ي")
    text = text.replace("ة", "ه")
    text = text.replace("ی", "ي")
    return text


def clean_text(text: str) -> str:
    """Remove URLs/markers/punctuation and normalize Arabic text."""
    text = re.sub(r"https?://\S+", " ", text)
    text = text.replace("#", " ").replace("@", " ")
    text = _normalize_arabic_characters(text)
    text = re.sub(r"[^\w\s]", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip().lower()


def extract_keywords(text: str) -> list[str]:
    """Return all unique, informative terms from the full Arabic/English text."""
    keywords = []
    seen = set()

    for word in clean_text(text).split():
        if len(word) < 3 or word in STOP_WORDS or word in seen:
            continue
        seen.add(word)
        keywords.append(word)

    return keywords


def _keyword_importance_scores(text: str, keywords: list[str]) -> dict[str, float]:
    """
    Rank terms using a lightweight RAKE-style score across the full text.

    Stop words split the text into candidate phrases. Words appearing in longer,
    more specific phrases receive a higher score. Repetition and numeric tokens
    provide small additional signals without letting position decide relevance.
    """
    tokens = clean_text(text).split()
    phrases: list[list[str]] = []
    current_phrase: list[str] = []

    for word in tokens:
        if word in STOP_WORDS:
            if current_phrase:
                phrases.append(current_phrase)
                current_phrase = []
        else:
            current_phrase.append(word)

    if current_phrase:
        phrases.append(current_phrase)

    frequency: Counter[str] = Counter()
    degree: Counter[str] = Counter()

    for phrase in phrases:
        phrase_degree = len(phrase)
        for word in phrase:
            frequency[word] += 1
            degree[word] += phrase_degree

    scores: dict[str, float] = {}
    for word in keywords:
        count = max(1, frequency[word])
        rake_score = degree[word] / count
        length_bonus = min(len(word), 14) * 0.12
        repetition_bonus = math.log1p(count) * 0.35
        numeric_bonus = 1.5 if any(char.isdigit() for char in word) else 0.0
        scores[word] = rake_score + length_bonus + repetition_bonus + numeric_bonus

    return scores


def select_search_keywords(
    text: str,
    keywords: list[str] | None = None,
    percentage: float = SEARCH_KEYWORD_PERCENTAGE,
    max_keywords: int = MAX_SEARCH_KEYWORDS,
) -> list[str]:
    """
    Select the highest-ranked 40% of words in the complete news text.

    The percentage is based on all cleaned words in the text (including repeated
    and common words), while candidates must pass keyword filtering. Selection
    is capped at 20 unique keywords and preserves the original spelling sent to X.
    """
    if not 0 < percentage <= 1:
        raise ValueError("percentage must be greater than 0 and at most 1")
    if max_keywords < 1:
        raise ValueError("max_keywords must be at least 1")

    normalized_text = clean_text(text)
    all_tokens = normalized_text.split()
    candidates = keywords if keywords is not None else extract_keywords(text)

    # Keep the first original form for each normalized word for better X queries.
    original_forms: dict[str, str] = {}
    for raw_word in text.split():
        normalized = clean_text(raw_word)
        if normalized in candidates and normalized not in original_forms:
            original_forms[normalized] = raw_word.strip(".,،!؟:;؛#@()[]{}\\\"'")

    unique_candidates = list(dict.fromkeys(candidates))
    if not all_tokens or not unique_candidates:
        return []

    target_count = math.ceil(len(all_tokens) * percentage)
    target_count = min(target_count, max_keywords, len(unique_candidates))

    scores = _keyword_importance_scores(text, unique_candidates)
    original_order = {word: index for index, word in enumerate(unique_candidates)}
    ranked = sorted(
        unique_candidates,
        key=lambda word: (-scores.get(word, 0.0), original_order[word]),
    )

    selected = ranked[:target_count]
    return [original_forms.get(word, word) for word in selected]


def build_x_search_query(
    account: str,
    search_words: list[str],
    max_length: int = MAX_X_QUERY_LENGTH,
) -> str:
    """Build an X query within a conservative character limit."""
    prefix = f"from:{account} ("
    suffix = ") -is:retweet"
    selected: list[str] = []

    for word in search_words:
        safe_word = clean_text(word)
        if not safe_word:
            continue
        candidate = selected + [safe_word]
        query = prefix + " OR ".join(f'"{item}"' for item in candidate) + suffix
        if len(query) <= max_length:
            selected = candidate

    if not selected:
        raise ValueError("No search keyword fits within the X query length limit")

    return prefix + " OR ".join(f'"{item}"' for item in selected) + suffix
