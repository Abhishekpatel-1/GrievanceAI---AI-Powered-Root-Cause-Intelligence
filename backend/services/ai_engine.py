"""Core local AI/ML engine for GrievanceAI using TF-IDF, cosine similarity, and K-Means."""

import re
from collections import Counter
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
from sklearn.cluster import KMeans
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS, TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.orm import Session

from models import (
    AIRecommendation,
    Complaint,
    Department,
    RootCauseCluster,
    RootCauseEvidence,
    SimilarityMatch,
)

CATEGORIES: List[str] = [
    "Water Supply",
    "Electricity",
    "Road Maintenance",
    "Sanitation",
    "Drainage",
    "Public Transportation",
    "Street Lighting",
    "Waste Management",
]

CATEGORY_TO_DEPARTMENT: Dict[str, str] = {
    "Water Supply": "Water Supply Department",
    "Electricity": "Electricity Board",
    "Road Maintenance": "Road & Infrastructure",
    "Sanitation": "Sanitation & Health",
    "Drainage": "Drainage Department",
    "Public Transportation": "Transport Authority",
    "Street Lighting": "Electricity Board",
    "Waste Management": "Sanitation & Health",
}

HINDI_STOP_WORDS = frozenset(
    {
        "में",
        "से",
        "को",
        "की",
        "का",
        "के",
        "पर",
        "है",
        "हैं",
        "था",
        "थी",
        "थे",
        "और",
        "या",
        "एक",
        "इस",
        "उस",
        "भी",
        "तो",
        "ही",
        "कर",
        "रहा",
        "रही",
        "रहे",
        "हो",
        "गया",
        "गई",
        "गए",
        "चुकी",
        "चुके",
        "चुका",
        "हुई",
        "हुए",
        "हुआ",
        "लिए",
        "बहुत",
        "यहां",
        "वहां",
        "अभी",
        "तक",
        "कोई",
        "सब",
        "हम",
        "आप",
        "ने",
        "होती",
        "होता",
        "होते",
        "वाली",
        "वाले",
        "वाला",
    }
)

ALL_STOP_WORDS = frozenset(ENGLISH_STOP_WORDS) | HINDI_STOP_WORDS

# Bilingual domain reference prototypes used for TF-IDF category classification
CATEGORY_PROTOTYPES: Dict[str, List[str]] = {
    "Water Supply": [
        "no water supply drinking water tap pipeline burst leak water shortage low pressure contaminated dirty water tanker jal board",
        "पानी की सप्लाई नहीं है पीने का पानी पाइपलाइन फूट गई लीकेज गंदा पानी कम दबाव टैंकर जल आपूर्ति नल में पानी",
        "water pipe leakage broken water main overhead tank contamination foul smell tap dry for days",
    ],
    "Electricity": [
        "power cut electricity outage blackout transformer failure voltage fluctuation electric pole sparking live wire meter fault",
        "बिजली कटौती बिजली गुल ट्रांसफार्मर खराब वोल्टेज उतार चढ़ाव बिजली का तार टूटा करंट मीटर खराबी विद्युत आपूर्ति",
        "frequent power tripping high voltage damage transformer burnt feeder breakdown unscheduled load shedding",
    ],
    "Road Maintenance": [
        "pothole broken road damaged street asphalt crack road collapse divider broken speed breaker construction repair footpath",
        "सड़क पर बड़ा गड्ढा टूटी सड़क खस्ताहाल मार्ग डामर उखड़ा दुर्घटना रोड मरम्मत फुटपाथ निर्माण सड़क धंस गई",
        "deep potholes causing accidents uneven road surface waterlogged craters highway repair pending",
    ],
    "Sanitation": [
        "public toilet dirty unhygienic foul smell open defecation mosquito breeding stagnant sewage fogging health hazard cleaning",
        "सार्वजनिक शौचालय गंदा बदबू मच्छर प्रजनन सफाई नहीं हो रही स्वास्थ्य खतरा कीटाणुनाशक छिड़काव गंदगी स्वच्छता",
        "unsanitary conditions overflowing septic tank stray animals hygiene inspection cleaning staff absent",
    ],
    "Drainage": [
        "blocked drain clogged sewer manhole open overflowing drainage waterlogging monsoon flooding storm water nala choked",
        "नाली जाम सीवर ओवरफ्लो खुला मैनहोल जलभराव बारिश का पानी नाला सफाई गंदा पानी सड़क पर बह रहा है",
        "choked stormwater drain sewage backflow into houses broken manhole cover stagnant drain water",
    ],
    "Public Transportation": [
        "bus service irregular route bus stop shelter auto rickshaw overcharging traffic signal congestion metro feeder transport",
        "बस सेवा अनियमित बस स्टॉप यातायात जाम ऑटो रिक्शा मनमाना किराया ट्रैफिक सिग्नल सार्वजनिक परिवहन सुविधा",
        "insufficient buses during peak hours delayed public transit broken bus stand missing route signage",
    ],
    "Street Lighting": [
        "street light not working dark road led bulb fused lamp post pole wire fault night safety darkness",
        "स्ट्रीट लाइट खराब अंधेरा सड़क पर रोशनी नहीं खंभे की लाइट बंद एलईडी बल्ब फ्यूज रात में असुरक्षा",
        "non functional street lamps highway lights off dark alley safety hazard timer switch faulty",
    ],
    "Waste Management": [
        "garbage collection dump bin overflowing municipal solid waste trash pickup littering foul odor compost vehicle",
        "कचरा गाड़ी नहीं आती कूड़ा घर भरा हुआ कचरा संग्रहण गंदगी का ढेर कूड़ेदान ओवरफ्लो सफाई वाहन",
        "irregular waste pickup uncollected garbage piles burning trash overflowing dustbins",
    ],
}

CRITICAL_KEYWORDS = [
    "health",
    "danger",
    "dangerous",
    "accident",
    "accidents",
    "emergency",
    "electrocution",
    "collapse",
    "outbreak",
    "epidemic",
    "toxic",
    "death",
    "injury",
    "injured",
    "live wire",
    "fire",
    "flood",
    "hospital",
    "खतरा",
    "खतरनाक",
    "दुर्घटना",
    "दुर्घटनाएं",
    "आपातकाल",
    "करंट",
    "मौत",
    "घायल",
    "बीमारी",
    "महामारी",
    "जहरीला",
    "आग",
    "बाढ़",
    "जानलेवा",
]

HIGH_KEYWORDS = [
    "leak",
    "leaking",
    "leakage",
    "broken",
    "no supply",
    "no water",
    "burst",
    "outage",
    "blackout",
    "pothole",
    "potholes",
    "blocked",
    "clogged",
    "overflow",
    "overflowing",
    "contaminated",
    "dirty water",
    "not working",
    "damaged",
    "days",
    "week",
    "weeks",
    "रिसाव",
    "लीकेज",
    "टूटा",
    "टूटी",
    "बंद",
    "नहीं है",
    "सप्लाई नहीं",
    "फूट",
    "गड्ढा",
    "गड्ढे",
    "जाम",
    "ओवरफ्लो",
    "गंदा पानी",
    "खराब",
    "बिजली गुल",
    "दिनों से",
    "हफ्ते",
]

MEDIUM_KEYWORDS = [
    "irregular",
    "delay",
    "delayed",
    "slow",
    "frequent",
    "low pressure",
    "dim",
    "late",
    "pending",
    "issue",
    "problem",
    "unclean",
    "अनियमित",
    "देरी",
    "कम दबाव",
    "धीमा",
    "बार-बार",
    "समस्या",
    "गंदगी",
]

LOW_KEYWORDS = [
    "request",
    "inquiry",
    "enquiry",
    "suggestion",
    "install",
    "new connection",
    "information",
    "upgrade",
    "relocate",
    "अनुरोध",
    "पूछताछ",
    "सुझाव",
    "जानकारी",
    "नया कनेक्शन",
    "स्थानांतरण",
]

CATEGORY_RECOMMENDATION_TEMPLATES: Dict[str, List[Dict[str, str]]] = {
    "Water Supply": [
        {
            "title": "Deploy Acoustic Leak Detection & Pressure Zoning",
            "description": "Conduct targeted acoustic leak surveys and install district metered area (DMA) pressure valves across affected zones to arrest bursts and stabilize supply pressure.",
            "reasoning": "Recurring water shortage and pipeline burst complaints cluster around aging distribution mains and unregulated pressure surges.",
            "priority": "high",
        },
        {
            "title": "Phased Replacement of Corroded Distribution Pipelines",
            "description": "Prioritize replacement of high-failure cast iron and asbestos-cement segments with HDPE/DI pipes along repeated grievance corridors.",
            "reasoning": "Repeated outages in identical wards indicate structural pipe fatigue rather than isolated valve faults.",
            "priority": "critical",
        },
        {
            "title": "Automated Water Quality & Residual Chlorine Monitoring",
            "description": "Install inline turbidity and chlorine sensors at ward overhead tanks with daily mobile alerts for contamination anomalies.",
            "reasoning": "Early detection of cross-contamination prevents public health escalations and repeat citizen complaints.",
            "priority": "high",
        },
        {
            "title": "Pre-Positioned Emergency Water Tanker Dispatch Protocol",
            "description": "Establish SLA-backed mobile water tanker deployment whenever unplanned line maintenance exceeds 6 hours.",
            "reasoning": "Reduces citizen disruption and complaint escalation during pipeline repair windows.",
            "priority": "medium",
        },
    ],
    "Electricity": [
        {
            "title": "Load Balancing & Distribution Transformer Capacity Upgrade",
            "description": "Audit peak feeder load in affected localities and upgrade overloaded 100/250 kVA transformers to higher-capacity units.",
            "reasoning": "Frequent tripping and voltage fluctuations strongly correlate with peak residential load exceeding transformer ratings.",
            "priority": "critical",
        },
        {
            "title": "Aerial Bunched Cable (ABC) Conversion on Vulnerable Feeders",
            "description": "Replace bare overhead conductors with insulated Aerial Bunched Cables to prevent short circuits, hooking, and live-wire hazards.",
            "reasoning": "Insulated feeders cut weather-related faults and eliminate critical safety incidents.",
            "priority": "high",
        },
        {
            "title": "Preventive Infrared Thermography & Earthing Audit",
            "description": "Schedule monthly thermal scanning of substations and feeder pillars to detect hot-spots before equipment burnout occurs.",
            "reasoning": "Proactive fault identification drastically reduces unplanned blackouts and complaint reopening.",
            "priority": "medium",
        },
        {
            "title": "Smart Feeder Telemetry & Outage SMS Alerts",
            "description": "Deploy automated feeder outage sensors linked to citizen SMS restoration ETAs.",
            "reasoning": "Transparent outage communication lowers duplicate distress filings during restoration.",
            "priority": "low",
        },
    ],
    "Road Maintenance": [
        {
            "title": "Cold-Mix & Micro-Surfacing Rapid Pothole Repair Drive",
            "description": "Deploy mobile patching crews with infrared asphalt recyclers to seal high-severity potholes within 48 hours of detection.",
            "reasoning": "Clustered road damage complaints highlight critical accident hazards requiring rapid structural patching.",
            "priority": "critical",
        },
        {
            "title": "Quality Audit & Contractor Defect-Liability Enforcement",
            "description": "Conduct core-sampling thickness and bitumen grade audits on recently paved stretches and enforce contractor warranty repairs.",
            "reasoning": "Premature surface deterioration within months of resurfacing points to substandard material compaction.",
            "priority": "high",
        },
        {
            "title": "Roadside Shoulder & Camber Grading for Water Runoff",
            "description": "Re-grade road camber and clear side shoulders so rainwater drains off carriageways instead of eroding asphalt.",
            "reasoning": "Standing water accelerates pothole formation along arterial and residential roads.",
            "priority": "high",
        },
        {
            "title": "Reflective Signage & Speed-Calming Safety Retrofits",
            "description": "Install standardized speed breakers, hazard reflectors, and zebra markings near schools and accident-prone intersections.",
            "reasoning": "Mitigates immediate injury risk while permanent resurfacing contracts execute.",
            "priority": "medium",
        },
    ],
    "Sanitation": [
        {
            "title": "Biometric Shift Verification & Sanitation Beat Restructuring",
            "description": "Reassign sanitation beat schedules with GPS/biometric attendance verification and daily supervisor photo logs.",
            "reasoning": "Recurring unhygienic conditions correlate with irregular manual sweeping and unmonitored public toilet upkeep.",
            "priority": "high",
        },
        {
            "title": "Intensive Vector-Control Fogging & Larvicide Drive",
            "description": "Execute weekly anti-larval spraying and thermal fogging across stagnant water pockets and high-density wards.",
            "reasoning": "Addresses urgent public health risks raised in sanitation and mosquito breeding complaints.",
            "priority": "critical",
        },
        {
            "title": "Public Toilet Mechanized Cleaning & Plumbing Overhaul",
            "description": "Contract mechanized jet-cleaning units and restore continuous water supply at community toilet complexes.",
            "reasoning": "Functional plumbing and scheduled cleaning sustain hygiene standards and reduce repeat grievances.",
            "priority": "medium",
        },
    ],
    "Drainage": [
        {
            "title": "Mechanized Super-Sucker Desilting of Primary Nalas",
            "description": "Deploy high-pressure jetting and super-sucker desilting machines across choked storm drains and main sewer trunks.",
            "reasoning": "Accumulated silt and solid waste blockages are the root driver of sewage backflow and street waterlogging.",
            "priority": "critical",
        },
        {
            "title": "Pre-Monsoon Manhole Cover Replacement & Mesh Guarding",
            "description": "Replace missing or cracked manhole covers with heavy-duty FRC/CI lids and install silt-trap grates at drain inlets.",
            "reasoning": "Prevents fatal fall hazards and stops plastic debris from entering underground sewer lines.",
            "priority": "high",
        },
        {
            "title": "GIS Mapping & Gradient Correction of Waterlogging Hotspots",
            "description": "Survey inverted drain slopes in chronic flooding pockets and install auxiliary cross-culverts or sump pumps.",
            "reasoning": "Fixes structural bottlenecks rather than relying solely on temporary pumping after heavy rain.",
            "priority": "high",
        },
    ],
    "Public Transportation": [
        {
            "title": "Peak-Hour Fleet Reallocation on High-Demand Corridors",
            "description": "Use complaint density and commuter demand data to add peak-hour buses and tighten headway intervals on underserved routes.",
            "reasoning": "Overcrowding and irregular arrival complaints cluster strongly during morning and evening peak commutes.",
            "priority": "high",
        },
        {
            "title": "GPS Live Tracking & Bus Shelter Refurbishment",
            "description": "Install GPS transponders across municipal buses with real-time passenger display boards and weatherproof bus shelters.",
            "reasoning": "Predictable wait times and safe boarding infrastructure substantially improve commuter satisfaction.",
            "priority": "medium",
        },
        {
            "title": "Fare Compliance & Traffic Signal Synchronization Drive",
            "description": "Coordinate with traffic police for fare-meter enforcement and smart signal timing at congested transit junctions.",
            "reasoning": "Reduces commute delays and curb-side congestion around major transit hubs.",
            "priority": "medium",
        },
    ],
    "Street Lighting": [
        {
            "title": "LED Retrofit & Automated Dusk-to-Dawn Timer Controllers",
            "description": "Replace legacy sodium/faulty fixtures with high-lumen IP66 LED luminaires governed by astronomical timer switches.",
            "reasoning": "High failure rates stem from aged luminaires and manual switching failures along dark stretches.",
            "priority": "high",
        },
        {
            "title": "Dedicated Night Patrolling & 48-Hour Pole Restoration SLA",
            "description": "Operate ward-level hydraulic ladder vans on nightly inspection loops to detect and repair dark zones proactively.",
            "reasoning": "Restores night visibility promptly and prevents safety incidents on arterial roads and residential lanes.",
            "priority": "critical",
        },
        {
            "title": "Underground Armoured Cabling for Streetlight Circuits",
            "description": "Upgrade exposed overhead streetlight wiring to underground armoured cables with ELCB protection.",
            "reasoning": "Eliminates rain-induced tripping and corrosion faults in pole circuits.",
            "priority": "medium",
        },
    ],
    "Waste Management": [
        {
            "title": "GPS-Tracked Door-to-Door Tippers with Route Geofencing",
            "description": "Equip waste collection tippers with GPS geofencing and citizen missed-pickup escalation alerts.",
            "reasoning": "Irregular garbage collection complaints reflect unmonitored vehicle skips in outer residential blocks.",
            "priority": "high",
        },
        {
            "title": "Secondary Compactor Bin Upgrade & Twice-Daily Clearance",
            "description": "Replace open dhalao dumps with covered portable compactors cleared twice daily to prevent overflow and scavenging.",
            "reasoning": "Eliminates chronic odor, street littering, and stray animal congregation around collection points.",
            "priority": "high",
        },
        {
            "title": "Ward-Level Segregation & Decentralized Composting Units",
            "description": "Launch source-segregation drives paired with micro-composting centers for wet market and household waste.",
            "reasoning": "Reduces landfill haulage volume by 40-50% and eases strain on collection fleets.",
            "priority": "medium",
        },
    ],
}


def detect_language(text: str) -> str:
    """Detect whether text primarily uses Devanagari (hi), English (en), or mixed."""
    devanagari_chars = len(re.findall(r"[\u0900-\u097f]", text))
    latin_chars = len(re.findall(r"[a-zA-Z]", text))
    if devanagari_chars > 0 and latin_chars > 0:
        return "hi" if devanagari_chars >= latin_chars else "en"
    if devanagari_chars > 0:
        return "hi"
    return "en"


def bilingual_tokenizer(text: str) -> List[str]:
    """Tokenize English and Hindi (Devanagari) text while preserving vowel matras."""
    if not text:
        return []
    lowered = text.lower()
    raw_tokens = re.findall(r"[a-z0-9]+|[\u0900-\u097f]+", lowered)
    return [tok for tok in raw_tokens if len(tok) > 1 and tok not in ALL_STOP_WORDS]


def _score_priority(text: str) -> str:
    """Assign complaint priority based on bilingual keyword severity rules."""
    lowered = text.lower()
    for kw in CRITICAL_KEYWORDS:
        if kw in lowered:
            return "critical"
    for kw in HIGH_KEYWORDS:
        if kw in lowered:
            return "high"
    for kw in MEDIUM_KEYWORDS:
        if kw in lowered:
            return "medium"
    for kw in LOW_KEYWORDS:
        if kw in lowered:
            return "low"
    return "medium"


def _build_summary(
    title: str,
    description: str,
    category: str,
    priority: str,
    language: str,
) -> str:
    """Create a concise, human-readable AI summary from complaint details."""
    clean_title = " ".join(title.strip().split())
    clean_desc = " ".join(description.strip().split())
    snippet = clean_desc if len(clean_desc) <= 130 else clean_desc[:127].rstrip() + "..."
    lang_label = "Hindi" if language == "hi" else "English"
    if clean_title.lower() in clean_desc.lower():
        core = snippet
    else:
        core = f"{clean_title} — {snippet}"
    return f"[{priority.upper()} | {category} | {lang_label}] {core}"


def analyze_complaint(
    title: str,
    description: str,
    language: str = "en",
) -> Dict[str, Any]:
    """Classify category, map department, assign priority, and summarize a complaint locally."""
    combined_text = f"{title} {description}".strip()
    detected_lang = detect_language(combined_text) if not language or language == "auto" else language
    if detect_language(combined_text) == "hi":
        detected_lang = "hi"

    prototype_texts: List[str] = []
    prototype_categories: List[str] = []
    for cat in CATEGORIES:
        for proto in CATEGORY_PROTOTYPES[cat]:
            prototype_texts.append(proto)
            prototype_categories.append(cat)

    corpus = prototype_texts + [combined_text]

    word_scores = np.zeros(len(prototype_texts), dtype=float)
    char_scores = np.zeros(len(prototype_texts), dtype=float)

    try:
        word_vec = TfidfVectorizer(
            tokenizer=bilingual_tokenizer,
            token_pattern=None,
            ngram_range=(1, 2),
            sublinear_tf=True,
        )
        word_matrix = word_vec.fit_transform(corpus)
        word_scores = cosine_similarity(word_matrix[-1], word_matrix[:-1]).flatten()
    except ValueError:
        pass

    try:
        char_vec = TfidfVectorizer(
            analyzer="char_wb",
            ngram_range=(3, 5),
            lowercase=True,
            sublinear_tf=True,
        )
        char_matrix = char_vec.fit_transform(corpus)
        char_scores = cosine_similarity(char_matrix[-1], char_matrix[:-1]).flatten()
    except ValueError:
        pass

    blended_scores = 0.72 * np.nan_to_num(word_scores) + 0.28 * np.nan_to_num(char_scores)

    category_scores: Dict[str, float] = {}
    for cat in CATEGORIES:
        indices = [idx for idx, proto_cat in enumerate(prototype_categories) if proto_cat == cat]
        cat_vals = blended_scores[indices]
        # Combine best prototype match and mean match for robustness
        category_scores[cat] = float(0.65 * np.max(cat_vals) + 0.35 * np.mean(cat_vals))

    sorted_cats = sorted(category_scores.items(), key=lambda x: x[1], reverse=True)
    best_category, best_score = sorted_cats[0]
    second_score = sorted_cats[1][1] if len(sorted_cats) > 1 else 0.0

    if best_score <= 0.01:
        # Safe deterministic fallback if completely unknown tokens
        best_category = "Road Maintenance"
        confidence = 0.45
    else:
        margin = max(0.0, best_score - second_score)
        confidence = min(0.98, max(0.55, 0.58 + best_score * 0.9 + margin * 1.1))

    department = CATEGORY_TO_DEPARTMENT.get(best_category, "Road & Infrastructure")
    priority = _score_priority(combined_text)
    summary = _build_summary(title, description, best_category, priority, detected_lang)

    return {
        "category": best_category,
        "department": department,
        "priority": priority,
        "summary": summary,
        "confidence": round(float(confidence), 4),
        "detected_language": detected_lang,
    }


def _compute_pairwise_similarity_matrix(texts: List[str]) -> Tuple[np.ndarray, List[set]]:
    """Compute blended word + character TF-IDF cosine similarity matrix and token sets."""
    n = len(texts)
    token_sets = [set(bilingual_tokenizer(t)) for t in texts]
    word_sim = np.zeros((n, n), dtype=float)
    char_sim = np.zeros((n, n), dtype=float)

    try:
        word_vec = TfidfVectorizer(
            tokenizer=bilingual_tokenizer,
            token_pattern=None,
            ngram_range=(1, 2),
            sublinear_tf=True,
        )
        word_matrix = word_vec.fit_transform(texts)
        word_sim = cosine_similarity(word_matrix)
    except ValueError:
        pass

    try:
        char_vec = TfidfVectorizer(
            analyzer="char_wb",
            ngram_range=(3, 5),
            lowercase=True,
            sublinear_tf=True,
        )
        char_matrix = char_vec.fit_transform(texts)
        char_sim = cosine_similarity(char_matrix)
    except ValueError:
        pass

    blended = 0.70 * np.nan_to_num(word_sim) + 0.30 * np.nan_to_num(char_sim)
    return blended, token_sets


def detect_duplicates(complaint_id: int, db: Session) -> List[Dict[str, Any]]:
    """Find similar/duplicate/recurring complaints using TF-IDF cosine similarity."""
    target = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if target is None:
        return []

    others = (
        db.query(Complaint)
        .filter(Complaint.id != complaint_id)
        .order_by(Complaint.id.asc())
        .all()
    )
    if not others:
        return []

    all_complaints = [target] + others
    texts = [f"{c.title} {c.description}" for c in all_complaints]
    sim_matrix, token_sets = _compute_pairwise_similarity_matrix(texts)

    target_tokens = token_sets[0]
    target_loc = (target.location or "").strip().lower()
    target_dist = (target.district or "").strip().lower()

    matches: List[Dict[str, Any]] = []
    highest_dup_score = 0.0
    primary_dup_id: Optional[int] = None
    has_recurring = False

    for idx, other in enumerate(others, start=1):
        score = float(min(1.0, max(0.0, sim_matrix[0, idx])))
        if score <= 0.4:
            continue

        same_location = bool(target_loc and (other.location or "").strip().lower() == target_loc)
        same_district = bool(target_dist and (other.district or "").strip().lower() == target_dist)
        is_reopened_case = (
            target.status == "reopened"
            or other.status == "reopened"
            or (target.reopened_count or 0) > 0
            or (other.reopened_count or 0) > 0
        )

        if score > 0.85:
            match_type = "exact"
        elif score > 0.6:
            match_type = "near"
        elif same_location or same_district:
            match_type = "recurring"
        elif is_reopened_case:
            match_type = "reopened"
        else:
            match_type = "near"

        shared_terms = sorted(target_tokens & token_sets[idx])[:6]
        terms_desc = ", ".join(shared_terms) if shared_terms else "structural text patterns"
        geo_desc = (
            f"at the same location ({other.location}, {other.district})"
            if same_location
            else f"in the same district ({other.district})"
            if same_district
            else f"across districts ({target.district} & {other.district})"
        )
        explanation = (
            f"{match_type.capitalize()} match ({round(score * 100, 1)}% cosine similarity) "
            f"based on shared keywords [{terms_desc}] {geo_desc}."
        )

        # Avoid duplicating existing SimilarityMatch records in DB
        existing = (
            db.query(SimilarityMatch)
            .filter(
                (
                    (SimilarityMatch.complaint_a_id == target.id)
                    & (SimilarityMatch.complaint_b_id == other.id)
                )
                | (
                    (SimilarityMatch.complaint_a_id == other.id)
                    & (SimilarityMatch.complaint_b_id == target.id)
                )
            )
            .first()
        )
        if existing is None:
            record = SimilarityMatch(
                complaint_a_id=target.id,
                complaint_b_id=other.id,
                similarity_score=round(score, 4),
                match_type=match_type,
                explanation=explanation,
            )
            db.add(record)

        if match_type in ("exact", "near") and score > highest_dup_score:
            highest_dup_score = score
            primary_dup_id = other.id
        if match_type in ("recurring", "reopened"):
            has_recurring = True

        matches.append(
            {
                "complaint_id": other.id,
                "title": other.title,
                "location": other.location,
                "district": other.district,
                "status": other.status,
                "category": other.category or other.ai_category,
                "similarity_score": round(score, 4),
                "match_type": match_type,
                "explanation": explanation,
            }
        )

    if primary_dup_id is not None:
        target.is_duplicate = True
        target.duplicate_of_id = primary_dup_id
    if has_recurring:
        target.is_recurring = True

    db.commit()
    matches.sort(key=lambda item: item["similarity_score"], reverse=True)
    return matches


def find_similar_complaints_for_text(
    title: str,
    description: str,
    db: Session,
    location: Optional[str] = None,
    district: Optional[str] = None,
    top_k: int = 4,
) -> List[Dict[str, Any]]:
    """Find similar historical complaints in DB for unsaved complaint text without mutating DB."""
    existing = (
        db.query(Complaint)
        .order_by(Complaint.submission_date.desc(), Complaint.id.desc())
        .all()
    )
    if not existing:
        return []

    texts = [f"{title} {description}"] + [f"{c.title} {c.description}" for c in existing]
    sim_matrix, token_sets = _compute_pairwise_similarity_matrix(texts)
    target_tokens = token_sets[0]
    target_loc = (location or "").strip().lower()
    target_dist = (district or "").strip().lower()

    results: List[Dict[str, Any]] = []
    for idx, other in enumerate(existing, start=1):
        score = float(min(1.0, max(0.0, sim_matrix[0, idx])))
        same_location = bool(target_loc and (other.location or "").strip().lower() in target_loc)
        same_district = bool(target_dist and (other.district or "").strip().lower() == target_dist)
        if same_location:
            score = min(1.0, score + 0.12)
        elif same_district:
            score = min(1.0, score + 0.05)

        if score < 0.28:
            continue

        if score >= 0.85:
            match_type = "Exact Duplicate"
        elif score >= 0.60:
            match_type = "Near Duplicate"
        else:
            match_type = "Recurring Pattern"

        shared_terms = sorted(target_tokens & token_sets[idx])[:5]
        terms_desc = ", ".join(shared_terms) if shared_terms else "semantic text patterns"
        explanation = (
            f"{match_type} ({round(score * 100)}% cosine similarity) via shared keywords [{terms_desc}]"
            f" in {other.location}, {other.district}."
        )
        results.append(
            {
                "id": other.id,
                "title": other.title,
                "location": other.location,
                "district": other.district,
                "department": other.department.name if other.department else (other.category or "General"),
                "status": other.status,
                "similarity": round(score * 100),
                "similarity_score": round(score, 4),
                "match_type": match_type,
                "explanation": explanation,
            }
        )

    results.sort(key=lambda item: item["similarity_score"], reverse=True)
    return results[:top_k]


def _build_cluster_title(category: str, top_terms: List[str], top_location: str) -> str:
    """Create a concise, readable root cause hypothesis title."""
    readable_terms = [t.title() if t.isascii() else t for t in top_terms[:3]]
    terms_part = ", ".join(readable_terms) if readable_terms else "Systemic Failures"
    if top_location:
        return f"Systemic {category} Issues: {terms_part} ({top_location})"
    return f"Systemic {category} Issues: {terms_part}"


def discover_root_causes(db: Session) -> List[RootCauseCluster]:
    """Cluster complaints with TF-IDF + K-Means to discover systemic root cause hypotheses."""
    complaints = db.query(Complaint).order_by(Complaint.id.asc()).all()
    if not complaints:
        return []

    texts = [f"{c.title} {c.description}" for c in complaints]
    vectorizer = TfidfVectorizer(
        tokenizer=bilingual_tokenizer,
        token_pattern=None,
        ngram_range=(1, 2),
        max_features=1200,
        sublinear_tf=True,
    )
    try:
        tfidf_matrix = vectorizer.fit_transform(texts)
    except ValueError:
        return []

    n_samples = len(complaints)
    if n_samples < 3:
        k = n_samples
    else:
        k = max(3, min(15, round(n_samples / 10)))
        k = min(k, n_samples)

    kmeans = KMeans(n_clusters=k, random_state=42, n_init=10)
    labels = kmeans.fit_predict(tfidf_matrix)
    feature_names = vectorizer.get_feature_names_out()

    # Load department lookup map
    departments = db.query(Department).all()
    dept_by_name = {d.name: d.id for d in departments}

    # Remove previously generated unlinked hypothesis clusters to keep repeated runs clean
    old_hypotheses = (
        db.query(RootCauseCluster)
        .filter(RootCauseCluster.status == "hypothesis")
        .all()
    )
    for old_cluster in old_hypotheses:
        if not old_cluster.recommendations:
            db.delete(old_cluster)
    db.flush()

    discovered_clusters: List[RootCauseCluster] = []

    for cluster_idx in range(k):
        member_indices = [i for i, lbl in enumerate(labels) if lbl == cluster_idx]
        if not member_indices:
            continue

        member_complaints = [complaints[i] for i in member_indices]
        centroid = kmeans.cluster_centers_[cluster_idx]
        centroid_2d = centroid.reshape(1, -1)

        # Top keywords from cluster centroid
        top_term_indices = np.argsort(centroid)[::-1][:6]
        top_terms = [
            str(feature_names[idx])
            for idx in top_term_indices
            if centroid[idx] > 0
        ]

        # Dominant category & department
        cat_counts = Counter(
            (c.category or c.ai_category or "Road Maintenance") for c in member_complaints
        )
        dominant_category = cat_counts.most_common(1)[0][0]
        dept_counts = Counter(c.department_id for c in member_complaints if c.department_id)
        if dept_counts:
            dominant_dept_id = dept_counts.most_common(1)[0][0]
        else:
            dept_name = CATEGORY_TO_DEPARTMENT.get(dominant_category)
            dominant_dept_id = dept_by_name.get(dept_name) if dept_name else None

        # Affected locations ordered by frequency
        loc_counts = Counter(f"{c.location}, {c.district}" for c in member_complaints)
        affected_locations = [loc for loc, _ in loc_counts.most_common(8)]
        top_loc = affected_locations[0].split(",")[0] if affected_locations else ""

        # Cohesion score using cosine similarity of members to cluster centroid
        member_vectors = tfidf_matrix[member_indices]
        sims = cosine_similarity(member_vectors, centroid_2d).flatten()
        mean_cohesion = float(np.mean(sims)) if len(sims) > 0 else 0.5
        size_bonus = min(0.15, len(member_complaints) * 0.012)
        confidence_score = round(min(0.96, max(0.48, 0.42 + mean_cohesion * 0.65 + size_bonus)), 4)

        reopened_total = sum(1 for c in member_complaints if c.status == "reopened" or c.reopened_count > 0)
        high_crit_total = sum(1 for c in member_complaints if c.priority in ("high", "critical"))

        title = _build_cluster_title(dominant_category, top_terms, top_loc)
        terms_str = ", ".join(top_terms[:5]) if top_terms else dominant_category.lower()
        description = (
            f"Cluster of {len(member_complaints)} related {dominant_category.lower()} grievances "
            f"characterized by recurring terms [{terms_str}] across {', '.join(affected_locations[:3])}."
        )
        evidence_summary = (
            f"Identified {len(member_complaints)} complaints ({high_crit_total} high/critical priority, "
            f"{reopened_total} reopened) concentrated in {', '.join(affected_locations[:4])}."
        )

        cluster_obj = RootCauseCluster(
            title=title,
            description=description,
            category=dominant_category,
            department_id=dominant_dept_id,
            complaint_count=len(member_complaints),
            affected_locations=affected_locations,
            confidence_score=confidence_score,
            status="hypothesis",
            evidence_summary=evidence_summary,
        )
        db.add(cluster_obj)
        db.flush()

        # Attach evidence records sorted by relevance to centroid
        scored_members = sorted(
            zip(member_complaints, sims),
            key=lambda pair: float(pair[1]),
            reverse=True,
        )
        for comp, rel_score in scored_members:
            evidence = RootCauseEvidence(
                cluster_id=cluster_obj.id,
                complaint_id=comp.id,
                relevance_score=round(min(1.0, max(0.0, float(rel_score))), 4),
                evidence_text=f"{comp.title} — {comp.location}, {comp.district} [{comp.priority}/{comp.status}]",
            )
            db.add(evidence)

        discovered_clusters.append(cluster_obj)

    db.commit()
    for cluster_obj in discovered_clusters:
        db.refresh(cluster_obj)
    return discovered_clusters


def generate_recommendations(root_cause_id: int, db: Session) -> List[AIRecommendation]:
    """Generate 3-5 specific, actionable recommendations for a root cause cluster."""
    cluster = db.query(RootCauseCluster).filter(RootCauseCluster.id == root_cause_id).first()
    if cluster is None:
        return []

    departments = db.query(Department).all()
    dept_by_name = {d.name: d.id for d in departments}

    target_dept_id = cluster.department_id
    if target_dept_id is None:
        mapped_name = CATEGORY_TO_DEPARTMENT.get(cluster.category)
        target_dept_id = dept_by_name.get(mapped_name) if mapped_name else None

    templates = CATEGORY_RECOMMENDATION_TEMPLATES.get(
        cluster.category,
        CATEGORY_RECOMMENDATION_TEMPLATES["Road Maintenance"],
    )

    locations_list = cluster.affected_locations or ["affected wards"]
    locations_text = ", ".join(locations_list[:3])
    evidences = (
        db.query(RootCauseEvidence)
        .filter(RootCauseEvidence.cluster_id == cluster.id)
        .order_by(RootCauseEvidence.relevance_score.desc())
        .limit(3)
        .all()
    )
    sample_evidence = "; ".join(ev.evidence_text for ev in evidences if ev.evidence_text)
    evidence_str = (
        f"Supported by {cluster.complaint_count} clustered complaints across {locations_text} "
        f"(confidence {round(cluster.confidence_score * 100, 1)}%). "
        + (f"Sample cases: {sample_evidence}" if sample_evidence else "")
    ).strip()

    existing_titles = {
        rec.title
        for rec in db.query(AIRecommendation)
        .filter(AIRecommendation.root_cause_id == cluster.id)
        .all()
    }

    created: List[AIRecommendation] = []
    for tpl in templates[:4]:
        rec_title = f"{tpl['title']} ({locations_list[0].split(',')[0]})"
        if rec_title in existing_titles:
            continue

        rec = AIRecommendation(
            root_cause_id=cluster.id,
            title=rec_title,
            description=f"{tpl['description']} Target areas: {locations_text}.",
            reasoning=f"{tpl['reasoning']} Cluster context: {cluster.title}.",
            evidence=evidence_str,
            priority=tpl["priority"],
            department_id=target_dept_id,
            status="pending",
        )
        db.add(rec)
        created.append(rec)

    db.commit()
    for rec in created:
        db.refresh(rec)
    return created
