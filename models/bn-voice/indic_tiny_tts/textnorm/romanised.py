"""Romanised Indic -> native script, word by word (opt-in; stdlib only, never raises).

``to_native(text, lang, mode="native") -> str`` rewrites the romanised Indic words of ``text``
(``mujhe kal ghar jaana hai``) in the native script of ``lang`` before the inference cleaner reads it. It is OFF unless a
caller asks for it: ``normalize_for_inference(text, lang, latin="read", romanised="native"|"auto")`` or the model config
``"frontend": {..., "romanised": "native"|"auto"}``. With the option off nothing here is imported or run.

Words
    A word is a run of ASCII letters not glued to a digit, an apostrophe, ``@``, ``_``, a hyphen or a dotted
    continuation (URLs, e-mails, ``Wi-Fi``, ``don't`` stay). ``"auto"`` also looks at letter+digit chat tokens
    (``2day``, ``gr8``, ``b4``: converted only when they are chat rows) and, for ta, at ``<Latin stem>-<Latin suffix>``
    (``meeting-ku``); under ``"auto"`` the typographic apostrophes U+2019 and U+02BC glue like ``'`` (``can’t`` stays),
    and no word inside a URL, e-mail or file path (``youtube.com/watch?v=``, ``a@b.com``, ``/home/docs``) converts or
    counts in the vote (``_url_like``).

``"native"`` (line level, the rom-native-1.0 behaviour, on the current tables)
    Only lines (``\\n``-separated) whose ``textnorm.script_report`` status is ``romanised_input`` change; any other line
    is returned byte for byte. Inside such a line a word is replaced when its lower-case form is a table key and it is
    neither an ALL-CAPS word of 2+ letters (acronym) nor a word the Latin reader reads as English (a key of the
    language's translit lexicon, or an English word entry of the hi one: ``main``, ``computer``).

``"auto"`` (word level; the languages with a rom-native-2.x table, hi ta bn; the 1.0 languages behave as ``"native"``)
    Each line (``\\n``-separated), and inside it each sentence (cut after ``. ? !`` or the danda followed by space), is
    decided alone: an English sentence next to a romanised one is never voted with it (one exception, ``inherit``: a
    sentence that fails the vote but has no English evidence of its own and at least one Indic answer of its own that is
    not on the English list takes the vote of a clearly romanised neighbour sentence of the same line, so
    ``neend hi nahi aa rahi. Kya karu`` reads ``Kya`` as Hindi; any English word blocks it). The runtime
    (``tts.frontend.textproc``) runs ``"auto"`` on the raw text before it joins lines, so this also holds across line
    breaks. Each line or sentence is classed first:
      * no Latin letter: unchanged;
      * **mostly native** (more own-script letters and signs than Latin letters): a Latin word converts only when it is
        high-confidence Indic: an exact table key with conf >= ``NATIVE_LINE_MIN_CONF``, 3+ letters, not ALL-CAPS,
        not read as English, not an ambiguous word, and not a word of the English list (``dad``, ``candy``) unless it
        is a romanised function word. English words in native text (category A) stay byte for byte;
      * **Latin line**: a vote over its words. Indic evidence: romanised function words (``textnorm.script``
        ``ROMAN_FUNCTION_WORDS``, only those of the language (``FUNCTION_WORDS``: a Hindi ``hum`` is no Tamil evidence),
        plus the canonical spellings chat rows point to; they count even when the Latin reader
        knows them), exact keys (conf 2/3 count 1, conf 1 counts 1/2), chat rows, skeleton / suffix hits (1/2) and
        unknown words with a romanisation cue of ``textnorm.script`` (1/2). English evidence: words of 3+ letters (or
        ALL-CAPS) read as English, and unknown words of 4+ letters that look English (on the English list, a reader word
        after an English suffix is cut, or an English-only ending such as -tion / -ment / -ness). Ambiguous words count
        for neither side. "Strong" Indic words = function words, and conf >= 2 keys / chat rows that are not on the
        English list (``en_words.tsv.gz``: it also holds names and frequent romanised words, so a word on it never makes
        a line Indic alone). The line is **romanised by the vote** when it has a strong word, 3+ words (or
        ``LINE_MIN_CLEAN`` strong words) and Indic > English (or ``LINE_MIN_CLEAN`` strong words and Indic >= English /
        2), or, with no strong word, when its weak evidence (lower-case words of 3+ letters not on the English list that a
        weak rule answers = 1, lower-case unknown words with a cue = 1/2; names are capitalised and do not count) reaches
        ``LINE_MIN_WEAK`` and is at least twice its English evidence; else **romanised by script_report** when ``script_report`` says ``romanised_input`` (ambiguous words then
        stay English, and so does every word of the English list that is not a function word: names and loanwords such as
        ``Mexico``, ``Singh``, ``samosa`` are not converted on that weak evidence, and neither is any conf-1 key: names of
        English text such as ``Azharuddin`` are keys of the big 2.1 tables); else it is an English (or unknown)
        line and is returned byte for byte. English chat abbreviations (``pls``, ``thx``, ``tmrw``, ``b4``: ``en`` rows
        of ``chat.tsv``) are English evidence, never Indic; they expand only in a line romanised by the vote (or with an Indic
        conversion).
    Inside a romanised line each word is decided in this order (the first rule that answers wins):
      1. ALL-CAPS word: kept (acronym), unless it has 4+ letters and 2+ vowels, is not one of the reader's caps words
         (``caps_words.tsv``) and is an exact key with conf >= 2; an ALL-CAPS letter+digit token (``B4``) is no chat word.
         So an ALL-CAPS romanised line is only partly converted (``MUJHE KAL GHAR JAANA HAI`` -> ``मुझे KAL GHAR जाना
         HAI``: the short words stay acronyms for the Latin reader); this is by design, acronyms come first;
      2. chat row (``chat.tsv``: language rows over ``*`` rows; digits allowed in keys): ``en`` rows give the English
         word to the Latin reader (kind ``chat-en``, never Indic evidence), ``native`` rows the native word, ``rom`` rows
         resolve their target through the table, then the skeleton index, then the Latin reader (the target is passed on
         in Latin). Words that go on to the Latin reader keep the writer's capitalisation (``Sooo`` -> ``So``). Ambiguous chat keys
         (``AMBIGUOUS_CHAT``, or a key that is itself an English word: hi ``main``) follow rule 3;
      3. ambiguous word (``amb:<lang>`` on the English list: ``to``, ``me``, ``is``, ``the``): converted (table) only in a
         line romanised by the vote that is clearly Indic (2+ solid strong words and at least twice the English
         words; romanised function words count as solid strong words, as they do in the vote), else left to the Latin
         reader;
      4. a word the Latin reader reads from its own tables (translit lexicon, ``lexicon_tts``, split words) is kept;
      5. exact table key (any conf) -> its native word, except a conf-1 key that looks English (``_english_looking``:
         on the English list, an English-only ending such as -tion, or in ta a final consonant + ``le``; kindle, beetle,
         maple are English loans the big tables list under their English spelling): it goes to the Latin reader;
      6. elongation (a run of 3+ equal letters, ``haiii``, ``sooo``): the variants with each run cut to 1 or 2 letters
         (all-1 first) are tried with rules 4, 5, 2; an English variant is passed on in Latin;
      7. skeleton (``SKELETON_VERSION``: ``thik``/``theek``, ``acha``/``accha``; 3+ letters): the native word of a
         skeleton that all table keys agree on; then the looser tiers of ``SKELETON_TIERS`` (hi/ta: sh/s, vowel pairs,
         aspirate h; bn: sh/s, then a/o), used as ``TIER_POLICY`` says per language: ``"open"`` like a skeleton hit
         (ta, bn), ``"off"`` (hi: on held-out words its loose tier is right less often than the Latin reader) or
         ``"gated"``: the hit passes the context gate only, a solid Indic neighbour (native script, or a word converted
         without context) or 2+ solid strong words in the line. A skeleton or tier answer must keep every long vowel
         the writer doubled (``_long_vowels_kept``: hi aa/ee, ta aa/ee, bn aa; ``raat`` never gets a short-a native),
         in hi add no geminate the writer did not double (``_geminates_kept``: ``Makar`` is not मक्कार) and in ta spell
         no long i inside the word the writer typed short (``_ta_short_i_kept``: ``ithu`` is not ஈது). ta table and
         skeleton answers drop a final sandhi consonant the writer did not type (``_ta_sandhi_cut``: ஆந்திரப் -> ஆந்திர);
      8. ta only: English stem + Tamil suffix (``officela``, ``meeting-ku``; ``ta.suffix.tsv``, longest suffix first):
         the whole word is not English and not a table key, the stem (3+ letters) is read as English and not
         ambiguous; the stem is read by the Latin reader and the native suffix joined (``join=direct|u|sign``). The
         suffixes that are also English endings (``le ee um gal kal ngal``: kindle, needle, trustee) never split a word of
         the English list or follow a consonant-final stem (``office-le`` after a hyphen still works);
      9. a doubled hyphen word (``kabhi-kabhi``) is decided once on its half and repeated.
      Anything else is left to the cleaner and the Latin reader as before.
    ``to_native_count`` also returns the number of Indic words converted. Chat spellings and elongations that only give
    an English reading (``pls`` -> please) do not count and are applied only next to an Indic conversion: a line or
    sentence with no Indic word converted is returned byte for byte, so the text never changes while the count is 0. The runtime warns
    ``romanised_input`` once per call when it is >= 1.

Only the TTS text changes: ASR labels (``textnorm.latin.spoken_form(...).label_text``) stay the translit ones.

Data (``_data/romanised/``, see its NOTICE; read lazily, never at ``import textnorm``)
    ``<lang>.tsv.gz``: ``#rom-native-2.1<TAB>roman<TAB>native<TAB>conf`` rows, then ``#index<TAB><name>`` sections of
    precomputed skeleton / tier indexes (``ikey<TAB>rep``) (hi, ta, bn; 2.0 = the same rows without indexes, still
    read) or ``#rom-native-1.0<TAB>roman<TAB>native`` (gu kn ml mr pa te); ``en_words.tsv.gz`` (``#en-list-1.0 word zipf flag``), ``chat.tsv``
    (``#chat-1.0 lang chat target kind``), ``ta.suffix.tsv`` (``#ta-suffix-1.0 latin_suffix native_suffix min_stem
    note``). A missing or unreadable file only switches its rule off. The environment variable
    ``INDIC_TTS_ROMANISED_DIR`` (EVAL ONLY, never set it in a deployment; read at load time, not at import) points mode
    ``"auto"`` at another complete data folder (used to score the leak-free eval build); mode ``"native"`` always reads
    ``TABLE_DIR``. The caches follow the folder in use, so while it is set, alternating ``"native"`` and ``"auto"``
    calls reload the tables each time (slow, still correct).
"""
from __future__ import annotations

import gzip
import itertools
import os
from array import array
from collections.abc import Mapping
import re
import unicodedata

ROMANISED_VERSION = "rom-native-2.1"
#: table format versions the loader accepts (2.1: hi ta bn, conf column + precomputed skeleton indexes, compact
#: in-memory form; 2.0: the same rows without indexes; 1.0: the other languages)
TABLE_VERSIONS = ("rom-native-2.1", "rom-native-2.0", "rom-native-1.0")
#: languages with a shipped table (each passed a test-sentence check: see _data/romanised/NOTICE)
ROMANISED_LANGS = ("bn", "gu", "hi", "kn", "ml", "mr", "pa", "ta", "te")
ROMANISED_MODES = ("native", "auto")
TABLE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "_data", "romanised")
#: environment variable naming another complete data folder for mode "auto" only (eval only); read at load time
DIR_ENV = "INDIC_TTS_ROMANISED_DIR"
SKELETON_VERSION = "romkey-1"
#: least table conf of a Latin word converted inside a mostly native-script line
NATIVE_LINE_MIN_CONF = 2
#: a Latin line with this many strong Indic words not on the English list is romanised when Indic >= English / 2
LINE_MIN_CLEAN = 2
#: a Latin line with no strong word is romanised when its weak Indic evidence (lower-case table / skeleton / suffix hits
#: of 3+ letters not on the English list = 1, lower-case unknown words with a romanisation cue = 1/2) reaches this and is
#: at least twice its English evidence
LINE_MIN_WEAK = 3
#: the romanised function words of ``textnorm.script.ROMAN_FUNCTION_WORDS`` that count as Indic evidence in each "auto"
#: language (a Hindi ``hum`` / ``aap`` is no Tamil or Bengali evidence); bn also has kal, bhai, accha, thik
FUNCTION_WORDS = {
    "hi": frozenset((
        "hai hain nahi nahin kya kyun kyu mein hoon kaise kaisa kaun kahan kab kitna abhi phir lekin aur mujhe tumhe "
        "tumhara hum tum aap ghar kal aaj karna karo karke kiya kiye hua hota hoti hote raha rahi rahe bhi bahut accha "
        "acha theek thik bilkul kuch koi mera meri mere apna apni tera teri tha thi jaana jana jaao chalo dekho bolo suno "
        "batao samajh pata matlab zaroor bhai yaar dost").split()),
    "ta": frozenset((
        "irukku iruku irukkum irukkunga illa illai vandhu vanthu vandha enna epdi eppadi romba seri sari nalla nalladhu "
        "perusa periya chinna onnum onnu athu adhu ithu idhu itha atha unga enga ungal ungalukku peyar neenga naangal "
        "enakku evvalavo evlo eppo inge pogiren varen varugiren nanri vanakkam sollu sollungal paarunga venum vendam "
        "theriyum theriyuma innikku naalai naalaikku indru migavum").split()),
    "bn": frozenset((
        "ami tumi amra apni amar tomar apnar theke korbo korchi korechi korechhi achi hobe jabo jachchi kothay keno "
        "tomake amake ekhon ekhane okhane khub bhalo ekta kichu dhonnobad kal bhai accha acha thik theek").split()),
}
#: entries of the per-language cache of ``_Lang.english`` before it is cleared
ENGLISH_CACHE_MAX = 4096
#: chat keys that are also common words or letters: converted only next to an Indic word in a romanised line
AMBIGUOUS_CHAT = {"hi": frozenset(("h", "hu", "bs")), "ta": frozenset(("nan",)), "bn": frozenset(("tk",))}

#: an ASCII-letter word not glued to digits, apostrophes, @ _ - or a dotted continuation (URL / e-mail / initials)
_WORD = re.compile(r"(?<![A-Za-z0-9'@_\-.])[A-Za-z]+(?![A-Za-z0-9'@_\-]|\.[A-Za-z0-9])")
#: Latin letters with accents (U+00C0-U+024F) and combining marks (U+0300-U+036F): part of a word, never a boundary
_ACCENTED = chr(0xC0) + "-" + chr(0x24F) + chr(0x300) + "-" + chr(0x36F)
#: typographic apostrophes (U+2019 right single quotation mark, U+02BC modifier letter apostrophe): glue like ``'``
#: under "auto" (``can’t`` stays whole); ``_WORD`` ("native") keeps the v1.4 behaviour
_APOS = chr(0x2019) + chr(0x2BC)
#: "auto": the same, but also letters + digits (a chat token such as 2day / gr8) or one ``stem-suffix`` pair; an accented
#: Latin letter or a typographic apostrophe next to a word keeps it whole (``Pokémon``, ``José``, ``can’t`` are not cut).
#: Linear time: one letter/digit run per start (``[A-Za-z0-9]+``, no nested quantifier); runs without a letter (``2024``)
#: are matched and then skipped by ``_auto_tokens``
_AUTO_TOKEN = re.compile(r"(?<![A-Za-z0-9'@_\-." + _ACCENTED + _APOS + r"])(?:[A-Za-z]+-[A-Za-z]+|[A-Za-z0-9]+)"
                         r"(?![A-Za-z0-9'@_\-" + _ACCENTED + _APOS + r"]|\.[A-Za-z0-9])")


#: "auto": a whitespace-delimited chunk is URL-like (never converted, never a vote) when it holds ``://`` or ``:\\``,
#: starts with ``www.`` / ``/`` / ``~/`` / ``./`` / ``../`` (after opening brackets or quotes), or holds ``/`` or ``@``
#: together with a dotted name (``x.tld/watch``, ``docs/a.pdf``, ``name@mail.com``). Each check is one linear scan.
_CHUNK = re.compile(r"\S+")
_DOTTED = re.compile(r"[A-Za-z0-9]\.[A-Za-z0-9]")
_URL_START = ("www.", "/", "~/", "./", "../")
_OPENERS = "([{<\"'"


def _url_like(chunk: str) -> bool:
    if "://" in chunk or ":\\" in chunk or chunk.lstrip(_OPENERS).lower().startswith(_URL_START):
        return True
    if "/" in chunk and _DOTTED.search(chunk):
        return True
    at = chunk.find("@")
    return at >= 0 and _DOTTED.search(chunk, at) is not None


def _url_spans(line: str) -> list:
    """``(start, end)`` of the URL-like chunks of ``line`` (``_url_like``)."""
    return [m.span() for m in _CHUNK.finditer(line) if _url_like(m.group(0))]


def _auto_tokens(line: str, spans=None) -> list:
    """The ``_AUTO_TOKEN`` matches of ``line`` that hold a letter and are not inside a URL-like chunk."""
    if spans is None:
        spans = _url_spans(line)
    toks, j = [], 0
    for m in _AUTO_TOKEN.finditer(line):  # tokens and spans both in order: one merge pass
        while j < len(spans) and spans[j][1] <= m.start():
            j += 1
        if not m.group(0).isdigit() and not (j < len(spans) and spans[j][0] <= m.start()):
            toks.append(m)
    return toks
_ELONG = re.compile(r"(.)\1\1+")
#: "auto" votes per sentence: a line is cut after sentence-final punctuation (``. ? !`` or the danda) followed by space
_SENTENCE_GAP = re.compile(r"(?<=[.?!" + chr(0x0964) + r"])(\s+)")


def _sentences(line: str) -> list:
    """``line`` cut into sentences, each with the space after its stop (``"".join`` gives ``line`` back)."""
    parts = _SENTENCE_GAP.split(line)
    return [parts[i] + (parts[i + 1] if i + 1 < len(parts) else "") for i in range(0, len(parts), 2)]
_VOWELS = frozenset("aeiou")
_TABLES: dict = {}
_AUTO: dict = {}
_SHARED: dict = {}
_LOADED_DIR: list = [None]
#: ablation switches for offline evaluation only (skeleton, gate, suffix, elongation, chat, inherit, ...);
#: always empty at runtime
_DISABLED: set = set()

_SKEL_VARIANTS = (("chh", "c"), ("ch", "c"), ("ck", "k"), ("ph", "f"), ("x", "ks"), ("q", "k"), ("w", "v"),
                  ("z", "j"))


def skeleton(word: str) -> str:
    """Spelling-variant key of a romanised word ("" when it has no a-z letter). Deterministic, pure.
    Same function as ``tools.codemix.romkey.skeleton`` (a parity test pins them)."""
    s = "".join(c for c in word.lower() if "a" <= c <= "z")
    for a, b in _SKEL_VARIANTS:
        s = s.replace(a, b)
    s = s.replace("ee", "i").replace("oo", "u")
    out = []
    for c in s:
        if not out or out[-1] != c:
            out.append(c)
    return "".join(out)


def _dedup(s: str) -> str:
    out = []
    for c in s:
        if not out or out[-1] != c:
            out.append(c)
    return "".join(out)


def _vowel_pairs(s: str) -> str:
    """ai/ae/ei/ay(+consonant or end) -> e, au/ou/ow(+consonant or end) -> o."""
    out, i, n = [], 0, len(s)
    while i < n:
        two = s[i:i + 2]
        cons_next = i + 2 >= n or s[i + 2] not in _VOWELS
        if two in ("ai", "ae", "ei") or (two == "ay" and cons_next):
            out.append("e")
            i += 2
        elif two in ("au", "ou") or (two == "ow" and cons_next):
            out.append("o")
            i += 2
        else:
            out.append(s[i])
            i += 1
    return "".join(out)


def _loose_key(word: str) -> str:
    """Tier-2 key (hi, ta): the skeleton with sh -> s, vowel pairs merged and the h of aspirates dropped (held-out
    Dakshina hi: precision about 0.65 on words that are not exact keys; see the data README)."""
    s = _vowel_pairs(skeleton(word).replace("sh", "s"))
    s = "".join(c for i, c in enumerate(s) if not (c == "h" and i > 0 and (s[i - 1] not in _VOWELS or i == len(s) - 1)))
    return _dedup(s)


def _bn_sh_key(word: str) -> str:
    """bn tier 2: the skeleton with sh -> s (held-out precision 0.925)."""
    return _dedup(skeleton(word).replace("sh", "s"))


def _bn_ao_key(word: str) -> str:
    """bn tier 3: tier 2 with the inherent vowel a/o merged (korbo/karbo; held-out precision about 0.83)."""
    return _dedup(_bn_sh_key(word).replace("a", "o"))


#: extra skeleton tiers per language (tried in order after the skeleton; each index needs all its keys to agree)
SKELETON_TIERS = {"hi": (_loose_key,), "ta": (_loose_key,), "bn": (_bn_sh_key, _bn_ao_key)}
#: how "auto" uses the tier hits of a language: "gated" (context gate of rule 7), "open" (like a skeleton hit) or "off"
TIER_POLICY = {"hi": "off", "ta": "open", "bn": "open"}
#: names of the key functions in a 2.1 file's ``#index<TAB>name`` sections
INDEX_NAMES = {skeleton: "skeleton:" + SKELETON_VERSION, _loose_key: "loose", _bn_sh_key: "bn_sh", _bn_ao_key: "bn_ao"}


def index_functions(lang: str) -> tuple:
    """The key functions of the indexes of ``lang``, in lookup order: the skeleton, then the tiers."""
    return (skeleton,) + tuple(SKELETON_TIERS.get(lang, ()))


def index_lines(rows, fn, min_share: float = 1.0) -> list:
    """Lines ``ikey<TAB>rep`` (sorted) of the 2.1 index of key function ``fn`` over ``rows`` = iterable of
    (roman, native, exact_only, weight): one line per index key whose (not exact-only) keys give one native word with
    at least ``min_share`` of the group's weight (1.0 = all keys agree: the rule ``_Lang._index`` applies when it
    derives an index from a 2.0 file); ``rep`` = the smallest key of that native, empty when it equals ``ikey``."""
    groups: dict = {}
    for rom, nat, exact_only, w in rows:
        if exact_only:
            continue
        k = fn(rom)
        if k:
            g = groups.setdefault(k, {})
            cur = g.get(nat)
            g[nat] = (w, rom) if cur is None else (cur[0] + w, min(cur[1], rom))
    out = []
    for k in sorted(groups):
        g = groups[k]
        nat, (w, rep) = max(g.items(), key=lambda kv: (kv[1][0], kv[0]))
        if len(g) == 1 or w >= min_share * sum(v[0] for v in g.values()):
            out.append(f"{k}\t{'' if rep == k else rep}")
    return out


class _Sorted(Mapping):
    """Read-only mapping over ``key<TAB>...`` lines (sorted by key, ASCII keys) held in a slice ``[lo, hi)`` of ONE
    shared bytes blob (the decompressed file), with a 4-byte line offset per row: binary search, no Python object per
    row (format 2.1; RAM about the raw text size). Recent lookups are cached (bounded)."""

    __slots__ = ("blob", "offs", "cache")
    CACHE_MAX = 4096

    def __init__(self, blob: bytes, lo: int = 0, hi=None):
        hi = len(blob) if hi is None else hi
        self.blob, self.cache = blob, {}
        offs = array("I", [lo])
        start = lo
        while start < hi:  # line starts, computed per 1 MB chunk (bounded transient memory)
            end = blob.rfind(b"\n", start, min(hi, start + (1 << 20))) + 1
            if end <= start:
                end = blob.find(b"\n", start, hi) + 1 or hi
            parts = blob[start:end].split(b"\n")
            if parts[-1] == b"":
                parts.pop()
            offs.extend(itertools.islice(itertools.accumulate((len(x) + 1 for x in parts), initial=offs[-1]), 1, None))
            start = end
        self.offs = offs

    def __len__(self):
        return len(self.offs) - 1

    def find(self, key: str) -> int:
        """Row number of ``key`` or -1."""
        hit = self.cache.get(key)
        if hit is not None:
            return hit
        try:
            kb = key.encode("ascii")
        except UnicodeEncodeError:
            return -1
        blob, offs = self.blob, self.offs
        lo, hi = 0, len(offs) - 1
        found = -1
        while lo < hi:
            mid = (lo + hi) >> 1
            s = offs[mid]
            k = blob[s:blob.index(b"\t", s)]
            if k < kb:
                lo = mid + 1
            elif k > kb:
                hi = mid
            else:
                found = mid
                break
        if len(self.cache) >= self.CACHE_MAX:
            self.cache.clear()
        self.cache[key] = found
        return found

    def fields(self, i: int) -> list:
        return self.blob[self.offs[i]:self.offs[i + 1] - 1].decode("utf-8").split("\t")

    def value(self, i: int):
        return self.fields(i)[1]

    def __getitem__(self, key):
        i = self.find(key) if isinstance(key, str) else -1
        if i < 0:
            raise KeyError(key)
        return self.value(i)

    def __contains__(self, key):
        return isinstance(key, str) and self.find(key) >= 0

    def __iter__(self):
        blob, offs = self.blob, self.offs
        for i in range(len(self)):
            s = offs[i]
            yield blob[s:blob.index(b"\t", s)].decode("ascii")


class _Rows(_Sorted):
    """roman -> native over the rows section of a 2.1 file (lines ``roman<TAB>native<TAB>conf``)."""

    __slots__ = ()

    def conf_of(self, key: str, default=2):
        i = self.find(key)
        if i < 0:
            return default
        c = self.fields(i)[2][:1]
        return int(c) if c in ("1", "2", "3") else 2

    def exact_only(self, i: int) -> bool:
        return self.fields(i)[2].endswith("e")


class _ConfView:
    """``.get(key, default)`` -> conf of a ``_Rows`` row (the dict interface the rules use)."""

    __slots__ = ("rows",)

    def __init__(self, rows: _Rows):
        self.rows = rows

    def get(self, key, default=None):
        return self.rows.conf_of(key, default)


class _Index(_Sorted):
    """index key -> native over a ``#index`` section of a 2.1 file (lines ``ikey<TAB>rep``; the native word is the
    row of ``rep``, or of ``ikey`` itself when ``rep`` is empty)."""

    __slots__ = ("rows",)

    def __init__(self, blob: bytes, lo: int, hi: int, rows: _Rows):
        super().__init__(blob, lo, hi)
        self.rows = rows

    def value(self, i: int):
        ikey, rep = self.fields(i)[:2]
        return self.rows[rep or ikey]


def table_dir() -> str:
    """The data folder of mode ``"auto"``: ``$INDIC_TTS_ROMANISED_DIR`` when set (offline evaluation only), else
    ``TABLE_DIR``. Mode ``"native"`` always reads ``TABLE_DIR``."""
    return os.environ.get(DIR_ENV) or TABLE_DIR


def _sync_dir(d: str) -> str:
    if _LOADED_DIR[0] != d:  # another folder: drop everything loaded from the previous one
        _TABLES.clear()
        _AUTO.clear()
        _SHARED.clear()
        _LOADED_DIR[0] = d
    return d


def _read_table(path: str):
    """(roman -> native, roman -> conf, version, indexes) of one table file; ValueError on an unknown header.
    2.1: compact ``_Rows`` / ``_ConfView`` and ``indexes`` = {name: ``_Index``} of its ``#index`` sections; 1.0 / 2.0:
    dicts and ``indexes`` = {} (exact-only rows, conf ``<n>e``, are then listed under the key ``"exact_only"``)."""
    with open(path, "rb") as f:
        data = gzip.decompress(f.read())
    nl = data.find(b"\n")
    header = data[:nl if nl >= 0 else len(data)].decode("utf-8")
    version = next((v for v in TABLE_VERSIONS if header.startswith("#" + v + "\t")), None)
    if version is None:
        raise ValueError(f"romanised table {path}: header {header!r} is not one of {TABLE_VERSIONS}")
    if version == "rom-native-2.1":  # sections share the one blob: no copies
        if not data.endswith(b"\n"):
            data += b"\n"
        bounds, pos = [], nl + 1
        while True:
            j = data.find(b"\n#index\t", pos - 1)
            if j < 0:
                bounds.append((pos, len(data)))
                break
            bounds.append((pos, j + 1))
            pos = data.index(b"\n", j + 1) + 1
            bounds.append(data[j + 8:pos - 1].decode("ascii"))
        rows = _Rows(data, *bounds[0])
        indexes = {bounds[i]: _Index(data, *bounds[i + 1], rows) for i in range(1, len(bounds), 2)}
        return rows, _ConfView(rows), version, indexes
    body = data[nl + 1:] if nl >= 0 else b""
    del data
    tab, conf, exact_only = {}, {}, set()
    for line in body.decode("utf-8").split("\n"):
        parts = line.split("\t")
        if len(parts) >= 2 and parts[0] and parts[1]:
            tab[parts[0]] = parts[1]
            c = parts[2] if len(parts) >= 3 else ""
            conf[parts[0]] = int(c[:1]) if c[:1] in ("1", "2", "3") else 2
            if c.endswith("e"):
                exact_only.add(parts[0])
    return tab, conf, version, ({"exact_only": exact_only} if exact_only else {})


def _load(lang: str, d: str) -> tuple:
    _sync_dir(d)
    hit = _TABLES.get(lang)
    if hit is not None:
        return hit
    res = ({}, {}, None, {})
    path = os.path.join(d, f"{lang}.tsv.gz")
    if lang in ROMANISED_LANGS and os.path.exists(path):
        try:
            res = _read_table(path)
        except (OSError, EOFError, UnicodeDecodeError, ValueError, IndexError):
            res = ({}, {}, None, {})  # the option then leaves the text unchanged
    _TABLES[lang] = res
    return res


def load_table(lang: str, auto: bool = False) -> dict:
    """roman -> native table of ``lang`` (loaded once per data folder; ``{}`` for a language without a table, or when
    the file cannot be read or has another version header: that result is cached too, so a broken file is tried
    once, not per call). ``auto=True``: the folder of mode ``"auto"`` (``table_dir()``), else ``TABLE_DIR``."""
    return _load(lang, table_dir() if auto else TABLE_DIR)[0]


def table_version(lang: str, auto: bool = False):
    """``"rom-native-2.1"`` / ``"rom-native-2.0"`` / ``"rom-native-1.0"`` of the loaded table of ``lang``, or None."""
    return _load(lang, table_dir() if auto else TABLE_DIR)[2]


def _read_as_english(key: str, lang: str) -> bool:
    """``key`` is read by the Latin reader from a translit lexicon (the language's own, or a word of the hi one)."""
    from ._translit import core as _tc

    if key in _tc.load_lexicon(lang):
        return True
    hit = _tc.load_lexicon("hi").get(key)
    return hit is not None and hit != _tc.spell_letters(key, "hi")


def _convert_line(line: str, lang: str, tab: dict) -> str:
    """``"native"``: every table word of a romanised_input line (see the module docstring)."""
    def sub(m):
        word = m.group(0)
        if len(word) >= 2 and word.isupper():
            return word
        key = word.lower()
        native = tab.get(key)
        if native is None or _read_as_english(key, lang):
            return word
        return native

    return _WORD.sub(sub, line)


# ---------------------------------------------------------------- "auto" data
def _shared(name: str) -> dict:
    """``en``: word -> frozenset of amb langs; ``chat``: {lang: {chat: (target, kind)}}; ``ta.suffix``: {"rows": [...]}.
    Once per data folder; a missing or unreadable file gives {} (its rule is then off)."""
    d = _sync_dir(table_dir())
    got = _SHARED.get(name)
    if got is not None:
        return got
    out: dict = {}
    try:
        if name == "en":
            with gzip.open(os.path.join(d, "en_words.tsv.gz"), "rt", encoding="utf-8") as f:
                if f.readline().startswith("#en-list-1."):
                    for line in f:
                        p = line.rstrip("\n").split("\t")
                        if p[0]:
                            flag = p[2] if len(p) >= 3 else ""
                            out[p[0]] = frozenset(flag[4:].split(",")) if flag.startswith("amb:") else frozenset()
        elif name == "chat":
            with open(os.path.join(d, "chat.tsv"), encoding="utf-8") as f:
                if f.readline().startswith("#chat-1."):
                    for line in f:
                        p = line.rstrip("\n").split("\t")
                        if len(p) == 4 and p[1] and p[2] and p[3] in ("rom", "en", "native"):
                            out.setdefault(p[0], {})[p[1]] = (p[2], p[3])
        elif name == "ta.suffix":
            rows = []
            with open(os.path.join(d, "ta.suffix.tsv"), encoding="utf-8") as f:
                if f.readline().startswith("#ta-suffix-1."):
                    for line in f:
                        p = line.rstrip("\n").split("\t")
                        if len(p) >= 4 and p[0].isascii() and p[0].isalpha() and p[1] and p[2].isdigit():
                            join = "direct"
                            for part in (p[3] if len(p) >= 4 else "").split(";"):  # note: "join=<rule>; ..."
                                part = part.strip()
                                if part.startswith("join="):
                                    join = part[5:].strip()
                            rows.append((p[0], p[1], int(p[2]), join))
            rows.sort(key=lambda r: (-len(r[0]), r[0]))
            out = {"rows": rows}
    except (OSError, EOFError, UnicodeDecodeError, ValueError, IndexError):
        out = {}
    _SHARED[name] = out
    return out


class _Lang:
    """Everything "auto" needs for one language (built once per data folder)."""

    def __init__(self, lang: str):
        from .script import ROMAN_FUNCTION_WORDS

        self.lang = lang
        self.tab, self.conf, self.version, indexes = _load(lang, table_dir())
        self._exact_only = indexes.get("exact_only", ())
        # a 2.1 file carries the indexes (same lines as index_lines); otherwise, or when its index names are not the
        # ones this runtime uses, they are derived here
        idx = [indexes.get(INDEX_NAMES[fn]) for fn in index_functions(lang)]
        if any(i is None for i in idx):
            idx = [self._index(fn) for fn in index_functions(lang)]
        self.skel = idx[0]
        self.tiers = list(zip(SKELETON_TIERS.get(lang, ()), idx[1:]))
        self.tier_policy = TIER_POLICY.get(lang, "gated")
        self.en = _shared("en")
        self.amb = frozenset(w for w, langs in self.en.items() if lang in langs)
        chat = _shared("chat")
        self.chat = {**chat.get("*", {}), **chat.get(lang, {})}
        self.suffix = _shared("ta.suffix").get("rows", []) if lang == "ta" else []
        # romanised Indic words for the vote: the function words of textnorm.script and the canonical spellings the
        # chat rows point to (rom targets such as naan / romba / bhalo, which the Latin reader already reads right)
        self.function_words = FUNCTION_WORDS.get(lang, ROMAN_FUNCTION_WORDS) | frozenset(
            t for t, kind in chat.get(lang, {}).values() if kind == "rom")
        from . import _caps_words as _cw

        self.reader_words = frozenset(_cw.LEXICON_TTS.get(lang, {})) | frozenset(_cw.SPLIT_WORDS)
        self.caps_words = (frozenset(_cw.KEEP_AS_WORD) | frozenset(_cw.KEEP_AS_WORD_NATIVE)
                           | frozenset(_cw.SPELL_LETTERS))
        self._english: dict = {}

    def _index(self, fn) -> dict:
        """key function -> native for the keys of the table whose natives all agree (skeleton index semantics);
        exact-only rows are not indexed."""
        groups: dict = {}
        tab = self.tab
        if isinstance(tab, _Rows):
            items = ((tab.fields(i)[:3]) for i in range(len(tab)))
            items = ((r, n) for r, n, c in items if not c.endswith("e"))
        else:
            items = ((r, n) for r, n in tab.items() if r not in self._exact_only)
        for rom, nat in items:
            k = fn(rom)
            if k:
                groups.setdefault(k, set()).add(nat)
        return {k: next(iter(g)) for k, g in groups.items() if len(g) == 1}

    def english(self, key: str) -> bool:
        """Read by the Latin reader from its own tables (translit lexicon, ``lexicon_tts``, split words; cached)."""
        hit = self._english.get(key)
        if hit is None:
            if len(self._english) >= ENGLISH_CACHE_MAX:  # bounded like _Sorted.cache (long-running servers)
                self._english.clear()
            hit = self._english[key] = _read_as_english(key, self.lang) or key in self.reader_words
        return hit


def _auto_data(lang: str) -> _Lang:
    _sync_dir(table_dir())
    got = _AUTO.get(lang)
    if got is None:
        got = _AUTO[lang] = _Lang(lang)
    return got


# ---------------------------------------------------------------- "auto" word rules
_VIRAMA_TA = chr(0x0BCD)
_NGA_TA = chr(0x0B99)
_KA_TA = chr(0x0B95)
_VA_TA = chr(0x0BB5)
_YA_TA = chr(0x0BAF)
_U_SIGN_TA = chr(0x0BC1)
#: Tamil independent vowel -> its dependent vowel sign ("" for the inherent a)
_TA_SIGN = {chr(0x0B85): "", chr(0x0B86): chr(0x0BBE), chr(0x0B87): chr(0x0BBF), chr(0x0B88): chr(0x0BC0),
            chr(0x0B89): chr(0x0BC1), chr(0x0B8A): chr(0x0BC2), chr(0x0B8E): chr(0x0BC6), chr(0x0B8F): chr(0x0BC7),
            chr(0x0B90): chr(0x0BC8), chr(0x0B92): chr(0x0BCA), chr(0x0B93): chr(0x0BCB), chr(0x0B94): chr(0x0BCC)}
_TA_FRONT = frozenset((chr(0x0BBF), chr(0x0BC0), chr(0x0BC6), chr(0x0BC7), chr(0x0BC8)))  # i ii e ee ai: y glide


def _ta_join(stem: str, suf: str, join: str) -> str:
    """Native Tamil stem + native suffix by the suffix row's join rule (see ``ta.suffix.tsv``)."""
    if not stem:
        return suf
    ends_virama = stem.endswith(_VIRAMA_TA)
    if ends_virama and stem[-2:-1] == _NGA_TA and join in ("u", "sign"):
        stem = stem + _KA_TA + _VIRAMA_TA  # meeting: the final nga takes its ka (மீட்டிங்கு, மீட்டிங்கா)
    if join == "u":
        return (stem[:-1] + _U_SIGN_TA + suf) if ends_virama else stem + suf
    if join == "sign" and suf[:1] in _TA_SIGN:
        sign = _TA_SIGN[suf[0]]
        if ends_virama:
            return stem[:-1] + sign + suf[1:]
        glide = _YA_TA if stem[-1:] in _TA_FRONT else _VA_TA
        return stem + glide + sign + suf[1:]
    return stem + suf


def _elong_variants(key: str) -> list:
    """Variants of ``key`` with each run of 3+ equal letters cut to 1, then 2 letters (at most 8, all-1 first)."""
    runs = list(_ELONG.finditer(key))[:3]
    out = []
    for lens in itertools.product((1, 2), repeat=len(runs)) if runs else ():
        parts, pos = [], 0
        for m, n in zip(runs, lens):
            parts.append(key[pos:m.start()])
            parts.append(m.group(1) * n)
            pos = m.end()
        parts.append(key[pos:])
        v = "".join(parts)
        if v not in out:
            out.append(v)
    return out


def _resolve_rom(target: str, d: _Lang) -> str:
    """A chat ``rom`` target: table, then skeleton index, else the target itself in Latin (for the Latin reader)."""
    nat = d.tab.get(target)
    if nat is None and "skeleton" not in _DISABLED:
        nat = d.skel.get(skeleton(target))
    return target if nat is None else nat


def _chat(key: str, d: _Lang):
    """(output, ambiguous) of the chat row of ``key``, or None."""
    row = d.chat.get(key)
    if row is None:
        return None
    target, kind = row
    amb = key in AMBIGUOUS_CHAT.get(d.lang, ()) or (kind != "en" and (key in d.en or d.english(key)))
    return (_resolve_rom(target, d) if kind == "rom" else target), amb


#: glued suffixes that are also common English word endings (kindle, needle, trustee, album, fungal, tickle): never cut
#: after a consonant-final stem, and never in a word of the English list. The a / la / ku rows keep Tanglish forms
#: (``buttona``, ``desktopa``) that are on that list. ``X-le`` after a hyphen is not affected (``_ta_hyphen``).
_ENGLISH_ENDING_SUFFIXES = frozenset(("le", "ee", "um", "gal", "kal", "ngal"))


def _suffix(key: str, d: _Lang):
    """ta: native reading of a glued English stem + Tamil suffix (``officela``), or None."""
    from ._translit import core as _tc

    if key in d.tab or d.english(key):
        return None  # a whole English word or a table key is never split (table, album, coffee)
    for suf, nsuf, min_stem, join in d.suffix:
        if key.endswith(suf):
            stem = key[: len(key) - len(suf)]
            if suf in _ENGLISH_ENDING_SUFFIXES and (key in d.en or stem[-1:] not in _VOWELS):
                continue
            if len(stem) >= max(min_stem, 3) and stem not in d.amb and d.english(stem):
                return _ta_join(_tc.translit_word(stem, d.lang), nsuf, join)
    return None


def _ta_hyphen(stem: str, suf: str, d: _Lang):
    """ta ``<English stem>-<Tamil suffix>`` (meeting-ku) -> native, or None."""
    if not d.suffix or "suffix" in _DISABLED:
        return None
    from ._translit import core as _tc

    s, k = stem.lower(), suf.lower()
    if (stem.isupper() and len(stem) >= 2) or not d.english(s) or s in d.amb:
        return None
    for sx, nsuf, _min, join in d.suffix:
        if sx == k:
            return _ta_join(_tc.translit_word(s, d.lang), nsuf, join)
    return None


#: ta: "C + le" at the end of a word (kindle, beetle, maple, apostle): English spelling (a silent e after a syllabic l);
#: romanised Tamil writes that sound as -il / -ul, and its -le words have a vowel or l before it (ulle, balle)
_TA_EN_LE = re.compile(r"[b-df-hj-km-np-tv-z]le$")


def _english_looking(key: str, d: _Lang) -> bool:
    """A spelling that looks English: on the English list (not a romanised function word), an English-only ending
    (-tion, -ment, ...; 6+ letters) or, in ta, a final consonant + ``le``. Used to hold back weak (conf-1) table rows:
    the big tables hold English loans under their English spelling (Aksharantar), and conf 1 is too little evidence to
    read such a word as Indic."""
    if key in d.function_words:
        return False
    return (key in d.en or (len(key) >= 6 and key.endswith(_EN_ENDINGS))
            or (d.lang == "ta" and _TA_EN_LE.search(key) is not None))


#: long vowels a writer marks by doubling the letter, and the native letters / signs that can spell each (per language)
_LONG_VOWELS = {
    "hi": (("aa", frozenset((chr(0x0906), chr(0x093E)))), ("ee", frozenset((chr(0x0908), chr(0x0940))))),
    "bn": (("aa", frozenset((chr(0x0986), chr(0x09BE)))),),  # no ee: Bengali spells a long-sounding i with i too
    "ta": (("aa", frozenset((chr(0x0B86), chr(0x0BBE)))),
           ("ee", frozenset((chr(0x0B88), chr(0x0BC0), chr(0x0B8F), chr(0x0BC7))))),
}


def _long_vowels_kept(key: str, nat: str, lang: str) -> bool:
    """A skeleton / tier answer keeps every long vowel the writer doubled: ``raat`` is never रत, ``paar`` never पर (the
    skeleton merges aa/a and ee/i, so an index hit can drop a vowel the writer wrote on purpose). The other way (a short
    spelling of a long vowel: ``khana`` -> खाना) is normal romanisation and stays allowed."""
    if "vowels" in _DISABLED:
        return True
    for dbl, signs in _LONG_VOWELS.get(lang, ()):
        n = key.count(dbl)
        if n and sum(1 for ch in nat if ch in signs) < n:
            return False
    return True


#: virama of each language (a geminate = consonant + virama + the same consonant: hi पक्का, ta கட்டு)
_VIRAMA = {"hi": chr(0x094D), "bn": chr(0x09CD), "ta": chr(0x0BCD)}
#: languages whose skeleton / tier answers may not add a geminate the writer did not double (``_geminates_kept``)
GEMINATE_KEPT = frozenset(("hi",))
#: ta: the long i (independent vowel / sign) that a skeleton / tier answer may not add when the writer typed no ee / ii
_TA_LONG_I = frozenset((chr(0x0B88), chr(0x0BC0)))


def _geminates_kept(key: str, nat: str, lang: str) -> bool:
    """hi: a skeleton / tier answer has no more geminates (क्क, ट्ट, न्न) than the writer typed doubled consonants: the
    skeleton merges kk/k, so ``khana`` can reach खन्ना and ``Makar`` मक्कार. Hindi writers double a geminate they say
    (pakka, accha, batta), so an answer that adds one is another word (held-out hi: 27 answers, 2 right; the Latin
    reader is right on 4 of them). Not ta (romanised Tamil drops doubling: ``kaichal`` = காய்ச்சல்) and not bn."""
    if "gemination" in _DISABLED or lang not in GEMINATE_KEPT:
        return True
    vir = _VIRAMA[lang]
    gem = sum(1 for i in range(1, len(nat) - 1) if nat[i] == vir and nat[i - 1] == nat[i + 1])
    return gem <= sum(1 for i in range(1, len(key)) if key[i] == key[i - 1] and key[i] not in _VOWELS)


def _ta_short_i_kept(key: str, nat: str, lang: str) -> bool:
    """ta: a skeleton / tier answer spells no long i (ஈ / ீ) inside the word when the writer typed neither ee nor ii:
    romanised Tamil writes the long i doubled, so ``ithu`` is இது, never ஈது (held-out ta: 37 such answers, 1 right;
    the Latin reader is right on 6). A final long i stays allowed (``sri`` = ஸ்ரீ; held-out has no evidence against it)."""
    if "short_i" in _DISABLED or lang != "ta" or "ee" in key or "ii" in key:
        return True
    return not any(ch in _TA_LONG_I for ch in nat[:-1])


#: ta consonants that double at a word end before the next word (sandhi: ஆந்திரப் பிரதேசம், அதைக் கேள்)
_TA_SANDHI = frozenset((chr(0x0B95), chr(0x0B9A), chr(0x0BA4), chr(0x0BAA)))
_TA_INHERENT = frozenset((chr(0x0BBE),))  # a: the inherent vowel (no sign) or the aa sign
_TA_ALL_SIGNS = frozenset(chr(c) for c in range(0x0BBE, 0x0BCD))
#: typed final vowel -> the vowel signs a ta stem ending may carry for it (longest ending first)
_TA_END_VOWELS = (("ai", frozenset((chr(0x0BC8),))), ("a", _TA_INHERENT),
                  ("i", frozenset((chr(0x0BBF), chr(0x0BC0)))), ("u", frozenset((chr(0x0BC1), chr(0x0BC2)))),
                  ("o", frozenset((chr(0x0BCA), chr(0x0BCB)))))


def _ta_sandhi_cut(key: str, nat: str, lang: str) -> str:
    """ta: a native that ends in a sandhi consonant (க் ச் த் ப் after a vowel or sign) for a typed word that ends in the
    same vowel as the native stem (a, ai, i, u, o; not a silent English e) loses that consonant (``andira`` -> ஆந்திர,
    not ஆந்திரப்): the big tables hold many such pairs from running text (Aksharantar), but the writer did not type the
    consonant, so it is not said (held-out ta: 17 answers change, 14 right after, 0 before)."""
    if (lang != "ta" or "sandhi" in _DISABLED or len(nat) < 3 or nat[-1] != _VIRAMA_TA or nat[-2] not in _TA_SANDHI
            or nat[-3] == _VIRAMA_TA):
        return nat
    before = nat[-3]  # the vowel the stem ends in must be the one the writer typed last (asokaa = அசோக், not sandhi)
    for end, signs in _TA_END_VOWELS:
        if key.endswith(end):
            return nat[:-2] if before in signs or (signs is _TA_INHERENT and before not in _TA_ALL_SIGNS) else nat
    return nat


def _shape_kept(key: str, nat: str, lang: str) -> bool:
    """The checks a skeleton / tier answer must pass (vowel length and gemination the writer marked)."""
    return _long_vowels_kept(key, nat, lang) and _geminates_kept(key, nat, lang) and _ta_short_i_kept(key, nat, lang)


def _lookup(key: str, d: _Lang, elong: bool = True) -> tuple:
    """Rules 4-8 for a lower-case word: (output or None, kind, strength 2 strong / 1 weak / 0)."""
    if d.english(key):
        return None, "en", 0
    nat = d.tab.get(key)
    if nat is not None:
        c = d.conf.get(key, 2)
        if c < 2 and _english_looking(key, d):
            return None, None, 0  # a weak (one-source) row of an English-looking spelling: an English loan, not Indic
        return _ta_sandhi_cut(key, nat, d.lang), f"x{c}", 2 if c >= 2 else 1
    if elong and "elongation" not in _DISABLED and _ELONG.search(key):
        english = None
        for v in _elong_variants(key):
            if d.english(v):
                english = english or (v, "elong-en", 0)
                continue
            r = _lookup(v, d, elong=False)
            if r[0] is not None and r[1] in ("x1", "x2", "x3"):
                return r[0], "elong-" + r[1], r[2]
            if "chat" not in _DISABLED:
                ch = _chat(v, d)
                if ch is not None and not ch[1]:
                    return ch[0], "elong-chat", 2
        if english:
            return english
    if "skeleton" not in _DISABLED and len(key) >= 3:
        nat = d.skel.get(skeleton(key))
        if nat is not None and _shape_kept(key, nat, d.lang):
            return _ta_sandhi_cut(key, nat, d.lang), "skel", 1
        for fn, idx in (d.tiers if d.tier_policy != "off" else ()):
            nat = idx.get(fn(key))
            if nat is not None and _shape_kept(key, nat, d.lang):
                return _ta_sandhi_cut(key, nat, d.lang), "skel2", 1
    if d.suffix and "suffix" not in _DISABLED:
        out = _suffix(key, d)
        if out is not None:
            return out, "suffix", 1
    return None, None, 0


def _letters(line: str, script_name) -> tuple:
    from .script import _script_of

    own = lat = 0
    for ch in line:
        if "a" <= ch <= "z" or "A" <= ch <= "Z":
            lat += 1
        elif not ch.isascii() and unicodedata.category(ch)[0] in "LM" and _script_of(ord(ch)) == script_name:
            own += 1  # letters and signs (a vowel sign or nukta counts like a Latin vowel letter)
    return own, lat


_NOT_INDIC = ("amb", "chat-amb", "en", "elong-en", "chat-en")


def _cue(key: str) -> bool:
    """A romanisation cue of ``textnorm.script`` (long vowel / aspirate, doubled consonant between vowels, final
    a/i/o/u on a word of 4+ letters)."""
    from .script import _CUE_DOUBLE, _CUE_LONG

    return bool(_CUE_LONG.search(key) or _CUE_DOUBLE.search(key) or (len(key) >= 4 and key[-1] in "aiou"))


_GATED = ("skel2", "elong-skel2")
#: endings of English words (not of romanised hi/ta/bn words): an unknown word with one is English evidence
_EN_ENDINGS = ("tion", "sion", "ment", "ness", "ity", "ous", "ive", "ful", "less", "able", "ible", "ism", "ist", "ence",
               "ance", "ship", "ward", "wise", "ology")


def _english_word(x: list) -> bool:
    """English evidence of a decided word: read as English and 3+ letters long (or ALL-CAPS)."""
    return x[1] in ("en", "elong-en", "chat-en") and (len(x[3]) >= 3 or x[3].isupper())


def _english_evidence(x: list, d: _Lang) -> bool:
    """A decided word that is English evidence of the vote: read as English (3+ letters or ALL-CAPS), an English chat
    abbreviation, or an unknown word of 4+ letters that looks English (``_english_like``; this includes a weak conf-1
    row held back as English-looking). Romanised function words, ambiguous words and Indic answers are never English."""
    k = x[3].lower()
    if k in d.function_words:
        return False
    if x[1] == "chat-en":
        return True
    if x[1] in ("en", "elong-en"):
        return _english_word(x)
    return x[0] is None and x[1] is None and x[3].isalpha() and len(k) >= 4 and _english_like(k, d)


def _english_like(key: str, d: _Lang) -> bool:
    """An unknown word (no table / chat / skeleton / suffix answer) that looks English: on the English list, a reader
    word after an English suffix is cut (``script._stems``), or an English-only ending."""
    from .script import _stems

    return (key in d.en or any(d.english(st) for st in _stems(key) if st != key)
            or (len(key) >= 6 and key.endswith(_EN_ENDINGS)))


def _romanised_line(line: str, lang: str, dec: list, d: _Lang) -> int:
    """The vote of a Latin line (see the module docstring): 2 = romanised by the vote, 1 = only by ``script_report``
    (then ambiguous words stay English), 0 = not romanised."""
    indic = english = weak = 0.0
    clean = strong = words = 0  # Indic words not on the English list (all / conf >= 2 or function words), words
    for x in dec:
        k = x[3].lower()
        words += len(x[3]) >= 2
        if x[1] in ("amb", "chat-amb"):
            continue  # ambiguous: neither side
        if k in d.function_words:  # romanised function words (never English words), even when the reader knows them
            indic += 1.0
            clean += 1
            strong += 1
        elif x[0] is not None and x[1] not in _NOT_INDIC and x[2] > 0:
            indic += 1.0 if x[2] == 2 else 0.5
            clean += k not in d.en
            strong += x[2] == 2 and k not in d.en
            # weak line evidence: a lower-case word of 3+ letters, not on the English list (names are capitalised)
            weak += x[2] == 1 and len(k) >= 3 and k not in d.en and x[3][:1].islower()
        elif x[1] == "chat-en":  # an English chat abbreviation (pls, thx, tmrw): English evidence, never Indic
            english += 1.0
        elif x[1] in ("en", "elong-en"):
            english += _english_word(x)
        elif x[1] is None and x[3].isalpha():
            if len(k) >= 4 and _english_like(k, d):
                english += 1.0
            elif _cue(k):
                indic += 0.5  # an unknown word with a romanisation cue (as script_report)
                weak += 0.5 * x[3][:1].islower()
    if strong and clean and (words >= 3 or strong >= LINE_MIN_CLEAN) and (
            indic > english or (strong >= LINE_MIN_CLEAN and 2 * indic >= english)):
        return 2
    if "weakvote" not in _DISABLED and weak >= LINE_MIN_WEAK and weak >= 2 * english:
        return 2  # no strong word, but many weak Indic words and little English (the big tables' long tail)
    from .script import script_report

    return 1 if script_report(line, lang)["status"] == "romanised_input" else 0


def _recase(word: str, out: str) -> str:
    """The case of the typed ``word`` on a Latin output (``Sooo`` -> ``So``, ``PLS`` -> ``PLEASE``): outputs that go on
    to the Latin reader keep the capitalisation the writer used."""
    if not out or not out.isascii() or word.islower():
        return out
    if len(word) >= 2 and word.isupper():
        return out.upper()
    return out[:1].upper() + out[1:] if word[:1].isupper() else out


#: decided kinds that stay Latin (English readings for the Latin reader): applied only in a line with an Indic conversion
_LATIN_ONLY = ("chat-en", "elong-en")
#: kinds of a table / chat answer that a doubled hyphen word (``kabhi-kabhi``) may repeat
_REDUP_OK = ("x1", "x2", "x3", "skel", "chat", "elong-x1", "elong-x2", "elong-x3", "elong-chat")


def _decide(word: str, key: str, native_line: bool, d: _Lang) -> list:
    """The per-word rules of the module docstring: ``[output or None, kind, strength, word]``."""
    if not word.isalpha():  # letters + digits: chat rows only (2day, gr8, b4); an ALL-CAPS token (B4, 2DAY) is no chat word
        ch = None if (native_line or word.isupper() or "chat" in _DISABLED) else _chat(key, d)
        if not ch:
            return [None, None, 0, word]
        return [ch[0], "chat-amb" if ch[1] else ("chat-en" if d.chat[key][1] == "en" else "chat"), 2, word]
    if native_line:
        nat = d.tab.get(key)
        ok = (nat is not None and len(key) >= 3 and not word.isupper() and key not in d.amb
              and d.conf.get(key, 2) >= NATIVE_LINE_MIN_CONF and not d.english(key)
              and (key not in d.en or key in d.function_words))  # an English-list word stays English (dad, candy)
        return [nat, "native-line", 2, word] if ok else [None, None, 0, word]
    if len(word) >= 2 and word.isupper():
        nat = d.tab.get(key)
        ok = (nat is not None and len(key) >= 4 and sum(c in _VOWELS for c in key) >= 2 and word not in d.caps_words
              and d.conf.get(key, 2) >= 2 and key not in d.amb and not d.english(key))
        return [nat, "caps", 1, word] if ok else [None, "en", 0, word]
    if "chat" not in _DISABLED and key in d.chat:
        out, amb = _chat(key, d)
        kind = "chat-amb" if amb else ("chat-en" if d.chat[key][1] == "en" else "chat")
        return [out, kind, 1 if amb else 2, word]
    if key in d.amb:
        return [d.tab.get(key), "amb", 0, word]
    out, kind, strength = _lookup(key, d)
    if out is not None and strength == 1 and key in d.function_words:
        strength = 2
    return [out, kind, strength, word]


def _auto_decisions(line: str, lang: str, d: _Lang):
    """``(tokens, decisions, mostly native)`` of one line or sentence under "auto", or None when it has no Latin word."""
    from .script import LANG_SCRIPT

    spans = _url_spans(line)
    own, lat = _letters(line, LANG_SCRIPT.get(lang))
    if spans:  # letters of URLs, e-mails and paths are not Latin text
        lat -= sum(_letters(line[a:b], None)[1] for a, b in spans)
    if not lat:
        return None
    toks = _auto_tokens(line, spans)
    if not toks:
        return None
    native_line = own > lat
    dec = []  # per token: [output or None, kind, strength, word]
    for m in toks:
        word = m.group(0)
        key = word.lower()
        if "-" in word:
            a, b = word.split("-", 1)
            out = None if native_line else _ta_hyphen(a, b, d)
            if out:
                dec.append([out, "suffix", 1, word])
                continue
            if not native_line and a.lower() == b.lower() and len(a) >= 3 and a.isalpha() and not a.isupper():
                r = _decide(a, a.lower(), False, d)  # kabhi-kabhi, dheere-dheere: both halves, one decision
                if r[0] is not None and r[1] in _REDUP_OK and r[0] != a:
                    dec.append([r[0] + "-" + r[0], r[1], r[2], word])
                    continue
            dec.append([None, None, 0, word])
            continue
        dec.append(_decide(word, key, native_line, d))
    return toks, dec, native_line


def _n_solid(dec: list, solid: list, d: _Lang) -> int:
    """Strong solid words: converted strong words, and romanised function words (Indic for the vote even when no table
    row answers them, e.g. a spelling the table lacks; the leak-free eval build lacks the dev words' rows)."""
    return sum(1 for i, x in enumerate(dec) if (solid[i] and x[2] == 2) or (
        "fwsolid" not in _DISABLED and x[1] not in ("amb", "chat-amb") and x[3].lower() in d.function_words))


def _clearly_romanised(line: str, lang: str, d: _Lang) -> bool:
    """A Latin sentence romanised by the vote that is clearly Indic (2+ solid strong words, at least twice its English
    words): the neighbour a short sentence may take its vote from (``_may_inherit``)."""
    r = _auto_decisions(line, lang, d)
    if r is None or r[2] or _romanised_line(line, lang, r[1], d) < 2:
        return False
    dec = r[1]
    gated = _GATED if d.tier_policy == "gated" else ()
    solid = [x[0] is not None and x[1] not in _NOT_INDIC and x[1] not in gated for x in dec]
    n = _n_solid(dec, solid, d)
    return n >= 2 and n >= 2 * sum(1 for x in dec if _english_word(x))


def _may_inherit(dec: list, d: _Lang) -> bool:
    """A sentence the vote did not class as romanised may take the vote of a clearly romanised neighbour sentence of
    the same line when it has no English evidence of its own (``_english_evidence``) and at least one Indic answer of
    its own that is not on the English list (or a romanised function word): ``Kya karu`` after
    ``neend hi nahi aa rahi.``. An English sentence (any English word) never inherits. Held-out (organic PHINC /
    Tanglish / BnSentMix lines, M9c): the sentences that inherit read right far more often than the Latin reader."""
    if any(_english_evidence(x, d) for x in dec):
        return False
    return any(x[3].lower() in d.function_words or (
        x[0] is not None and x[1] not in _NOT_INDIC and x[2] > 0 and x[3].lower() not in d.en) for x in dec)


def _convert_line_auto(line: str, lang: str, d: _Lang, inherit=None) -> tuple:
    """``"auto"`` for one line or sentence (no line break): (new text, Indic words converted). Rules in the module
    docstring. ``inherit``: None, or a callable that says whether a neighbour sentence of the same line is clearly
    romanised (asked only when this sentence fails the vote and ``_may_inherit`` holds)."""
    r = _auto_decisions(line, lang, d)
    if r is None:
        return line, 0
    toks, dec, native_line = r
    vote = 0
    if not native_line:
        vote = _romanised_line(line, lang, dec, d)
        if (vote < 2 and inherit is not None and "inherit" not in _DISABLED and _may_inherit(dec, d)
                and inherit()):
            vote = 2  # a short Indic sentence with no English word takes the vote of its clearly romanised neighbour
        if not vote:
            return line, 0  # an English (or unknown) Latin line: byte for byte
        if vote == 1:  # romanised only by script_report: no word of the English list converts (names, loanwords), and
            for x in dec:  # no conf-1 (weak) key: with the big M4c tables names of English text are keys (Azharuddin)
                if x[0] is not None and x[3].lower() not in d.function_words and (x[3].lower() in d.en or x[1] == "x1"):
                    x[0] = None
        # context: ambiguous words and loose-skeleton hits need a solid Indic neighbour (converted by a rule that needs
        # no context, or native script next to it); ambiguous words also convert in a clearly romanised line
        gated = _GATED if d.tier_policy == "gated" else ()
        solid = [x[0] is not None and x[1] not in _NOT_INDIC and x[1] not in gated for x in dec]
        n_solid = _n_solid(dec, solid, d)
        clear = n_solid >= 2 and n_solid >= 2 * sum(1 for x in dec if _english_word(x))

        def near(i: int) -> bool:
            if (i > 0 and solid[i - 1]) or (i + 1 < len(dec) and solid[i + 1]):
                return True
            m = toks[i]  # a native-script letter just before / after the token
            around = line[:m.start()].rstrip()[-1:] + line[m.end():].lstrip()[:1]
            return any(c.isalpha() and not c.isascii() for c in around)

        for i, x in enumerate(dec):
            if x[0] is None:
                continue
            if x[1] in ("amb", "chat-amb"):
                if vote < 2 or not clear:
                    x[0] = None
            elif x[1] in gated and "gate" not in _DISABLED:
                if not (n_solid >= 2 or near(i)):
                    x[0] = None
    todo = [(m, x) for m, x in zip(toks, dec) if x[0] is not None and x[1] != "en" and x[0] != x[3]]
    n = sum(1 for m, x in todo if x[1] not in _LATIN_ONLY)
    if not n:  # no Indic word converted: the line stays byte for byte (English readings of chat spellings / elongations
        return line, 0  # expand only next to an Indic conversion, so the text never changes while the count is 0)
    out, pos = [], 0
    for m, x in todo:
        out.append(line[pos:m.start()])
        out.append(_recase(x[3], x[0]) if x[0].isascii() else x[0])
        pos = m.end()
    out.append(line[pos:])
    return "".join(out), n


# ---------------------------------------------------------------- API
def to_native_count(text: str, lang: str, mode: str = "native") -> tuple:
    """``(text', n)``: ``text`` with its romanised Indic words in native script (``mode`` ``"native"`` or ``"auto"``,
    see the module docstring); ``n`` = words converted ("auto") or lines changed ("native"). Any other line, language,
    mode or input is returned unchanged with 0; never raises."""
    try:
        if not isinstance(text, str) or lang not in ROMANISED_LANGS or mode not in ROMANISED_MODES:
            return text, 0
        auto = mode == "auto"
        tab, _conf, version, _idx = _load(lang, table_dir() if auto else TABLE_DIR)
        if not tab:
            return text, 0
        if auto and version in ("rom-native-2.1", "rom-native-2.0"):
            d = _auto_data(lang)
            out, n, changed = [], 0, False
            for line in text.splitlines(keepends=True):
                body = line.rstrip("\r\n")
                sents = _sentences(body)
                clear: dict = {}

                def is_clear(j: int) -> bool:
                    if j not in clear:
                        clear[j] = 0 <= j < len(sents) and _clearly_romanised(sents[j], lang, d)
                    return clear[j]

                for i, sent in enumerate(sents):  # each sentence votes alone (stop + space kept on the left)
                    inherit = (lambda i=i: is_clear(i - 1) or is_clear(i + 1)) if len(sents) > 1 else None
                    new, k = _convert_line_auto(sent, lang, d, inherit)
                    out.append(new)
                    n += k
                    changed = changed or new != sent
                out.append(line[len(body):])
            return ("".join(out), n) if changed else (text, 0)
        from .script import script_report

        out, n = [], 0
        for line in text.splitlines(keepends=True):
            if script_report(line, lang)["status"] == "romanised_input":
                new = _convert_line(line, lang, tab)
                n += new != line
                line = new
            out.append(line)
        return "".join(out), n
    except Exception:  # an opt-in reading aid must never break synthesis
        return text, 0


def to_native(text: str, lang: str, mode: str = "native") -> str:
    """``text`` with its romanised Indic words in native script (see ``to_native_count``); never raises."""
    return to_native_count(text, lang, mode)[0]
