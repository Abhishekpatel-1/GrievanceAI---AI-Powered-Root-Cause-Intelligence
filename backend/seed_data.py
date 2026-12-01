"""Comprehensive deterministic seed dataset generator for GrievanceAI."""

import hashlib
import random
from collections import Counter
from datetime import timedelta
from typing import Any, Dict, List, Tuple

from sqlalchemy.orm import Session

from models import (
    AIRecommendation,
    Complaint,
    Department,
    InterventionMetric,
    PreventiveAction,
    RootCauseCluster,
    RootCauseEvidence,
    SimilarityMatch,
    User,
    utcnow,
)
from routers.auth import get_password_hash
from services.ai_engine import analyze_complaint

# City coordinates and localities matching Indian municipal districts
CITY_DATA: Dict[str, Dict[str, Any]] = {
    "Lucknow": {
        "state": "Uttar Pradesh",
        "coords": (26.85, 80.95),
        "localities": [
            ("Gomti Nagar", 0.012, 0.045),
            ("Hazratganj", -0.002, -0.004),
            ("Indira Nagar", 0.032, 0.041),
            ("Alambagh", -0.045, -0.048),
            ("Aliganj", 0.048, -0.006),
        ],
    },
    "Kanpur": {
        "state": "Uttar Pradesh",
        "coords": (26.45, 80.35),
        "localities": [
            ("Swaroop Nagar", 0.025, -0.031),
            ("Kakadeo", 0.021, -0.056),
            ("Govind Nagar", -0.018, -0.038),
            ("Civil Lines", 0.022, 0.014),
            ("Kidwai Nagar", -0.032, -0.016),
        ],
    },
    "Varanasi": {
        "state": "Uttar Pradesh",
        "coords": (25.32, 83.01),
        "localities": [
            ("Lanka", -0.039, -0.009),
            ("Sigra", -0.008, -0.021),
            ("Godowlia", -0.011, 0.001),
            ("Bhelupur", -0.021, -0.011),
            ("Sarnath", 0.058, 0.014),
        ],
    },
    "Agra": {
        "state": "Uttar Pradesh",
        "coords": (27.18, 78.02),
        "localities": [
            ("Tajganj", -0.019, 0.024),
            ("Kamla Nagar", 0.033, 0.007),
            ("Sikandra", 0.039, -0.068),
            ("Dayalbagh", 0.044, -0.008),
            ("Sanjay Place", 0.018, -0.011),
        ],
    },
    "Prayagraj": {
        "state": "Uttar Pradesh",
        "coords": (25.43, 81.85),
        "localities": [
            ("Civil Lines", 0.021, -0.016),
            ("George Town", 0.019, 0.009),
            ("Katra", 0.033, -0.005),
            ("Naini", -0.054, 0.012),
            ("Jhunsi", 0.004, 0.055),
        ],
    },
    "Noida": {
        "state": "Uttar Pradesh",
        "coords": (28.57, 77.32),
        "localities": [
            ("Sector 62", 0.058, 0.044),
            ("Sector 18", 0.001, 0.004),
            ("Sector 15", 0.014, -0.012),
            ("Sector 44", -0.019, 0.021),
            ("Sector 50", 0.002, 0.043),
        ],
    },
    "Meerut": {
        "state": "Uttar Pradesh",
        "coords": (28.98, 77.71),
        "localities": [
            ("Shastri Nagar", -0.014, 0.021),
            ("Pallavpuram", 0.072, -0.005),
            ("Modipuram", 0.088, -0.004),
            ("Saket", 0.012, 0.011),
            ("Ganga Nagar", 0.026, 0.054),
        ],
    },
    "Jaipur": {
        "state": "Rajasthan",
        "coords": (26.92, 75.78),
        "localities": [
            ("Malviya Nagar", -0.065, 0.039),
            ("Vaishali Nagar", -0.009, -0.044),
            ("Mansarovar", -0.052, -0.014),
            ("C-Scheme", -0.014, 0.017),
            ("Raja Park", -0.022, 0.046),
        ],
    },
}


def _hash_name(name: str) -> str:
    return hashlib.sha256(name.encode("utf-8")).hexdigest()[:32]


def _pick_location(rng: random.Random, preferred_cities: List[str]) -> Tuple[str, str, str, float, float]:
    city = rng.choice(preferred_cities)
    info = CITY_DATA[city]
    loc_name, d_lat, d_lng = rng.choice(info["localities"])
    base_lat, base_lng = info["coords"]
    lat = round(base_lat + d_lat + rng.uniform(-0.003, 0.003), 5)
    lng = round(base_lng + d_lng + rng.uniform(-0.003, 0.003), 5)
    return loc_name, city, info["state"], lat, lng


def seed_database(db: Session) -> None:
    """Populate GrievanceAI database with comprehensive, realistic demo data if empty."""
    if db.query(Department).count() > 0:
        return

    rng = random.Random(42)
    now = utcnow()

    # ------------------------------------------------------------------
    # 1. Departments (6)
    # ------------------------------------------------------------------
    dept_specs = [
        {
            "name": "Water Supply Department",
            "code": "WSD",
            "description": "Potable water distribution, pipeline maintenance, overhead tanks, and quality testing.",
            "head_officer": "Er. Rajeshwari Verma",
            "contact_email": "wsd@grievanceai.gov.in",
        },
        {
            "name": "Electricity Board",
            "code": "ELB",
            "description": "Power distribution feeders, transformer upkeep, voltage regulation, and street lighting.",
            "head_officer": "Er. Arvind Kulkarni",
            "contact_email": "elb@grievanceai.gov.in",
        },
        {
            "name": "Road & Infrastructure",
            "code": "RID",
            "description": "Urban roads, pothole repairs, resurfacing, footpaths, dividers, and traffic safety works.",
            "head_officer": "Er. Meenakshi Tiwari",
            "contact_email": "rid@grievanceai.gov.in",
        },
        {
            "name": "Sanitation & Health",
            "code": "SHD",
            "description": "Solid waste collection, street sweeping, public toilets, vector control, and urban hygiene.",
            "head_officer": "Dr. Sanjay Deshmukh",
            "contact_email": "shd@grievanceai.gov.in",
        },
        {
            "name": "Drainage Department",
            "code": "DRD",
            "description": "Stormwater drains, main sewer lines, desilting operations, and flood mitigation.",
            "head_officer": "Er. Pradeep Saxena",
            "contact_email": "drd@grievanceai.gov.in",
        },
        {
            "name": "Transport Authority",
            "code": "TRA",
            "description": "City bus operations, route planning, transit shelters, and fare compliance.",
            "head_officer": "Sh. Vikramaditya Rao",
            "contact_email": "tra@grievanceai.gov.in",
        },
    ]

    departments: Dict[str, Department] = {}
    for spec in dept_specs:
        dept = Department(**spec)
        db.add(dept)
        db.flush()
        departments[dept.name] = dept

    # ------------------------------------------------------------------
    # 2. Users (4)
    # ------------------------------------------------------------------
    users_specs = [
        {
            "username": "admin",
            "email": "admin@grievanceai.gov.in",
            "hashed_password": get_password_hash("admin123"),
            "full_name": "Admin User",
            "role": "admin",
            "department_id": None,
            "is_active": True,
        },
        {
            "username": "officer",
            "email": "officer@grievanceai.gov.in",
            "hashed_password": get_password_hash("officer123"),
            "full_name": "Dept Officer",
            "role": "officer",
            "department_id": departments["Water Supply Department"].id,
            "is_active": True,
        },
        {
            "username": "analyst",
            "email": "analyst@grievanceai.gov.in",
            "hashed_password": get_password_hash("analyst123"),
            "full_name": "Data Analyst",
            "role": "analyst",
            "department_id": None,
            "is_active": True,
        },
        {
            "username": "inspector",
            "email": "inspector@grievanceai.gov.in",
            "hashed_password": get_password_hash("inspector123"),
            "full_name": "Field Inspector",
            "role": "officer",
            "department_id": departments["Road & Infrastructure"].id,
            "is_active": True,
        },
    ]
    for u_spec in users_specs:
        db.add(User(**u_spec))
    db.flush()

    # ------------------------------------------------------------------
    # 3. Complaints (120 realistic English & Hindi complaints over 6 months)
    # ------------------------------------------------------------------
    # Define 9 thematic clusters matching root cause clusters + 15 miscellaneous complaints
    cluster_templates: List[Dict[str, Any]] = [
        {
            "cluster_key": "aging_water",
            "cluster_title": "Aging Water Pipeline Infrastructure",
            "cluster_desc": "Frequent pipeline bursts, severe pressure drops, and prolonged water outages caused by corroded cast-iron water mains.",
            "category": "Water Supply",
            "dept_name": "Water Supply Department",
            "status": "verified",
            "confidence": 0.91,
            "cities": ["Lucknow", "Kanpur", "Prayagraj"],
            "complaints": [
                ("No water supply since 3 days in Gomti Nagar area", "Residents in Gomti Nagar Block C have had no water supply for 3 days due to main line failure and broken valve.", "en", "Lucknow", "Gomti Nagar", "high", "open"),
                ("गोमती नगर में पिछले 3 दिनों से पानी की सप्लाई नहीं है", "गोमती नगर खंड सी में मुख्य पाइपलाइन टूटने के कारण पिछले 3 दिनों से पानी की सप्लाई नहीं है और लोग परेशान हैं।", "hi", "Lucknow", "Gomti Nagar", "high", "open"),
                ("Pipeline burst near Hazratganj causing water wastage", "Major water pipeline burst near Hazratganj crossing flooding the road and cutting off water supply to nearby flats.", "en", "Lucknow", "Hazratganj", "high", "in_progress"),
                ("हजरतगंज चौराहे के पास मुख्य पानी की पाइपलाइन फूट गई", "हजरतगंज में मुख्य पानी की पाइपलाइन फूटने से हजारों लीटर पीने का पानी बर्बाद हो रहा है और सप्लाई बंद है।", "hi", "Lucknow", "Hazratganj", "high", "in_progress"),
                ("Severe water leakage from rusted main pipe in Indira Nagar", "Old rusted underground water pipe leaking continuously for a week in Indira Nagar Sector 14.", "en", "Lucknow", "Indira Nagar", "high", "reopened"),
                ("Low water pressure across Swaroop Nagar for two weeks", "Overhead tank supply pressure is extremely low in Swaroop Nagar due to leaking distribution joints.", "en", "Kanpur", "Swaroop Nagar", "medium", "open"),
                ("No drinking water supply in Gomti Nagar Extension", "Dry taps since 4 days in Gomti Nagar Extension; water tanker not arriving on schedule.", "en", "Lucknow", "Gomti Nagar", "high", "open"),
                ("स्वरूप नगर में पुरानी पाइपलाइन में भारी रिसाव", "स्वरूप नगर मुख्य मार्ग पर पुरानी पाइपलाइन से लगातार पानी का रिसाव हो रहा है जिससे दबाव बहुत कम है।", "hi", "Kanpur", "Swaroop Nagar", "high", "resolved"),
                ("Broken water main causing road subsidence in Civil Lines", "Underground water main break in Civil Lines Prayagraj has washed away soil beneath the street.", "en", "Prayagraj", "Civil Lines", "critical", "in_progress"),
                ("Recurring water outage in Alambagh every alternate day", "Water supply in Alambagh stops unpredictably due to repeated bursts in old feeder line.", "en", "Lucknow", "Alambagh", "high", "reopened"),
                ("इंदिरा नगर में पानी की टंकी से सप्लाई बंद है", "इंदिरा नगर में वाल्व खराब होने के कारण सुबह और शाम दोनों समय पानी की सप्लाई बंद है।", "hi", "Lucknow", "Indira Nagar", "high", "open"),
                ("Water pipeline joint burst near Kakadeo Market", "Continuous water gushing from broken pipeline joint near Kakadeo coaching hub since yesterday morning.", "en", "Kanpur", "Kakadeo", "high", "resolved"),
                ("No water supply in Gomti Nagar Vishal Khand", "Complete outage of municipal water supply in Vishal Khand Gomti Nagar for 72 hours.", "en", "Lucknow", "Gomti Nagar", "high", "open"),
                ("सिविल लाइंस प्रयागराज में पानी का प्रेशर बिल्कुल नहीं है", "सिविल लाइंस में पहली मंजिल तक भी पीने का पानी नहीं चढ़ पा रहा है, पाइपलाइन की मरम्मत जरूरी है।", "hi", "Prayagraj", "Civil Lines", "medium", "resolved"),
                ("Repeated pipeline leaks on George Town main road", "Line repaired twice last month has burst again near George Town crossing.", "en", "Prayagraj", "George Town", "high", "reopened"),
            ],
        },
        {
            "cluster_key": "transformer_capacity",
            "cluster_title": "Inadequate Transformer Capacity",
            "cluster_desc": "Overloaded distribution transformers triggering unscheduled blackouts, phase faults, and severe voltage fluctuations during peak demand.",
            "category": "Electricity",
            "dept_name": "Electricity Board",
            "status": "verified",
            "confidence": 0.89,
            "cities": ["Noida", "Kanpur", "Meerut"],
            "complaints": [
                ("Frequent transformer tripping and power outage in Sector 62", "Transformer near Sector 62 residential block trips every hour during evening peak load causing blackout.", "en", "Noida", "Sector 62", "high", "open"),
                ("सेक्टर 62 में ट्रांसफार्मर बार-बार खराब हो रहा है", "नोएडा सेक्टर 62 में ओवरलोड होने से ट्रांसफार्मर बार-बार जल जाता है और घंटों बिजली गुल रहती है।", "hi", "Noida", "Sector 62", "high", "in_progress"),
                ("Severe voltage fluctuation damaging home appliances in Shastri Nagar", "Unstable high voltage fluctuations in Shastri Nagar Meerut burned out refrigerators and water motors.", "en", "Meerut", "Shastri Nagar", "high", "open"),
                ("Transformer sparking and fire hazard in Govind Nagar", "Overloaded 250 kVA transformer in Govind Nagar is emitting sparks and smoke creating danger for pedestrians.", "en", "Kanpur", "Govind Nagar", "critical", "in_progress"),
                ("गोविंद नगर में बिजली ट्रांसफार्मर से चिंगारी निकल रही है", "गोविंद नगर मुख्य बाजार के पास ट्रांसफार्मर में आग लगने का खतरा है और तार लटक रहे हैं।", "hi", "Kanpur", "Govind Nagar", "critical", "open"),
                ("12-hour unscheduled power cut in Sector 18", "Electricity supply cut since 12 hours after feeder burnout in Sector 18 Noida.", "en", "Noida", "Sector 18", "high", "resolved"),
                ("Repeated power blackout every night in Pallavpuram", "Daily 4-hour outage between 8 PM and midnight in Pallavpuram due to transformer overload.", "en", "Meerut", "Pallavpuram", "high", "reopened"),
                ("मेरठ शास्त्री नगर में रात भर बिजली कटौती", "शास्त्री नगर में गर्मी और लोड बढ़ने से रात में कई घंटे बिजली गुल रहती है।", "hi", "Meerut", "Shastri Nagar", "high", "open"),
                ("Live electric wire snapped near Kidwai Nagar school", "Snapped overhead conductor lying near Kidwai Nagar gate posing extreme electrocution danger.", "en", "Kanpur", "Kidwai Nagar", "critical", "resolved"),
                ("Phase failure and low voltage in Sector 44", "Only single phase working in Sector 44 Block B; voltage too low to run pumps.", "en", "Noida", "Sector 44", "medium", "resolved"),
                ("कानपुर काकादेव में वोल्टेज की भारी समस्या", "काकादेव क्षेत्र में कम वोल्टेज और बार-बार बिजली जाने से छात्रों की पढ़ाई प्रभावित हो रही है।", "hi", "Kanpur", "Kakadeo", "medium", "in_progress"),
                ("Transformer oil leak and feeder breakdown in Modipuram", "Leaking transformer oil and burnt fuse box leaving Modipuram lanes without electricity for 2 days.", "en", "Meerut", "Modipuram", "high", "open"),
            ],
        },
        {
            "cluster_key": "road_quality",
            "cluster_title": "Poor Road Construction Quality",
            "cluster_desc": "Rapidly deteriorating asphalt surfaces, deep crater potholes, and crumbling road shoulders leading to traffic accidents.",
            "category": "Road Maintenance",
            "dept_name": "Road & Infrastructure",
            "status": "verified",
            "confidence": 0.93,
            "cities": ["Lucknow", "Agra", "Jaipur", "Kanpur"],
            "complaints": [
                ("सड़क पर बड़ा गड्ढा है, कई दुर्घटनाएं हो चुकी हैं", "मुख्य चौराहे के पास सड़क पर बड़ा गड्ढा है जिसमें रात के समय दोपहिया वाहन गिर रहे हैं और कई दुर्घटनाएं हो चुकी हैं।", "hi", "Lucknow", "Alambagh", "critical", "open"),
                ("Deep potholes on Alambagh main road causing accidents", "Large dangerous potholes near Alambagh bus terminal causing daily two-wheeler accidents and traffic jams.", "en", "Lucknow", "Alambagh", "critical", "in_progress"),
                ("Newly paved road in Tajganj washed away within two months", "Substandard asphalt road laid near Tajganj Agra has completely crumbled into gravel and craters.", "en", "Agra", "Tajganj", "high", "open"),
                ("ताजगंज मार्ग पर सड़क की परत उखड़ गई है", "दो महीने पहले बनी सड़क पूरी तरह उखड़ गई है और बड़े गड्ढे बन गए हैं।", "hi", "Agra", "Tajganj", "high", "reopened"),
                ("Road collapse near Malviya Nagar railway overbridge", "A 4-foot wide section of carriageway caved in near Malviya Nagar posing severe accident risk.", "en", "Jaipur", "Malviya Nagar", "critical", "in_progress"),
                ("Broken divider and damaged asphalt in Mansarovar", "Broken concrete median and cratered road surface slowing traffic along Mansarovar Sector 5.", "en", "Jaipur", "Mansarovar", "high", "resolved"),
                ("जयपुर वैशाली नगर में टूटी सड़क से जाम और दुर्घटना", "वैशाली नगर मुख्य सड़क पर गहरे गड्ढों के कारण रोजाना दुर्घटना का खतरा बना रहता है।", "hi", "Jaipur", "Vaishali Nagar", "critical", "open"),
                ("Dangerous craters on Kamla Nagar arterial stretch", "Multiple deep potholes across Kamla Nagar Agra remain unrepaired despite previous closure.", "en", "Agra", "Kamla Nagar", "high", "reopened"),
                ("Footpath completely broken near Hazratganj Metro gate", "Collapsed paver blocks on pedestrian footpath forcing commuters onto busy traffic lane.", "en", "Lucknow", "Hazratganj", "medium", "resolved"),
                ("सड़क धंसने से यातायात बाधित, कमला नगर आगरा", "कमला नगर में सीवर खुदाई के बाद सड़क की मरम्मत नहीं की गई जिससे सड़क धंस गई है।", "hi", "Agra", "Kamla Nagar", "high", "open"),
                ("Uneven speed breakers without markings in C-Scheme", "Unmarked tall speed bumps causing vehicle underside damage and sudden braking accidents in C-Scheme.", "en", "Jaipur", "C-Scheme", "medium", "resolved"),
                ("Pothole cluster outside Swaroop Nagar hospital gate", "Ambulances forced to slow down over deep broken patches right outside hospital entry.", "en", "Kanpur", "Swaroop Nagar", "critical", "open"),
                ("आगरा सिकंदरा रोड पर गड्ढों की भरमार", "सिकंदरा हाईवे सर्विस लेन पर गहरे गड्ढों से आए दिन ई-रिक्शा पलट रहे हैं।", "hi", "Agra", "Sikandra", "critical", "in_progress"),
                ("Damaged road surface near Aliganj Sector H", "Severe gravel peeling and cracks on internal residential road in Aliganj.", "en", "Lucknow", "Aliganj", "medium", "resolved"),
                ("Repeated pothole formation at Raja Park market road", "Patchwork done three times failed again at Raja Park main junction.", "en", "Jaipur", "Raja Park", "high", "reopened"),
                ("लखनऊ आलमबाग में सड़क मरम्मत अधूरी छोड़ी गई", "आलमबाग में गड्ढे भरने का काम आधा छोड़कर ठेकेदार चला गया, धूल और पत्थर उड़ रहे हैं।", "hi", "Lucknow", "Alambagh", "high", "open"),
                ("Road edge erosion along Dayalbagh canal bridge", "Unsupported road shoulder eroding rapidly creating drop-off hazard for motorists.", "en", "Agra", "Dayalbagh", "high", "in_progress"),
                ("Request to resurface internal lane in Sanjay Place", "Aging asphalt wearing thin in Sanjay Place commercial block; resurfacing requested.", "en", "Agra", "Sanjay Place", "low", "open"),
            ],
        },
        {
            "cluster_key": "garbage_schedule",
            "cluster_title": "Irregular Garbage Collection Schedule",
            "cluster_desc": "Missed door-to-door waste collection routes and overflowing secondary dump bins creating foul odor and vector breeding.",
            "category": "Waste Management",
            "dept_name": "Sanitation & Health",
            "status": "investigating",
            "confidence": 0.87,
            "cities": ["Varanasi", "Jaipur", "Lucknow"],
            "complaints": [
                ("Garbage collection van not coming to Sigra for 5 days", "Door-to-door waste tipper skipped Sigra residential lanes for five consecutive days causing trash pileup.", "en", "Varanasi", "Sigra", "high", "open"),
                ("सिगरा में 5 दिनों से कचरा गाड़ी नहीं आई है", "वाराणसी के सिगरा क्षेत्र में कचरा संग्रहण वाहन न आने से घरों के बाहर कूड़े का ढेर लग गया है।", "hi", "Varanasi", "Sigra", "high", "open"),
                ("Overflowing municipal dustbin near Lanka Gate", "Open garbage bin near Lanka market overflowing onto road with stray cattle scattering waste.", "en", "Varanasi", "Lanka", "high", "in_progress"),
                ("लंका चौराहे के पास कूड़ा घर भरा पड़ा है", "कूड़ेदान से बदबू आ रही है और कचरा सड़क तक फैल गया है, तुरंत सफाई की आवश्यकता है।", "hi", "Varanasi", "Lanka", "high", "resolved"),
                ("Irregular garbage pickup in Raja Park Sector 2", "Waste collection schedule completely irregular in Raja Park; trash piles attracting flies.", "en", "Jaipur", "Raja Park", "medium", "open"),
                ("Burning of uncollected garbage pile in Bhelupur", "Piled garbage near Bhelupur park is set on fire creating toxic smoke hazard for children.", "en", "Varanasi", "Bhelupur", "critical", "open"),
                ("मालवीय नगर में कचरा निस्तारण की समस्या", "सप्ताह में केवल दो बार कचरा उठने से गली में भारी गंदगी और दुर्गंध फैली है।", "hi", "Jaipur", "Malviya Nagar", "medium", "in_progress"),
                ("No waste segregation or bin clearance in Indira Nagar", "Secondary garbage bins near Indira Nagar crossing not cleared for four days.", "en", "Lucknow", "Indira Nagar", "high", "resolved"),
                ("Trash littered around Godowlia pedestrian corridor", "Overfilled street bins at Godowlia spilling food waste and plastic debris.", "en", "Varanasi", "Godowlia", "medium", "reopened"),
                ("वैशाली नगर में कचरा गाड़ी का समय तय नहीं है", "सुबह कचरा गाड़ी न आने से नागरिक खुले में कूड़ा फेंकने को मजबूर हैं।", "hi", "Jaipur", "Vaishali Nagar", "medium", "resolved"),
            ],
        },
        {
            "cluster_key": "blocked_drainage",
            "cluster_title": "Blocked Drainage System",
            "cluster_desc": "Silt-choked storm drains, broken manhole covers, and sewage backflow causing chronic street waterlogging.",
            "category": "Drainage",
            "dept_name": "Drainage Department",
            "status": "verified",
            "confidence": 0.90,
            "cities": ["Varanasi", "Kanpur", "Prayagraj", "Meerut"],
            "complaints": [
                ("Blocked main sewer drain causing sewage overflow in Godowlia", "Choked underground sewer line in Godowlia backing up foul sewage onto main street.", "en", "Varanasi", "Godowlia", "critical", "open"),
                ("गोदौलिया में नाली जाम होने से गंदा पानी सड़क पर बह रहा है", "सीवर और नाली जाम होने से पूरे रास्ते में गंदा पानी भर गया है और बदबू फैल रही है।", "hi", "Varanasi", "Godowlia", "high", "in_progress"),
                ("Open broken manhole cover near Katra market", "Missing manhole lid in middle of Katra lane creates severe accident danger for pedestrians.", "en", "Prayagraj", "Katra", "critical", "in_progress"),
                ("कटरा बाजार के पास खुला मैनहोल दुर्घटना का कारण बन रहा है", "टूटे मैनहोल का ढक्कन न लगने से कई लोग और बच्चे गिरते-गिरते बचे हैं।", "hi", "Prayagraj", "Katra", "critical", "open"),
                ("Waterlogging after light rain in Govind Nagar", "Choked stormwater drains fail to clear rainwater leading to knee-deep waterlogging in Govind Nagar.", "en", "Kanpur", "Govind Nagar", "high", "open"),
                ("Choked nala overflowing into houses in Naini", "Primary nala full of plastic silt overflowing into ground-floor homes in Naini Prayagraj.", "en", "Prayagraj", "Naini", "critical", "reopened"),
                ("नैनी में मुख्य नाला चोक होने से घरों में पानी घुसा", "नाले की सफाई न होने से गंदा पानी लोगों के घरों के अंदर घुस रहा है।", "hi", "Prayagraj", "Naini", "critical", "open"),
                ("Stagnant drain water along Saket main road", "Unmaintained roadside drain stagnant for weeks in Saket Meerut.", "en", "Meerut", "Saket", "medium", "resolved"),
                ("Clogged stormwater drain near Sigra stadium", "Drainage grate completely blocked with debris causing water accumulation near stadium gate.", "en", "Varanasi", "Sigra", "high", "resolved"),
                ("गंगा नगर मेरठ में सीवर लाइन ओवरफ्लो हो रही है", "सीवर ओवरफ्लो से गली में चलना मुश्किल हो गया है और स्वास्थ्य खतरा बढ़ रहा है।", "hi", "Meerut", "Ganga Nagar", "high", "open"),
                ("Blocked culvert causing flooding near Jhunsi crossing", "Stormwater culvert obstructed by construction rubble causing stagnant pools.", "en", "Prayagraj", "Jhunsi", "high", "in_progress"),
                ("Sewer backflow inside Kidwai Nagar residential block", "Recurring sewer blockage causing toilet backflow across six ground-floor apartments.", "en", "Kanpur", "Kidwai Nagar", "high", "reopened"),
                ("भेलूपुर में बरसाती नाले की सफाई नहीं हुई", "मानसून से पहले नाले की गाद न निकलने के कारण हल्की बारिश में जलभराव हो जाता है।", "hi", "Varanasi", "Bhelupur", "medium", "resolved"),
                ("Damaged drain slab near Sarnath heritage approach", "Collapsed concrete slab over roadside drain endangering tourists and cyclists.", "en", "Varanasi", "Sarnath", "high", "open"),
            ],
        },
        {
            "cluster_key": "street_lighting",
            "cluster_title": "Insufficient Street Lighting Maintenance",
            "cluster_desc": "Prolonged darkness along residential sectors and arterial roads due to fused LED lamps, faulty timers, and damaged pole circuits.",
            "category": "Street Lighting",
            "dept_name": "Electricity Board",
            "status": "investigating",
            "confidence": 0.85,
            "cities": ["Noida", "Lucknow", "Meerut"],
            "complaints": [
                ("Street light not working in Sector 62 for past 2 weeks", "Twelve consecutive LED street light poles in Sector 62 Noida have been dark for past 2 weeks creating night safety risk.", "en", "Noida", "Sector 62", "high", "open"),
                ("सेक्टर 62 में दो हफ्ते से स्ट्रीट लाइट खराब पड़ी है", "नोएडा सेक्टर 62 की मुख्य सड़क पर रात में घना अंधेरा रहता है क्योंकि स्ट्रीट लाइट बंद है।", "hi", "Noida", "Sector 62", "high", "open"),
                ("Dark stretch along Sector 15 metro pedestrian path", "Non-functional lamp posts near Sector 15 metro station make night commuting unsafe.", "en", "Noida", "Sector 15", "high", "in_progress"),
                ("Street light timer switch faulty in Sector 50", "Street lights remain off at night and stay on during afternoon in Sector 50.", "en", "Noida", "Sector 50", "medium", "resolved"),
                ("अलीगंज सेक्टर के में खंभे की स्ट्रीट लाइट फ्यूज है", "पार्क के पास 6 खंभों की एलईडी लाइट खराब होने से रात में असुरक्षा बनी रहती है।", "hi", "Lucknow", "Aliganj", "medium", "open"),
                ("Broken electric light pole leaning on footpath in Sector 18", "Damaged streetlight pole leaning dangerously after minor vehicle hit in Sector 18.", "en", "Noida", "Sector 18", "critical", "in_progress"),
                ("Dim flickering street lamps on Pallavpuram Phase 2 road", "Voltage issue causing street lamps to flicker and turn off along Pallavpuram divider.", "en", "Meerut", "Pallavpuram", "medium", "resolved"),
                ("Request to install new LED street light at Ganga Nagar corner", "Dark blind turn near Ganga Nagar Sector B needs an additional LED lamp post.", "en", "Meerut", "Ganga Nagar", "low", "open"),
            ],
        },
        {
            "cluster_key": "water_contamination",
            "cluster_title": "Contaminated Drinking Water & Sewage Mixing",
            "cluster_desc": "Foul-smelling, muddy drinking water in household taps caused by cracked water pipes intersecting leaking sewer lines.",
            "category": "Water Supply",
            "dept_name": "Water Supply Department",
            "status": "verified",
            "confidence": 0.92,
            "cities": ["Kanpur", "Agra", "Varanasi"],
            "complaints": [
                ("Contaminated foul-smelling water in taps at Kakadeo", "Dirty yellowish water with sewage smell coming from drinking water taps in Kakadeo.", "en", "Kanpur", "Kakadeo", "critical", "open"),
                ("काकादेव में नल से गंदा और बदबूदार पानी आ रहा है", "पिछले चार दिनों से पीने के पानी में सीवर जैसा गंदा पानी मिल कर आ रहा है जिससे बीमारी का खतरा है।", "hi", "Kanpur", "Kakadeo", "critical", "in_progress"),
                ("Dirty muddy water supply causing stomach illness in Tajganj", "Multiple families reporting health issues and vomiting after drinking contaminated tap water in Tajganj.", "en", "Agra", "Tajganj", "critical", "open"),
                ("ताजगंज में दूषित पानी पीने से लोग बीमार पड़ रहे हैं", "पाइपलाइन लीकेज से गंदा पानी मिलने के कारण बच्चों में पेट की बीमारी फैलने का खतरा है।", "hi", "Agra", "Tajganj", "critical", "in_progress"),
                ("Sewage mixing in drinking water line near Lanka", "Blackish foul-smelling tap water supplied during morning hours near Lanka.", "en", "Varanasi", "Lanka", "critical", "reopened"),
                ("Muddy water flowing from taps in Sikandra Block D", "High turbidity and silt particles in municipal water supply across Sikandra.", "en", "Agra", "Sikandra", "high", "resolved"),
                ("सिविल लाइंस कानपुर में पानी की गुणवत्ता खराब", "नल के पानी से तेज दुर्गंध आ रही है, क्लोरीनेशन और पाइप जांच की आवश्यकता है।", "hi", "Kanpur", "Civil Lines", "high", "open"),
                ("Rust-colored water from overhead tank in Kamla Nagar", "Unwashed overhead water tank supplying reddish sediment water to households.", "en", "Agra", "Kamla Nagar", "high", "resolved"),
                ("Contaminated water supply near Bhelupur waterworks", "Lab test shows poor chlorine levels and turbidity in Bhelupur tap water.", "en", "Varanasi", "Bhelupur", "critical", "in_progress"),
                ("गोविंद नगर में गंदा पानी सप्लाई होने से स्वास्थ्य खतरा", "गोविंद नगर में टूटी सीवर लाइन के पास से गुजर रही पानी की पाइप से दूषित जल आ रहा है।", "hi", "Kanpur", "Govind Nagar", "critical", "open"),
            ],
        },
        {
            "cluster_key": "public_transport",
            "cluster_title": "Inadequate Public Bus Frequency & Route Gaps",
            "cluster_desc": "Long wait times during peak hours, irregular municipal bus schedules, and dilapidated transit shelters.",
            "category": "Public Transportation",
            "dept_name": "Transport Authority",
            "status": "hypothesis",
            "confidence": 0.82,
            "cities": ["Lucknow", "Jaipur", "Noida"],
            "complaints": [
                ("Irregular city bus service on Gomti Nagar to Charbagh route", "Commuters wait over 45 minutes during morning rush hours due to irregular city bus frequency.", "en", "Lucknow", "Gomti Nagar", "medium", "open"),
                ("गोमती नगर से चारबाग बस सेवा बहुत अनियमित है", "सुबह ऑफिस के समय बस न मिलने से यात्रियों को भारी देरी और भीड़ का सामना करना पड़ता है।", "hi", "Lucknow", "Gomti Nagar", "medium", "open"),
                ("Broken bus stop shelter at Mansarovar Metro feeder point", "Damaged roof and missing seating at Mansarovar bus shelter exposing passengers to sun and rain.", "en", "Jaipur", "Mansarovar", "medium", "in_progress"),
                ("Auto rickshaws overcharging outside Noida Sector 18", "Lack of regulated feeder buses forcing commuters to pay excessive auto fares at Sector 18.", "en", "Noida", "Sector 18", "medium", "open"),
                ("Delayed evening buses on Malviya Nagar route", "Last two scheduled city buses skipped Malviya Nagar stop leaving commuters stranded.", "en", "Jaipur", "Malviya Nagar", "high", "resolved"),
                ("नोएडा सेक्टर 62 में पीक आवर्स में बसों की कमी", "सुबह और शाम दफ्तर के समय बसें बहुत कम चलती हैं जिससे भारी भीड़ रहती है।", "hi", "Noida", "Sector 62", "medium", "in_progress"),
                ("Non-working traffic signal at Vaishali Nagar crossing", "Malfunctioning traffic signal causing severe bus delays and traffic bottleneck at Vaishali Nagar.", "en", "Jaipur", "Vaishali Nagar", "high", "resolved"),
                ("Request to add morning feeder bus for Sector 50", "Resident welfare association inquiry requesting morning shuttle bus frequency increase.", "en", "Noida", "Sector 50", "low", "open"),
                ("अलीगंज बस स्टॉप पर शेड और समय सारिणी नहीं है", "बस स्टॉप पर छाया और रूट जानकारी बोर्ड न होने से बुजुर्ग यात्रियों को कठिनाई होती है।", "hi", "Lucknow", "Aliganj", "low", "resolved"),
                ("Overcrowded municipal buses on Hazratganj corridor", "Insufficient bus capacity during 9 AM peak office hours on Hazratganj route.", "en", "Lucknow", "Hazratganj", "medium", "open"),
            ],
        },
        {
            "cluster_key": "sanitation_neglect",
            "cluster_title": "Unhygienic Public Toilets & Sanitation Neglect",
            "cluster_desc": "Absent cleaning schedules, choked public washrooms, and stagnant mosquito-breeding zones creating public health hazards.",
            "category": "Sanitation",
            "dept_name": "Sanitation & Health",
            "status": "investigating",
            "confidence": 0.84,
            "cities": ["Prayagraj", "Agra", "Meerut"],
            "complaints": [
                ("Public toilet near Civil Lines bus stand in unhygienic condition", "Community washroom has broken taps, no cleaning for days, and unbearable foul smell.", "en", "Prayagraj", "Civil Lines", "high", "open"),
                ("सिविल लाइंस बस अड्डे के पास सार्वजनिक शौचालय बेहद गंदा है", "सफाई न होने और पानी बंद होने के कारण सार्वजनिक शौचालय का उपयोग करना असंभव हो गया है।", "hi", "Prayagraj", "Civil Lines", "high", "in_progress"),
                ("Mosquito breeding and dengue health risk in Sanjay Place", "Stagnant filthy water and uncleaned garbage corners causing severe mosquito menace and dengue threat.", "en", "Agra", "Sanjay Place", "critical", "open"),
                ("संजय प्लेस में मच्छरों का प्रकोप और फॉगिंग की मांग", "गंदगी और रुके पानी से डेंगू व मलेरिया फैलने का खतरा बढ़ गया है, तुरंत फॉगिंग कराई जाए।", "hi", "Agra", "Sanjay Place", "critical", "in_progress"),
                ("Sanitation workers absent for a week in Shastri Nagar", "Street sweeping completely halted in Shastri Nagar Lane 4 with rotting waste.", "en", "Meerut", "Shastri Nagar", "medium", "resolved"),
                ("Foul odor and unsanitary conditions outside Dayalbagh market", "Open waste pit and clogged gutter outside market creating acute public health nuisance.", "en", "Agra", "Dayalbagh", "high", "open"),
                ("प्रयागराज जंक्शन कटरा मार्ग पर सफाई व्यवस्था ठप", "बाजार क्षेत्र में झाड़ू और कीटाणुनाशक छिड़काव न होने से भारी गंदगी फैली है।", "hi", "Prayagraj", "Katra", "high", "resolved"),
                ("Broken septic tank leaking near Modipuram colony", "Overflowing community septic chamber releasing raw waste near playground.", "en", "Meerut", "Modipuram", "critical", "reopened"),
            ],
        },
    ]

    # Add 15 additional diverse complaints across all 8 categories & cities (total = 120!)
    extra_complaints = [
        ("New residential water connection inquiry in Aliganj", "Request for timeline and documentation required for new domestic water connection in Aliganj.", "Water Supply", "Water Supply Department", "en", "Lucknow", "Aliganj", "low", "resolved"),
        ("Water meter faulty showing inflated reading in C-Scheme", "Mechanical water meter spinning continuously even when main valve is closed.", "Water Supply", "Water Supply Department", "en", "Jaipur", "C-Scheme", "medium", "resolved"),
        ("बिजली का नया मीटर लगाने का अनुरोध, सेक्टर 44", "नए मकान में घरेलू बिजली कनेक्शन और मीटर लगाने हेतु आवेदन लंबित है।", "Electricity", "Electricity Board", "hi", "Noida", "Sector 44", "low", "resolved"),
        ("Hanging low-tension cable near George Town park", "Loose power cable hanging below 8 feet height posing danger to children.", "Electricity", "Electricity Board", "en", "Prayagraj", "George Town", "critical", "open"),
        ("Need road markings and zebra crossing near Dayalbagh school", "Request to paint pedestrian crossing and install school zone signage.", "Road Maintenance", "Road & Infrastructure", "en", "Agra", "Dayalbagh", "low", "open"),
        ("स्ट्रीट लाइट का खंभा झुक गया है, शास्त्री नगर", "तेज हवा के बाद स्ट्रीट लाइट का खंभा सड़क की तरफ झुक गया है।", "Street Lighting", "Electricity Board", "hi", "Meerut", "Shastri Nagar", "high", "in_progress"),
        ("Street lights off along Ring Road near Sarnath", "Twelve highway street lights dead between Sarnath crossing and ring road junction.", "Street Lighting", "Electricity Board", "en", "Varanasi", "Sarnath", "high", "open"),
        ("Drainage grating missing near Sector 15 underpass", "Missing iron grate over storm drain posing tire burst and fall hazard.", "Drainage", "Drainage Department", "en", "Noida", "Sector 15", "high", "resolved"),
        ("झूंसी क्षेत्र में मानसून से पहले नालों की सफाई का अनुरोध", "आगामी बारिश से पहले मुख्य नाले की गाद निकालने हेतु निवेदन।", "Drainage", "Drainage Department", "hi", "Prayagraj", "Jhunsi", "low", "resolved"),
        ("Request for covered waste bins in Raja Park market", "Shopkeepers requesting additional twin segregated dustbins along market lane.", "Waste Management", "Sanitation & Health", "en", "Jaipur", "Raja Park", "low", "open"),
        ("सफाई अभियान और फॉगिंग हेतु अनुरोध, सिविल लाइंस कानपुर", "रविवार को आवासीय कॉलोनी में विशेष स्वच्छता और फॉगिंग अभियान चलाने की मांग।", "Sanitation", "Sanitation & Health", "hi", "Kanpur", "Civil Lines", "low", "resolved"),
        ("Bus route information board missing at Alambagh stand", "Commuters unable to verify platform numbers due to missing route display.", "Public Transportation", "Transport Authority", "en", "Lucknow", "Alambagh", "low", "resolved"),
        ("No water supply since 3 days in Gomti Nagar Sector 4", "Duplicate escalation: Gomti Nagar Sector 4 facing zero water supply for 3 days.", "Water Supply", "Water Supply Department", "en", "Lucknow", "Gomti Nagar", "high", "open"),
        ("Street light not working in Sector 62 Block B for 2 weeks", "Multiple LED lights out on Sector 62 Block B inner road for past two weeks.", "Street Lighting", "Electricity Board", "en", "Noida", "Sector 62", "high", "open"),
        ("Deep potholes causing accidents on Alambagh station road", "Severe road potholes near Alambagh causing daily bike skids and accidents.", "Road Maintenance", "Road & Infrastructure", "en", "Lucknow", "Alambagh", "critical", "open"),
    ]

    all_created_complaints: List[Complaint] = []
    cluster_complaint_map: Dict[str, List[Complaint]] = {tpl["cluster_key"]: [] for tpl in cluster_templates}
    first_by_cluster: Dict[str, Complaint] = {}

    # Seed cluster-aligned complaints (105 complaints)
    for tpl in cluster_templates:
        c_key = tpl["cluster_key"]
        dept = departments[tpl["dept_name"]]
        for idx, item in enumerate(tpl["complaints"]):
            title, desc, lang, city, loc_name, prio, c_status = item
            info = CITY_DATA[city]
            loc_match = [l for l in info["localities"] if l[0] == loc_name]
            d_lat, d_lng = (loc_match[0][1], loc_match[0][2]) if loc_match else (0.01, 0.01)
            lat = round(info["coords"][0] + d_lat + rng.uniform(-0.0025, 0.0025), 5)
            lng = round(info["coords"][1] + d_lng + rng.uniform(-0.0025, 0.0025), 5)

            days_ago = rng.randint(1, 175)
            sub_dt = now - timedelta(days=days_ago, hours=rng.randint(0, 23))
            res_dt = None
            if c_status == "resolved":
                res_dt = min(now, sub_dt + timedelta(days=rng.randint(1, 12), hours=rng.randint(1, 18)))

            ai_res = analyze_complaint(title, desc, lang)
            is_dup = idx in (1, 6, 12) and c_key in ("aging_water", "road_quality", "street_lighting")
            is_rec = (idx % 3 == 0) or c_status == "reopened" or is_dup
            reopened_cnt = rng.randint(1, 3) if c_status == "reopened" else 0
            dup_of_id = first_by_cluster[c_key].id if is_dup and c_key in first_by_cluster else None

            comp = Complaint(
                title=title,
                description=desc,
                category=tpl["category"],
                department_id=dept.id,
                location=loc_name,
                district=city,
                state=info["state"],
                latitude=lat,
                longitude=lng,
                language=lang,
                status=c_status,
                priority=prio,
                complainant_name_hash=_hash_name(f"citizen_{c_key}_{idx}"),
                submission_date=sub_dt,
                resolution_date=res_dt,
                is_duplicate=is_dup,
                is_recurring=is_rec,
                duplicate_of_id=dup_of_id,
                reopened_count=reopened_cnt,
                ai_category=ai_res["category"],
                ai_summary=ai_res["summary"],
                ai_confidence=ai_res["confidence"],
                created_at=sub_dt,
            )
            db.add(comp)
            db.flush()

            if idx == 0:
                first_by_cluster[c_key] = comp

            all_created_complaints.append(comp)
            cluster_complaint_map[c_key].append(comp)

    # Seed 15 extra complaints (total 120)
    for idx, item in enumerate(extra_complaints):
        title, desc, cat, dept_name, lang, city, loc_name, prio, c_status = item
        dept = departments[dept_name]
        info = CITY_DATA[city]
        loc_match = [l for l in info["localities"] if l[0] == loc_name]
        d_lat, d_lng = (loc_match[0][1], loc_match[0][2]) if loc_match else (0.01, 0.01)
        lat = round(info["coords"][0] + d_lat + rng.uniform(-0.0025, 0.0025), 5)
        lng = round(info["coords"][1] + d_lng + rng.uniform(-0.0025, 0.0025), 5)

        days_ago = rng.randint(0, 170)
        sub_dt = now - timedelta(days=days_ago, hours=rng.randint(0, 23))
        res_dt = (
            min(now, sub_dt + timedelta(days=rng.randint(1, 9)))
            if c_status == "resolved"
            else None
        )
        ai_res = analyze_complaint(title, desc, lang)

        is_dup = idx >= 12
        dup_of_id = None
        if idx == 12 and "aging_water" in first_by_cluster:
            dup_of_id = first_by_cluster["aging_water"].id
        elif idx == 13 and "street_lighting" in first_by_cluster:
            dup_of_id = first_by_cluster["street_lighting"].id
        elif idx == 14 and "road_quality" in first_by_cluster:
            dup_of_id = first_by_cluster["road_quality"].id

        comp = Complaint(
            title=title,
            description=desc,
            category=cat,
            department_id=dept.id,
            location=loc_name,
            district=city,
            state=info["state"],
            latitude=lat,
            longitude=lng,
            language=lang,
            status=c_status,
            priority=prio,
            complainant_name_hash=_hash_name(f"citizen_extra_{idx}"),
            submission_date=sub_dt,
            resolution_date=res_dt,
            is_duplicate=is_dup,
            is_recurring=is_dup,
            duplicate_of_id=dup_of_id,
            reopened_count=0,
            ai_category=ai_res["category"],
            ai_summary=ai_res["summary"],
            ai_confidence=ai_res["confidence"],
            created_at=sub_dt,
        )
        db.add(comp)
        db.flush()
        all_created_complaints.append(comp)

    # Update department summary metrics
    for dept in departments.values():
        d_comps = [c for c in all_created_complaints if c.department_id == dept.id]
        total_d = len(d_comps)
        res_d = sum(1 for c in d_comps if c.status == "resolved")
        dept.total_complaints = total_d
        dept.resolution_rate = round((res_d / total_d) * 100.0, 2) if total_d > 0 else 0.0

    # ------------------------------------------------------------------
    # 4. Similarity Matches (26+ pre-computed matches)
    # ------------------------------------------------------------------
    similarity_pairs: List[Tuple[Complaint, Complaint, float, str, str]] = []

    def _add_match(c1: Complaint, c2: Complaint, score: float, m_type: str, reason: str) -> None:
        similarity_pairs.append((c1, c2, score, m_type, reason))

    # Cross-link related complaints within clusters and extra duplicates
    aw = cluster_complaint_map["aging_water"]
    _add_match(aw[0], aw[6], 0.87, "exact", "Exact match (87.0% similarity): identical water outage complaint in Gomti Nagar, Lucknow.")
    _add_match(aw[0], aw[12], 0.89, "exact", "Exact match (89.0% similarity): duplicate 72-hour no-water report in Gomti Nagar.")
    _add_match(aw[0], aw[1], 0.74, "near", "Near match (74.0% similarity): bilingual English/Hindi duplicate regarding 3-day water cutoff in Gomti Nagar.")
    _add_match(aw[2], aw[3], 0.72, "near", "Near match (72.0% similarity): bilingual report of pipeline burst at Hazratganj crossing.")
    _add_match(aw[4], aw[9], 0.54, "reopened", "Reopened pattern (54.0% similarity): recurring water line leak/outage in Lucknow.")
    _add_match(aw[5], aw[7], 0.63, "near", "Near match (63.0% similarity): leaking pipeline and low pressure in Swaroop Nagar, Kanpur.")
    _add_match(aw[8], aw[14], 0.51, "recurring", "Recurring pattern (51.0% similarity): repeated water main failures in Prayagraj.")
    _add_match(aw[0], all_created_complaints[117], 0.92, "exact", "Exact match (92.0% similarity): duplicate escalation for zero water supply in Gomti Nagar.")

    tc = cluster_complaint_map["transformer_capacity"]
    _add_match(tc[0], tc[1], 0.76, "near", "Near match (76.0% similarity): bilingual report of transformer tripping in Sector 62, Noida.")
    _add_match(tc[3], tc[4], 0.78, "near", "Near match (78.0% similarity): bilingual critical sparking transformer report in Govind Nagar, Kanpur.")
    _add_match(tc[2], tc[7], 0.56, "recurring", "Recurring match (56.0% similarity): repeated power cuts and voltage instability in Shastri Nagar, Meerut.")
    _add_match(tc[6], tc[11], 0.49, "reopened", "Reopened match (49.0% similarity): chronic transformer overload in Meerut.")

    rq = cluster_complaint_map["road_quality"]
    _add_match(rq[0], rq[1], 0.79, "near", "Near match (79.0% similarity): bilingual critical pothole accident complaint in Alambagh, Lucknow.")
    _add_match(rq[1], all_created_complaints[119], 0.91, "exact", "Exact match (91.0% similarity): identical deep pothole accident alert on Alambagh road.")
    _add_match(rq[2], rq[3], 0.75, "near", "Near match (75.0% similarity): newly paved road peeling off in Tajganj, Agra.")
    _add_match(rq[7], rq[9], 0.67, "near", "Near match (67.0% similarity): road damage and caved stretch in Kamla Nagar, Agra.")
    _add_match(rq[4], rq[6], 0.57, "recurring", "Recurring match (57.0% similarity): severe pothole accident hotspots across Jaipur.")
    _add_match(rq[1], rq[15], 0.64, "near", "Near match (64.0% similarity): unfinished pothole repairs in Alambagh, Lucknow.")

    gs = cluster_complaint_map["garbage_schedule"]
    _add_match(gs[0], gs[1], 0.81, "near", "Near match (81.0% similarity): bilingual 5-day missed garbage van complaint in Sigra, Varanasi.")
    _add_match(gs[2], gs[3], 0.77, "near", "Near match (77.0% similarity): overflowing dump bin at Lanka crossing, Varanasi.")
    _add_match(gs[4], gs[6], 0.52, "recurring", "Recurring match (52.0% similarity): irregular waste collection across Jaipur wards.")

    bd = cluster_complaint_map["blocked_drainage"]
    _add_match(bd[0], bd[1], 0.80, "near", "Near match (80.0% similarity): bilingual blocked sewer and street sewage flow in Godowlia, Varanasi.")
    _add_match(bd[2], bd[3], 0.82, "near", "Near match (82.0% similarity): bilingual open manhole hazard at Katra market, Prayagraj.")
    _add_match(bd[5], bd[6], 0.79, "near", "Near match (79.0% similarity): choked nala flooding homes in Naini, Prayagraj.")

    sl = cluster_complaint_map["street_lighting"]
    _add_match(sl[0], sl[1], 0.83, "near", "Near match (83.0% similarity): bilingual 2-week street light outage in Sector 62, Noida.")
    _add_match(sl[0], all_created_complaints[118], 0.93, "exact", "Exact match (93.0% similarity): duplicate LED outage report in Sector 62, Noida.")

    wc = cluster_complaint_map["water_contamination"]
    _add_match(wc[0], wc[1], 0.81, "near", "Near match (81.0% similarity): bilingual contaminated foul-smelling water in Kakadeo, Kanpur.")
    _add_match(wc[2], wc[3], 0.82, "near", "Near match (82.0% similarity): bilingual tap water contamination illness report in Tajganj, Agra.")

    for c1, c2, score, m_type, reason in similarity_pairs:
        db.add(
            SimilarityMatch(
                complaint_a_id=c1.id,
                complaint_b_id=c2.id,
                similarity_score=score,
                match_type=m_type,
                explanation=reason,
            )
        )
    db.flush()

    # ------------------------------------------------------------------
    # 5. Root Cause Clusters (9) + Evidences
    # ------------------------------------------------------------------
    clusters_by_key: Dict[str, RootCauseCluster] = {}
    for tpl in cluster_templates:
        c_key = tpl["cluster_key"]
        members = cluster_complaint_map[c_key]
        dept = departments[tpl["dept_name"]]
        loc_counts = Counter(f"{c.location}, {c.district}" for c in members)
        affected_locs = [loc for loc, _ in loc_counts.most_common()]
        crit_high = sum(1 for c in members if c.priority in ("critical", "high"))
        reopened = sum(1 for c in members if c.status == "reopened")

        cluster = RootCauseCluster(
            title=tpl["cluster_title"],
            description=tpl["cluster_desc"],
            category=tpl["category"],
            department_id=dept.id,
            complaint_count=len(members),
            affected_locations=affected_locs,
            confidence_score=tpl["confidence"],
            status=tpl["status"],
            evidence_summary=(
                f"Aggregated {len(members)} citizen complaints ({crit_high} critical/high priority, "
                f"{reopened} reopened) across {', '.join(affected_locs[:4])}."
            ),
        )
        db.add(cluster)
        db.flush()
        clusters_by_key[c_key] = cluster

        for idx, comp in enumerate(members):
            rel = round(max(0.68, min(0.96, 0.95 - idx * 0.015)), 4)
            db.add(
                RootCauseEvidence(
                    cluster_id=cluster.id,
                    complaint_id=comp.id,
                    relevance_score=rel,
                    evidence_text=f"{comp.title} — {comp.location}, {comp.district} [{comp.priority}/{comp.status}]",
                )
            )
    db.flush()

    # ------------------------------------------------------------------
    # 6. AI Recommendations (18 realistic recommendations, 2 per root cause)
    # ------------------------------------------------------------------
    rec_specs = [
        ("aging_water", "Water Supply Department", "Replace Corroded Cast-Iron Water Mains in Gomti Nagar & Hazratganj", "Phase-wise replacement of 4.2 km aging cast-iron mains with high-density HDPE pipelines and pressure-reducing valves.", "Repeated bursts and 72-hour outages stem from 35-year-old corroded pipes failing under peak pumping pressure.", "15 clustered Water Supply complaints across Lucknow, Kanpur, and Prayagraj.", "critical", "implemented", "Approved and phase-1 HDPE replacement completed in Gomti Nagar Block C.", "Er. Rajeshwari Verma", -35),
        ("aging_water", "Water Supply Department", "Install District Metered Area (DMA) Acoustic Leak Sensors", "Deploy inline flow and acoustic leak sensors across Hazratganj, Swaroop Nagar, and Civil Lines feeders.", "Continuous micro-leak monitoring detects underground pipe cracks before catastrophic bursts occur.", "6 recurring leakage and low-pressure complaints in central wards.", "high", "accepted", "Procurement cleared for 12 DMA sensor nodes.", "Er. R. K. Mishra", 20),
        ("transformer_capacity", "Electricity Board", "Upgrade Overloaded 250 kVA Transformers to 400 kVA in Sector 62 & Govind Nagar", "Augment transformer capacity and install automated load-balancing feeders in high-density residential blocks.", "Evening peak-load tripping and sparking faults correlate directly with 130% transformer utilization.", "12 Electricity complaints including critical sparking hazard reports.", "critical", "implemented", "Two 400 kVA transformers commissioned in Sector 62 and Govind Nagar.", "Er. Arvind Kulkarni", -25),
        ("transformer_capacity", "Electricity Board", "Convert Bare Overhead Conductors to Insulated Aerial Bunched Cable", "Replace bare feeder spans in Kidwai Nagar and Shastri Nagar with insulated ABC lines.", "Prevents live-wire snap hazards and unauthorized hooking that trigger voltage drops.", "Critical live-wire snap and repeated phase failure reports.", "high", "accepted", "Work order issued for 8 km ABC stringing.", "Er. S. P. Singh", 25),
        ("road_quality", "Road & Infrastructure", "Execute Rapid Cold-Mix Pothole Sealing on Alambagh & Tajganj Arterials", "Deploy mobile asphalt patching units with 48-hour SLA for critical pothole accident zones.", "Deep craters near transit hubs and hospital gates are driving daily two-wheeler accidents.", "18 Road Maintenance complaints including 7 critical accident alerts.", "critical", "implemented", "Emergency patching completed on Alambagh and Sikandra stretches.", "Er. Meenakshi Tiwari", -20),
        ("road_quality", "Road & Infrastructure", "Enforce Contractor Defect-Liability Core Audits on Resurfaced Roads", "Conduct core-thickness and bitumen quality testing in Tajganj, Kamla Nagar, and Raja Park before releasing final bills.", "Premature crumbling within 60 days of paving indicates substandard compaction and bitumen mix.", "Multiple reopened complaints on recently paved roads.", "high", "accepted", "Third-party lab sampling mandated for all ward road works.", "Er. Vikram Inspector", 15),
        ("garbage_schedule", "Sanitation & Health", "Enable GPS Geofenced Route Monitoring for Door-to-Door Tippers", "Mandate GPS tracking and ward checkpoint alerts for waste collection vehicles in Sigra and Raja Park.", "Unmonitored route skips leave outer lanes unserviced for 4-5 days consecutively.", "10 Waste Management complaints citing missed pickups and burning trash.", "high", "accepted", "GPS transponders installed on 18 municipal tippers in Varanasi.", "Dr. Sanjay Deshmukh", 18),
        ("garbage_schedule", "Sanitation & Health", "Replace Open Dhalao Bins with Twice-Daily Cleared Portable Compactors", "Install sealed 1100L bins and covered compactors at Lanka and Godowlia market hubs.", "Eliminates trash overflow, stray cattle congregation, and foul odor.", "High-frequency complaints from Lanka Gate and Godowlia corridor.", "high", "pending", None, None, 30),
        ("blocked_drainage", "Drainage Department", "Deploy Super-Sucker Desilting Units Across Godowlia & Naini Trunk Drains", "Run mechanized high-pressure jetting and desilting along choked main sewers and nalas.", "Silt and plastic accumulation causes raw sewage backflow into streets and ground-floor residences.", "14 Drainage complaints across Varanasi, Kanpur, and Prayagraj.", "critical", "implemented", "Desilting of 6.5 km trunk drain completed ahead of schedule.", "Er. Pradeep Saxena", -30),
        ("blocked_drainage", "Drainage Department", "Standardize Heavy-Duty FRC Manhole Lids & Inlet Silt Traps", "Replace missing manhole covers in Katra and install mesh silt traps at stormwater inlets.", "Eliminates open-manhole fall hazards and stops solid waste from choking underground pipes.", "Critical open manhole hazard complaints in Katra and Sarnath.", "high", "accepted", "Batch of 150 FRC covers delivered to ward depots.", "Er. Pradeep Saxena", 12),
        ("street_lighting", "Electricity Board", "Retrofit Faulty Sodium Fixtures with Astronomical-Timer LED Luminaires", "Replace dead streetlights in Sector 62, Sector 15, and Aliganj with IP66 LEDs and automated timers.", "Manual switching errors and legacy lamps create multi-week dark stretches along commuter corridors.", "8 Street Lighting complaints heavily concentrated in Noida Sector 62.", "high", "implemented", "140 LED luminaires and 8 timer panels installed in Sector 62 & 15.", "Er. Arvind Kulkarni", -18),
        ("street_lighting", "Electricity Board", "Launch Nightly Hydraulic Ladder Inspection Loop", "Operate dedicated night patrol van to resolve pole and circuit faults within 48 hours.", "Proactive detection removes reliance on repeated citizen complaints for dark zones.", "Repeated 2-week outage durations before repair initiation.", "medium", "pending", None, None, 28),
        ("water_contamination", "Water Supply Department", "Separate Cross-Intersecting Water & Sewer Lines in Kakadeo & Tajganj", "Excavate and re-align drinking water distribution pipes away from leaking sewer trenches.", "Negative suction pressure draws sewage into cracked water joints causing illness outbreaks.", "10 critical contamination and waterborne illness complaints.", "critical", "accepted", "Emergency isolation and trench realignment started in Kakadeo.", "Er. Rajeshwari Verma", 10),
        ("water_contamination", "Water Supply Department", "Institute Daily Residual Chlorine & Turbidity Testing at Ward Taps", "Deploy handheld digital colorimeters with daily morning water quality logging across Agra and Kanpur.", "Verifies potable safety and provides early warning before contamination spreads.", "High-turbidity and foul-odor complaints across 3 districts.", "high", "pending", None, None, 22),
        ("public_transport", "Transport Authority", "Reallocate Peak-Hour Bus Fleet to Gomti Nagar & Sector 62 Corridors", "Increase morning/evening bus frequency from 45-min to 12-min headways on high-demand routes.", "Severe commuter wait times during 8-11 AM and 5-8 PM cause overcrowding and modal shift to unsafe autos.", "10 Public Transportation complaints from Lucknow, Jaipur, and Noida.", "high", "accepted", "4 additional electric buses assigned to Gomti Nagar–Charbagh corridor.", "Sh. Vikramaditya Rao", 14),
        ("public_transport", "Transport Authority", "Upgrade Bus Shelters with Weather Canopy & Route Display Boards", "Refurbish shelters at Mansarovar and Aliganj with route timetables and solar lighting.", "Improves commuter comfort and reduces confusion at major transit nodes.", "Multiple shelter and timetable deficiency reports.", "medium", "rejected", "Deferred to next quarter Smart City transit tender due to budget realignment.", "Sh. Vikramaditya Rao", 60),
        ("sanitation_neglect", "Sanitation & Health", "Enforce Biometric Shift Attendance & Mechanized Public Toilet Cleaning", "Link contractor payments at Civil Lines bus stand toilets to hourly cleaning logs and plumbing uptime.", "Irregular manual attendance left high-footfall public toilets unusable.", "8 Sanitation complaints noting unhygienic washrooms and absent sweepers.", "high", "accepted", "Mechanized jet-washing schedule active at Civil Lines complex.", "Dr. Sanjay Deshmukh", 12),
        ("sanitation_neglect", "Sanitation & Health", "Weekly Vector-Control Fogging & Larvicidal Spraying in Hotspot Wards", "Conduct scheduled anti-larval fogging in Sanjay Place, Dayalbagh, and Modipuram.", "Eliminates dengue/malaria mosquito breeding in stagnant pockets.", "Critical health hazard alerts in Agra and Meerut.", "critical", "pending", None, None, 15),
    ]

    recs: List[AIRecommendation] = []
    for (
        c_key,
        dept_name,
        title,
        desc,
        reasoning,
        evidence,
        prio,
        r_status,
        feedback,
        assigned_to,
        target_offset,
    ) in rec_specs:
        rec = AIRecommendation(
            root_cause_id=clusters_by_key[c_key].id,
            title=title,
            description=desc,
            reasoning=reasoning,
            evidence=evidence,
            priority=prio,
            department_id=departments[dept_name].id,
            status=r_status,
            officer_feedback=feedback,
            assigned_to=assigned_to,
            target_date=now + timedelta(days=target_offset),
            created_at=now - timedelta(days=rng.randint(25, 90)),
        )
        db.add(rec)
        db.flush()
        recs.append(rec)

    # ------------------------------------------------------------------
    # 7. Preventive Actions (12 actions linked to accepted/implemented recommendations)
    # ------------------------------------------------------------------
    actions_specs = [
        (recs[0].id, "Gomti Nagar Phase-1 HDPE Pipeline Replacement", "Replaced 1.8 km corroded cast-iron main in Gomti Nagar Block C & Vishal Khand with HDPE piping.", "completed", "Er. Rajeshwari Verma", -65, -22, "Pressure stabilized across 1,400 households; zero bursts post-commissioning."),
        (recs[1].id, "DMA Acoustic Leak Sensor Deployment (Hazratganj)", "Installing 12 acoustic leak loggers and digital pressure gauges along Hazratganj distribution ring.", "in_progress", "Er. R. K. Mishra", -18, None, "8 of 12 telemetry nodes active and streaming pressure data."),
        (recs[2].id, "Sector 62 & Govind Nagar 400 kVA Transformer Upgrade", "Commissioned two upgraded 400 kVA transformers with smart load-shedding relays.", "completed", "Er. Arvind Kulkarni", -55, -19, "Peak evening voltage stabilized at 228V; tripping reduced sharply."),
        (recs[3].id, "ABC Insulated Feeder Conversion in Kanpur South", "Stringing 8 km Aerial Bunched Cable along Kidwai Nagar and Govind Nagar feeders.", "in_progress", "Er. S. P. Singh", -14, None, "4.5 km completed; remaining span scheduled for next weekend."),
        (recs[4].id, "Alambagh & Sikandra Rapid Pothole Resurfacing", "Executed cold-mix and hot-asphalt micro-surfacing across 14 high-severity pothole zones.", "completed", "Er. Meenakshi Tiwari", -48, -15, "All critical craters sealed and reflective safety paint applied."),
        (recs[5].id, "Core-Sampling Quality Audit Across Agra Wards", "Mandatory third-party core density testing initiated for Tajganj and Kamla Nagar road contractors.", "in_progress", "Field Inspector", -10, None, "3 contractor stretches flagged for warranty rework."),
        (recs[6].id, "Varanasi Waste Tipper GPS Geofencing Rollout", "Equipped 18 collection vehicles in Sigra, Lanka, and Bhelupur with live GPS route tracking.", "completed", "Dr. Sanjay Deshmukh", -40, -12, "Daily ward coverage improved from 64% to 96%."),
        (recs[8].id, "Godowlia & Naini Super-Sucker Drain Desilting", "Cleared 6.5 km of main trunk sewer and removed 420 metric tons of accumulated silt.", "completed", "Er. Pradeep Saxena", -60, -25, "Zero waterlogging observed during recent 45mm rainfall spell."),
        (recs[9].id, "Katra & Sarnath Heavy-Duty Manhole Replacement", "Replacing 45 damaged/missing manhole covers with bolted FRC lids and inlet mesh grates.", "in_progress", "Er. Pradeep Saxena", -9, None, "31 covers installed; 14 remaining in interior lanes."),
        (recs[10].id, "Noida Sector 62 & 15 Smart LED Retrofit", "Replaced 140 legacy street lights with IP66 LED fixtures and astronomical timers.", "completed", "Er. Arvind Kulkarni", -42, -14, "Night illumination uptime restored to 99.2%."),
        (recs[12].id, "Kakadeo Water-Sewer Pipeline Realignment", "Excavated and separated cross-contaminated potable water lines from adjacent sewer conduits.", "in_progress", "Er. Rajeshwari Verma", -8, None, "Chlorine residual now testing normal across 60% of block."),
        (recs[14].id, "Gomti Nagar–Charbagh Peak Express Bus Augmentation", "Adding 4 electric buses and dedicated morning express trips to cut commuter wait times.", "planned", "Sh. Vikramaditya Rao", 5, None, "Fleet scheduling finalized; launch set for next Monday."),
    ]

    actions: List[PreventiveAction] = []
    for rec_id, title, desc, a_status, officer, start_off, comp_off, notes in actions_specs:
        action = PreventiveAction(
            recommendation_id=rec_id,
            title=title,
            description=desc,
            status=a_status,
            assigned_officer=officer,
            start_date=now + timedelta(days=start_off) if start_off <= 0 else now + timedelta(days=start_off),
            completion_date=(now + timedelta(days=comp_off)) if comp_off is not None else None,
            notes=notes,
            created_at=now - timedelta(days=max(1, abs(start_off) + 2)),
        )
        db.add(action)
        db.flush()
        actions.append(action)

    # ------------------------------------------------------------------
    # 8. Intervention Metrics (12 before/after measurements showing clear improvement)
    # ------------------------------------------------------------------
    metrics_specs = [
        (actions[0].id, "monthly_water_complaints", 18.0, 3.0, -5, "83% drop in monthly water outage complaints across Gomti Nagar post HDPE upgrade."),
        (actions[0].id, "avg_resolution_hours", 68.0, 14.5, -4, "Fault isolation and repair time reduced dramatically."),
        (actions[2].id, "weekly_outage_hours", 22.5, 2.8, -6, "Transformer tripping and blackout hours reduced by 87.6% in Sector 62."),
        (actions[2].id, "monthly_electricity_complaints", 14.0, 2.0, -5, "Peak-load voltage complaints dropped sharply after 400 kVA commissioning."),
        (actions[4].id, "monthly_road_accident_complaints", 12.0, 1.0, -3, "Rapid pothole sealing cut road hazard reports in Alambagh by 91.7%."),
        (actions[4].id, "pothole_repair_sla_hours", 144.0, 32.0, -3, "Average response turnaround improved under mobile patching unit."),
        (actions[6].id, "route_compliance_rate_pct", 64.0, 96.5, -2, "GPS geofencing raised daily door-to-door garbage pickup compliance."),
        (actions[6].id, "monthly_garbage_complaints", 15.0, 4.0, -2, "Missed collection complaints fell 73% in Sigra & Lanka."),
        (actions[7].id, "waterlogging_incidents_per_month", 11.0, 1.0, -7, "Super-sucker desilting eliminated sewage backflow in Godowlia & Naini."),
        (actions[7].id, "reopen_rate_pct", 34.0, 6.0, -6, "Preventive trunk desilting stopped repeated complaint reopenings."),
        (actions[9].id, "streetlight_uptime_pct", 58.0, 99.2, -4, "Smart LED retrofit & timer panels restored near-total night lighting uptime."),
        (actions[9].id, "citizen_satisfaction_score", 2.4, 4.5, -3, "Post-intervention citizen feedback rating (out of 5.0) in Sector 62 & 15."),
    ]

    for act_id, m_type, before_v, after_v, day_off, notes in metrics_specs:
        db.add(
            InterventionMetric(
                action_id=act_id,
                metric_type=m_type,
                before_value=before_v,
                after_value=after_v,
                measurement_date=now + timedelta(days=day_off),
                notes=notes,
            )
        )

    db.commit()
