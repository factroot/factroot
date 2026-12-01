import math
import re
from collections import Counter


# 30% of the unique informative words, with enough terms for short news and
# a hard cap to keep X queries focused.
SEARCH_KEYWORD_PERCENTAGE = 0.30
MIN_SEARCH_KEYWORDS = 5
MAX_SEARCH_KEYWORDS = 20
MAX_X_QUERY_LENGTH = 1024  # X full-archive search limit.

STOP_WORDS = frozenset({
    # Arabic stop words and common grammatical fillers
    "من", "في", "على", "الى", "عن", "مع", "هذا", "هذه", "ذلك", "تلك",
    "هو", "هي", "تم", "قد", "ما", "لا", "لم", "لن", "ان", "و", "او",
    "ثم", "كما", "بعد", "قبل", "خلال", "اليوم", "امس", "غدا", "الذي",
    "التي", "الذين", "اللاتي", "اللواتي", "هناك", "حيث", "عند", "لدى",
    "بين", "ضمن", "حول", "عبر", "بها", "به", "لها", "له", "منها", "منه",
    "انها", "انه", "انهم", "كانت", "كان", "يكون", "تكون", "وقد", "وتم",
    "وذلك", "جدا", "ايضا", "اكثر", "التي", "الذين",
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
    """Normalize common Arabic variants for reliable matching."""
    text = re.sub(r"[\u0617-\u061A\u064B-\u0652\u0670\u0640]", "", text)
    text = re.sub(r"[أإآٱ]", "ا", text)
    text = text.replace("ى", "ي")
    text = text.replace("ة", "ه")
    text = text.replace("ی", "ي")
    return text


def clean_text(text: str) -> str:
    """Remove URLs, markers and punctuation, then normalize Arabic text."""
    text = re.sub(r"https?://\S+", " ", text)
    text = text.replace("#", " ").replace("@", " ")
    text = _normalize_arabic_characters(text)
    text = re.sub(r"[^\w\s]", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip().lower()


def extract_keywords(text: str) -> list[str]:
    """Return unique informative words from the entire Arabic/English text."""
    keywords: list[str] = []
    seen: set[str] = set()

    for word in clean_text(text).split():
        if len(word) < 3 or word in STOP_WORDS or word in seen:
            continue
        seen.add(word)
        keywords.append(word)

    return keywords


def _keyword_importance_scores(text: str, keywords: list[str]) -> dict[str, float]:
    """
    Rank words with a lightweight RAKE-style score.

    Stop words divide the text into candidate phrases. Words that belong to
    more specific phrases receive higher scores. A small repetition signal
    and a modest number/acronym bonus are added; word position is not used.
    """
    original_tokens = text.split()
    normalized_tokens = clean_text(text).split()

    phrases: list[list[str]] = []
    phrase: list[str] = []

    for word in normalized_tokens:
        if word in STOP_WORDS:
            if phrase:
                phrases.append(phrase)
                phrase = []
        else:
            phrase.append(word)

    if phrase:
        phrases.append(phrase)

    frequency: Counter[str] = Counter()
    degree: Counter[str] = Counter()

    for candidate_phrase in phrases:
        phrase_degree = len(candidate_phrase)
        for word in candidate_phrase:
            frequency[word] += 1
            degree[word] += phrase_degree

    # Preserve a simple signal for capitalized Latin names and acronyms.
    uppercase_signal: Counter[str] = Counter()
    for raw_word in original_tokens:
        normalized = clean_text(raw_word)
        if normalized in keywords and any(char.isupper() for char in raw_word):
            uppercase_signal[normalized] += 1

    scores: dict[str, float] = {}
    for word in keywords:
        count = max(1, frequency[word])
        rake_score = degree[word] / count
        length_bonus = min(len(word), 16) * 0.10
        repetition_bonus = min(math.log1p(count) * 0.25, 0.5)
        number_bonus = 0.8 if any(char.isdigit() for char in word) else 0.0
        acronym_bonus = 0.8 if uppercase_signal[word] else 0.0

        scores[word] = (
            rake_score + length_bonus + repetition_bonus
            + number_bonus + acronym_bonus
        )

    return scores


def select_search_keywords(
    text: str,
    keywords: list[str] | None = None,
    percentage: float = SEARCH_KEYWORD_PERCENTAGE,
    max_keywords: int = MAX_SEARCH_KEYWORDS,
    min_keywords: int = MIN_SEARCH_KEYWORDS,
) -> list[str]:
    """
    Select the highest-ranked 30% of unique informative words in the full text.

    The ratio is calculated after stop-word filtering and de-duplication.
    Select at least five when five candidates exist, and never more than 20.
    The original spelling is retained for the query sent to X.
    """
    if not 0 < percentage <= 1:
        raise ValueError("percentage must be greater than 0 and at most 1")
    if max_keywords < 1:
        raise ValueError("max_keywords must be at least 1")
    if min_keywords < 1:
        raise ValueError("min_keywords must be at least 1")

    candidates = keywords if keywords is not None else extract_keywords(text)
    unique_candidates = list(dict.fromkeys(candidates))

    if not unique_candidates:
        return []

    target_count = math.ceil(len(unique_candidates) * percentage)
    target_count = min(
        len(unique_candidates),
        max_keywords,
        max(min_keywords, target_count),
    )

    scores = _keyword_importance_scores(text, unique_candidates)
    original_order = {word: index for index, word in enumerate(unique_candidates)}

    ranked = sorted(
        unique_candidates,
        key=lambda word: (-scores.get(word, 0.0), original_order[word]),
    )

    # Query with original forms. This helps preserve spelling/casing from the
    # submitted news while ranking on normalized text.
    original_forms: dict[str, str] = {}
    for raw_word in text.split():
        normalized = clean_text(raw_word)
        if normalized in unique_candidates and normalized not in original_forms:
            original_forms[normalized] = raw_word.strip(
                ".,،!؟:;؛#@()[]{}\\\"'"
            )

    selected = ranked[:target_count]
    return [original_forms.get(word, word) for word in selected]


def build_x_search_query(
    account: str,
    search_words: list[str],
    max_length: int = MAX_X_QUERY_LENGTH,
) -> str:
    """Build a quoted OR query without exceeding the endpoint's query limit."""
    prefix = f"from:{account} ("
    suffix = ") -is:retweet"
    selected: list[str] = []

    for word in search_words:
        # Strip query operators/punctuation but keep the original Arabic spelling.
        safe_word = re.sub(r"[^\w]", "", word, flags=re.UNICODE).strip("_")
        if not safe_word:
            continue

        candidate = selected + [safe_word]
        query = prefix + " OR ".join(f'"{item}"' for item in candidate) + suffix

        if len(query) <= max_length:
            selected = candidate

    if not selected:
        raise ValueError("No search keyword fits within the X query length limit")

    return prefix + " OR ".join(f'"{item}"' for item in selected) + suffix
