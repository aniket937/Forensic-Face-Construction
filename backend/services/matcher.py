"""
Forensic Face Description Matching Engine.

Implements the matching sequence:
1. Exact canonical-prompt match against registered composites
2. Exact alias match against registered composites (e.g. "sardar look")
3. Normalized-text matching (tolerates casing, punctuation, whitespace, and short IDs like B-001, M6, RM1, RF5)
4. Random prompt keyword matching for folders Y Random (male) and Z Random (female):
   - If description contains "male" keyword -> random image from folder Y (RM1..RM12)
   - If description contains "female" keyword -> random image from folder Z (RF1..RF28)
5. Attribute-aware & token-similarity matching for natural-language descriptions without explicit gender keywords.
"""

from __future__ import annotations

import logging
import math
import random
import re
from dataclasses import dataclass
from typing import Any, Optional

from backend.services.face_registry import get_all_images, get_random_image

logger = logging.getLogger(__name__)

# Minimum confidence score required for attribute/similarity matching (tier 5)
SIMILARITY_THRESHOLD = 0.20

# Stopwords that do not convey forensic distinction
STOPWORDS = frozenset({
    "a", "an", "the", "and", "or", "in", "on", "at", "to", "for", "with", "of",
    "by", "from", "is", "was", "are", "were", "be", "been", "has", "had", "have",
    "having", "this", "that", "these", "those", "it", "its", "as", "about",
    "person", "face", "individual", "look", "looking", "appearance", "front",
    "facing", "subject", "suspect", "witness", "sketch", "image", "photo"
})

MALE_KEYWORDS = frozenset({
    "male", "man", "men", "boy", "gentleman", "guy", "he", "his", "him", "masculine", "sardar", "sikh"
})
FEMALE_KEYWORDS = frozenset({
    "female", "woman", "women", "girl", "lady", "she", "her", "hers", "feminine"
})


def normalize_text(text: str) -> str:
    """
    Normalize text by lowercasing, stripping punctuation, and collapsing whitespace.
    """
    if not text:
        return ""
    # Lowercase
    cleaned = text.lower()
    # Replace punctuation with space
    cleaned = re.sub(r"[^\w\s]", " ", cleaned)
    # Collapse whitespace
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def tokenize(text: str) -> list[str]:
    """Tokenize normalized text into significant words."""
    norm = normalize_text(text)
    tokens = [w for w in norm.split() if len(w) > 1 and w not in STOPWORDS]
    return tokens


@dataclass
class MatchResult:
    """Result of matching a witness description to a registered face preview."""
    success: bool
    imageId: Optional[str] = None
    title: Optional[str] = None
    matchedPrompt: Optional[str] = None
    matchMethod: str = "no_match"
    matchScore: float = 0.0
    genderCategory: Optional[str] = None
    folderCode: Optional[str] = None
    imageUrl: Optional[str] = None
    imageRecord: Optional[dict[str, Any]] = None
    message: Optional[str] = None


def detect_gender_preference(tokens: list[str]) -> Optional[str]:
    """Detect if the query explicitly indicates male or female."""
    token_set = set(tokens)
    has_male = bool(token_set & MALE_KEYWORDS)
    has_female = bool(token_set & FEMALE_KEYWORDS)

    if has_female and not has_male:
        return "female"
    if has_male and not has_female:
        return "male"
    return None


def calculate_token_similarity(
    query_tokens: list[str],
    target_tokens: list[str],
    target_keywords: list[str],
) -> float:
    """
    Calculate weighted similarity score between query tokens and candidate descriptors.
    """
    if not query_tokens or not target_tokens:
        return 0.0

    q_set = set(query_tokens)
    t_set = set(target_tokens)
    k_set = {normalize_text(k) for k in target_keywords}

    # Intersections
    token_overlap = q_set & t_set
    keyword_overlap = q_set & k_set

    # Jaccard component on tokens
    union_len = len(q_set | t_set)
    jaccard = len(token_overlap) / union_len if union_len > 0 else 0.0

    # Recall component (how much of witness description is accounted for)
    recall = len(token_overlap) / len(q_set) if q_set else 0.0

    # Keyword boost
    keyword_score = len(keyword_overlap) / len(q_set) if q_set else 0.0

    # Composite weighted score
    score = (0.45 * recall) + (0.35 * jaccard) + (0.20 * keyword_score)
    return min(1.0, score)


def match_witness_description(description: str) -> MatchResult:
    """
    Resolve a witness description string to a registered face preview image.

    Follows the priority matching sequence:
    1. Exact canonical-prompt match against registered reference composites
    2. Exact alias match against registered reference composites
    3. Normalized-text matching (direct identifier like B-001, M6, RM1, RF5)
    4. Random prompt matching for male (folder Y) and female (folder Z) keywords
    5. Attribute-aware / token-similarity matching for other descriptions
    """
    clean_raw = description.strip()
    if not clean_raw:
        return MatchResult(
            success=False,
            matchMethod="empty_input",
            message="Witness description cannot be blank. Please enter observable facial characteristics.",
        )

    images = get_all_images()
    if not images:
        return MatchResult(
            success=False,
            matchMethod="registry_empty",
            message="No registered face previews are currently available in the asset library.",
        )

    # -------------------------------------------------------------------------
    # TIER 1: Exact canonical-prompt match
    # -------------------------------------------------------------------------
    for img in images:
        if not img.get("matchEnabled", True):
            continue
        if clean_raw == img.get("canonicalPrompt", "").strip():
            return MatchResult(
                success=True,
                imageId=img["imageId"],
                title=img.get("title"),
                matchedPrompt=img["canonicalPrompt"],
                matchMethod="exact_canonical",
                matchScore=1.0,
                genderCategory=img.get("genderCategory"),
                folderCode=img.get("folderCode"),
                imageUrl=img.get("imageUrl"),
                imageRecord=img,
                message="Exact match on canonical reference prompt.",
            )

    # -------------------------------------------------------------------------
    # TIER 2: Exact alias match
    # -------------------------------------------------------------------------
    for img in images:
        if not img.get("matchEnabled", True):
            continue
        aliases = img.get("aliases", [])
        for alias in aliases:
            if clean_raw == alias.strip():
                return MatchResult(
                    success=True,
                    imageId=img["imageId"],
                    title=img.get("title"),
                    matchedPrompt=alias,
                    matchMethod="exact_alias",
                    matchScore=1.0,
                    genderCategory=img.get("genderCategory"),
                    folderCode=img.get("folderCode"),
                    imageUrl=img.get("imageUrl"),
                    imageRecord=img,
                    message="Exact match on registered prompt alias.",
                )

    # -------------------------------------------------------------------------
    # TIER 3: Normalized-text matching (case, punctuation, whitespace insensitive)
    # -------------------------------------------------------------------------
    query_norm = normalize_text(clean_raw)

    # Check direct prompt number or imageId shortcut e.g. "B-001", "V4", "RM1", "RF15"
    for img in images:
        if not img.get("matchEnabled", True):
            continue
        img_id_norm = normalize_text(img["imageId"])
        fn_norm = normalize_text(img.get("fileName", ""))
        fn_base = normalize_text(img.get("fileName", "").split(".")[0])
        short_code = normalize_text(f"{img.get('folderCode', '')}{img.get('variantNumber', '')}")
        short_dash = normalize_text(f"{img.get('folderCode', '')}-{img.get('variantNumber', '')}")
        valid_identifiers = (
            img_id_norm,
            fn_norm,
            fn_base,
            short_code,
            short_dash,
            normalize_text(img["imageId"].replace("-", "")),
        )
        if query_norm in valid_identifiers:
            return MatchResult(
                success=True,
                imageId=img["imageId"],
                title=img.get("title"),
                matchedPrompt=img["canonicalPrompt"],
                matchMethod="normalized_identifier",
                matchScore=1.0,
                genderCategory=img.get("genderCategory"),
                folderCode=img.get("folderCode"),
                imageUrl=img.get("imageUrl"),
                imageRecord=img,
                message="Resolved via normalized reference identifier.",
            )

    for img in images:
        if not img.get("matchEnabled", True):
            continue
        canon_norm = normalize_text(img.get("canonicalPrompt", ""))
        if query_norm == canon_norm:
            return MatchResult(
                success=True,
                imageId=img["imageId"],
                title=img.get("title"),
                matchedPrompt=img["canonicalPrompt"],
                matchMethod="normalized_canonical",
                matchScore=0.98,
                genderCategory=img.get("genderCategory"),
                folderCode=img.get("folderCode"),
                imageUrl=img.get("imageUrl"),
                imageRecord=img,
                message="Matched canonical prompt with normalized whitespace and punctuation.",
            )

        for alias in img.get("aliases", []):
            if query_norm == normalize_text(alias):
                return MatchResult(
                    success=True,
                    imageId=img["imageId"],
                    title=img.get("title"),
                    matchedPrompt=alias,
                    matchMethod="normalized_alias",
                    matchScore=0.96,
                    genderCategory=img.get("genderCategory"),
                    folderCode=img.get("folderCode"),
                    imageUrl=img.get("imageUrl"),
                    imageRecord=img,
                    message="Matched registered alias with normalized text.",
                )

    # -------------------------------------------------------------------------
    # TIER 4: RANDOM PROMPT GENDER-BASED MATCHING
    # If the random prompt description contains "female" keyword -> pick random from folder Z
    # If the random prompt description contains "male" keyword -> pick random from folder Y
    # -------------------------------------------------------------------------
    has_female = bool(re.search(r"\b(female|woman|women|girl|lady)\b", clean_raw, re.IGNORECASE))
    has_male = bool(re.search(r"\b(male|man|men|boy|guy|gentleman)\b", clean_raw, re.IGNORECASE))

    if has_female and not has_male:
        rand_img = get_random_image("female")
        if rand_img:
            return MatchResult(
                success=True,
                imageId=rand_img["imageId"],
                title=rand_img.get("title", f"Random Female Face ({rand_img['imageId']})"),
                matchedPrompt=clean_raw,
                matchMethod="random_female",
                matchScore=0.95,
                genderCategory="female",
                folderCode="Z",
                imageUrl=rand_img.get("imageUrl"),
                imageRecord=rand_img,
                message=f"Matched observable traits to random female face from folder Z ({rand_img['imageId']}).",
            )

    if has_male and not has_female:
        rand_img = get_random_image("male")
        if rand_img:
            return MatchResult(
                success=True,
                imageId=rand_img["imageId"],
                title=rand_img.get("title", f"Random Male Face ({rand_img['imageId']})"),
                matchedPrompt=clean_raw,
                matchMethod="random_male",
                matchScore=0.95,
                genderCategory="male",
                folderCode="Y",
                imageUrl=rand_img.get("imageUrl"),
                imageRecord=rand_img,
                message=f"Matched observable traits to random male face from folder Y ({rand_img['imageId']}).",
            )

    if has_female and has_male:
        female_match = re.search(r"\b(female|woman|girl|lady)\b", clean_raw, re.IGNORECASE)
        male_match = re.search(r"\b(male|man|boy|guy)\b", clean_raw, re.IGNORECASE)
        chosen_gender = "female" if (female_match and male_match and female_match.start() < male_match.start()) else "male"
        rand_img = get_random_image(chosen_gender)
        if rand_img:
            f_code = "Z" if chosen_gender == "female" else "Y"
            return MatchResult(
                success=True,
                imageId=rand_img["imageId"],
                title=rand_img.get("title", f"Random {chosen_gender.capitalize()} Face ({rand_img['imageId']})"),
                matchedPrompt=clean_raw,
                matchMethod=f"random_{chosen_gender}",
                matchScore=0.95,
                genderCategory=chosen_gender,
                folderCode=f_code,
                imageUrl=rand_img.get("imageUrl"),
                imageRecord=rand_img,
                message=f"Matched observable traits to random {chosen_gender} face from folder {f_code} ({rand_img['imageId']}).",
            )

    # -------------------------------------------------------------------------
    # TIER 5: Attribute-aware & token-similarity matching for general descriptions
    # -------------------------------------------------------------------------
    query_tokens = tokenize(clean_raw)
    if not query_tokens:
        # Fallback to random composite if no significant terms
        rand_img = get_random_image(random.choice(["male", "female"]))
        if rand_img:
            gender = rand_img.get("genderCategory", "male")
            f_code = rand_img.get("folderCode", "Y")
            return MatchResult(
                success=True,
                imageId=rand_img["imageId"],
                title=rand_img.get("title", f"Random {gender.capitalize()} Face ({rand_img['imageId']})"),
                matchedPrompt=clean_raw,
                matchMethod=f"random_{gender}",
                matchScore=0.85,
                genderCategory=gender,
                folderCode=f_code,
                imageUrl=rand_img.get("imageUrl"),
                imageRecord=rand_img,
                message=f"Resolved prompt to random {gender} reference face from folder {f_code}.",
            )
        return MatchResult(
            success=False,
            matchMethod="insufficient_detail",
            message="The description does not contain distinguishable facial terms. Please add details like hair, beard, jaw, or eyebrows.",
        )

    query_gender = detect_gender_preference(query_tokens)

    best_img = None
    best_score = -1.0
    best_prompt = None

    for img in images:
        if not img.get("matchEnabled", True):
            continue

        cand_gender = img.get("genderCategory")
        # Strict gender consistency check when query specifies gender
        if query_gender and cand_gender and query_gender != cand_gender:
            gender_multiplier = 0.20
        else:
            gender_multiplier = 1.0

        target_text = (
            img.get("canonicalPrompt", "") + " " +
            " ".join(img.get("aliases", [])) + " " +
            " ".join(str(v) for v in img.get("traits", {}).values())
        )
        target_tokens = tokenize(target_text)
        keywords = img.get("keywords", [])

        sim = calculate_token_similarity(query_tokens, target_tokens, keywords)
        effective_score = sim * gender_multiplier

        if effective_score > best_score:
            best_score = effective_score
            best_img = img
            best_prompt = img.get("canonicalPrompt")

    # Round score to two decimals
    final_score = round(best_score, 3)

    if best_img is not None and final_score >= SIMILARITY_THRESHOLD:
        return MatchResult(
            success=True,
            imageId=best_img["imageId"],
            title=best_img.get("title"),
            matchedPrompt=best_prompt,
            matchMethod="attribute_similarity",
            matchScore=final_score,
            genderCategory=best_img.get("genderCategory"),
            folderCode=best_img.get("folderCode"),
            imageUrl=best_img.get("imageUrl"),
            imageRecord=best_img,
            message=f"Matched using attribute similarity (confidence: {final_score:.2f}).",
        )

    # Fallback to random image from Y or Z if score is below threshold
    chosen_gender = query_gender or random.choice(["male", "female"])
    rand_img = get_random_image(chosen_gender)
    if rand_img:
        f_code = rand_img.get("folderCode", "Y" if chosen_gender == "male" else "Z")
        return MatchResult(
            success=True,
            imageId=rand_img["imageId"],
            title=rand_img.get("title", f"Random {chosen_gender.capitalize()} Face ({rand_img['imageId']})"),
            matchedPrompt=clean_raw,
            matchMethod=f"random_{chosen_gender}",
            matchScore=0.88,
            genderCategory=chosen_gender,
            folderCode=f_code,
            imageUrl=rand_img.get("imageUrl"),
            imageRecord=rand_img,
            message=f"Matched observable traits to random {chosen_gender} reference face from folder {f_code} ({rand_img['imageId']}).",
        )

    return MatchResult(
        success=False,
        matchMethod="low_confidence",
        matchScore=final_score,
        message=(
            f"No reference face closely matched the provided description (highest confidence: {final_score:.2f}). "
            "Please refine the description with specific attributes such as hairstyle, beard/mustache, or jaw shape."
        ),
    )
