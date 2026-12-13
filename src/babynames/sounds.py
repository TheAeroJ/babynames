"""A rough pronunciation key for given names, for finding spellings of the same name.

General-purpose codes such as Soundex and Double Metaphone drop most vowels, so Kate and
Katie, or Maria and Mario, get the same code. In names those vowels matter. A key here has
the consonants in order, the first vowel sound, and how the name ends. Vowels in the middle
are left out, because that is where spellings of one name differ most (Aiden, Aidan, Aidyn;
Catherine, Kathryn).

English spelling is ambiguous: the "g" in Gerald sounds like "j", but not in Gertrude. So
``sound_keys`` returns every plausible key, and two names may match if they share any.
"""

import re
from functools import cache

VOWELS = "aeiouy"

# (pattern, possible sounds), tried in order at each position. Uppercase letters are sounds
# with no letter of their own: X = "ch", S = "sh", T = "th".
_CONSONANTS = [
    (re.compile(pattern), sounds)
    for pattern, sounds in [
        (r"sch", ("sk", "S")),
        (r"tch", ("X",)),
        (r"ch(?=[rl]|ae)", ("k",)),  # Christina, Chloe, Michael
        (r"^ch", ("X", "S")),  # Chelsea, Cheryl
        (r"ch", ("X", "k", "S")),
        (r"sh", ("S",)),
        (r"ph", ("f",)),
        (r"th$", ("T",)),  # Lizeth is not Lizette
        (r"th", ("T", "t")),
        (r"kh", ("k",)),
        (r"gh(?=[aeiouy])", ("g",)),
        (r"gh", ("",)),
        (r"dg(?=[eiy])", ("j",)),
        (r"cqu?|que$", ("k",)),
        (r"qu", ("kw", "k")),
        (r"ck", ("k",)),
        (r"s?c(?=[eiy])", ("s",)),
        (r"c", ("k",)),
        (r"x", ("ks",)),
        (r"g(?=[eiy])", ("j", "g")),
        (r"z", ("s",)),
        (r"q", ("k",)),
        (r"h(?=[aeiouy])", ("h",)),
        (r"h", ("",)),
        (r"[a-z]", None),  # sounds like itself
    ]
]
_STARTS = [
    (re.compile(pattern), replacement)
    for pattern, replacement in [
        (r"^(kn|gn|pn)", "n"),
        (r"^wr", "r"),
        (r"^sean", "shawn"),
        (r"^xz?(?=[aeiouy])", "Z"),
        (r"^z", "Z"),
        (r"^(mack|mck|mac|mc)(?=[ke])", "mak"),
        (r"^mc", "mak"),
        (r"^geo(?=f)", "je"),
    ]
]
# How a name sounds when it ends in a vowel.
_ENDINGS = [
    (re.compile(pattern), sounds)
    for pattern, sounds in [
        (r"ea$", ("i", "ia")),  # Chelsea, Lea
        (r"[iye]+(a|ah)$", ("ia",)),
        (r"o(e|ey|ie|i|y|ee)$", ("oi",)),
        (r"(?<=[aeiouy][^aeiouy])(ay|aye)$", ("ay", "i")),  # Lindsay
        (r"(?<=[aeiouy][^aeiouy][^aeiouy])(ay|aye)$", ("ay", "i")),
        (r"(ay|ae|aye)$", ("ay",)),
        (r"ai$", ("ay", "i")),
        (r"(eigh|iegh|ei|ey|ee|ie|ye|ii|i|y)$", ("i",)),
        (r"(a|ah)+$", ("a",)),
        (r"(o|oh|ow|owe|eau)$", ("o",)),
        (r"(u|ue|ou|oo|ew)$", ("u",)),
        (r"(?<=[^aeiouy])e$", ("",)),  # silent: Katherine
    ]
]
_VOWEL_SOUNDS = [
    (re.compile(pattern), sounds)
    for pattern, sounds in [
        (r"au(?=g)", ("A",)),  # Gauge
        (r"au", ("O",)),
        (r"aw", ("O",)),
        (r"a", ("A",)),
        (r"e[iy]", ("A", "E")),
        (r"e[uw]", ("U",)),
        (r"ea", ("E", "I")),  # Neal, Breanna
        (r"e", ("E",)),
        (r"ie", ("I", "E")),
        (r"[iy]", ("I",)),
        (r"o[ou]", ("U", "O")),
        (r"o", ("O",)),
        (r"u", ("U",)),
    ]
]
_LONG = re.compile(r"a[iye]|e[eaiy]|o[oa]|ie|au(?=ge)")


_GLIDE = re.compile(r"[iy][aou]|eo|oi|oui")  # Brianna, Damion, Leona, Eloise
_MAYBE_GLIDE = re.compile(r"ie|ea|ae")  # Daniel, Breanna, Nathanael


@cache
def sound_keys(name: str) -> frozenset[str]:
    word = name.lower()
    for pattern, replacement in _STARTS:
        word = pattern.sub(replacement, word, count=1)

    endings: tuple[str, ...] = ("",)
    stem = word
    for pattern, sounds in _ENDINGS:
        if m := pattern.search(word):
            if m.start() == 0:
                break  # the whole name is vowels
            endings, stem = sounds, word[: m.start()]
            break

    # Walk the stem, keeping every partial reading.
    readings = {""}
    vowels = 0
    first_vowel = ""
    i = 0
    while i < len(stem):
        ch = stem[i]
        consonant_y = ch == "y" and i == 0 and stem[1:2] and stem[1] in VOWELS
        if ch in VOWELS and not consonant_y:
            j = i
            # A "w" is part of the vowel unless another vowel follows it (Shawn, not Rowan).
            while j < len(stem) and (stem[j] in VOWELS or (stem[j] == "w" and stem[j + 1 : j + 2] not in tuple(VOWELS))):
                j += 1
            if not vowels:
                first_vowel = stem[i:j]
                sounds = next(s for p, s in _VOWEL_SOUNDS if p.match(stem, i))
                readings = {r + s for r in readings for s in sounds}
            # Two vowels said separately add a sound: Christian is not Kristen.
            if _GLIDE.search(stem, i, j):
                readings = {r + "y" for r in readings}
            elif _MAYBE_GLIDE.search(stem, i, j):
                readings |= {r + "y" for r in readings}
            readings = {r + "." for r in readings}  # keeps the l's in Delilah from merging
            vowels += 1
            i = j
            continue
        if ch.isupper():
            sounds, width = (ch,), 1
        else:
            for pattern, sounds in _CONSONANTS:
                if m := pattern.match(stem, i):
                    sounds, width = sounds or (ch,), m.end() - i
                    break
        # Doubled sounds count once.
        readings = {r if s and r.endswith(s[0]) and len(s) == 1 else r + s for r in readings for s in sounds}
        i += width

    # In one-syllable names a silent "e" or a vowel pair changes the vowel: Jan, Jane.
    if vowels == 1 and endings == ("",):
        if re.search(r"[aeiouy][^aeiouy]e$", word) or (_LONG.match(first_vowel) and stem[-1] != stem[-2]):
            endings = ("e",)
    return frozenset(f"{r.replace('.', '')}-{e}" for r in readings for e in endings)


_SILENT_E = re.compile(r"(?<=[aeiouy][^aeiouy])e(?=l[iey]|$)|(?<=[^aeiouy][^aeiouy])e$")  # Kate, Katelyn, Anne
_TWO_SYLLABLES = re.compile(r"i[ao]|ya(?=[^aeiouy])|eo|ie(?=[ln]+$)|ea(?=nn?a)")


def syllables(name: str) -> int:
    """Roughly how many syllables a name has."""
    word = _SILENT_E.sub("", name.lower())
    return max(1, len(re.findall(r"[aeiouy]+", word)) + len(_TWO_SYLLABLES.findall(word)))


def stressed_vowel(name: str) -> str:
    """For names ending in "a", the sound of the vowel before it, which is usually stressed:
    Alana and Alina, Elena and Elaina. Empty for other names."""
    m = re.search(r"([aeiouy]+)[^aeiouy]+ah?$", name.lower())
    if not m or not re.search(r"[aeiouy]", name.lower()[: m.start()]):
        return ""
    return next(s for p, s in _VOWEL_SOUNDS if p.match(m[1]))[0]


def has_stressed_ending(name: str) -> bool:
    """Whether the ending is usually said in full: Christine and Rachelle, not Kristen and Rachel."""
    return bool(re.search(r"(ai|ay|ee|e|i)ne$|een$|elle$|ette$|anne$", name.lower()))
