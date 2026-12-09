"""Lab Report Biomarker Parser & Plain-Language Explainer."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Dict, List, Tuple


@dataclass
class LabBiomarker:
    test_name: str
    value: float
    unit: str
    reference_range: str
    status: str  # low | normal | high
    explanation: str


@dataclass
class LabReportResult:
    raw_text: str
    biomarkers: List[LabBiomarker] = field(default_factory=list)
    summary: str = ""


# Standard adult reference ranges: (aliases, canonical_name, low, high, unit, en_high, en_low, ur_high, ur_low, sd_high, sd_low)
_LAB_TESTS: List[Tuple] = [
    (
        ("hemoglobin", "haemoglobin", "hb"),
        "Hemoglobin (Hb)",
        12.0,
        16.5,
        "g/dL",
        "Slightly above normal; stay hydrated and let your doctor review.",
        "Low hemoglobin (anemia) means your blood carries less oxygen, which can cause tiredness or weakness.",
        "ہیموگلوبن نارمل سے تھوڑا زیادہ ہے؛ پانی زیادہ پئیں اور ڈاکٹر کو دکھائیں۔",
        "ہیموگلوبن کم ہے (خون کی کمی)، جس سے تھکاوٹ، کمزوری یا چکر آ سکتے ہیں۔",
        "هيموگلوبن معمول کان ٿورو وڌيڪ آهي؛ پاڻي وڌيڪ پيئو ۽ ڊاڪٽر کي ڏيکاريو.",
        "هيموگلوبن گهٽ آهي (رت جي کوٽ)، جنهن سبب ٿڪاوٽ يا ڪمزوري ٿي سگهي ٿي.",
    ),
    (
        ("wbc", "wbc count", "white blood cell", "tlc"),
        "White Blood Cells (WBC)",
        4000.0,
        11000.0,
        "/uL",
        "High WBC count often means your body is fighting an infection or inflammation.",
        "Low WBC count can lower your ability to fight infections; show this result to your doctor.",
        "سفید خلیات (WBC) زیادہ ہیں، جو عام طور پر جسم میں انفیکشن یا سوجن کی علامت ہے۔",
        "سفید خلیات (WBC) کم ہیں؛ ڈاکٹر سے مشورہ کریں۔",
        "اڇا جزا (WBC) وڌيڪ آهن، جيڪو عام طور انفيڪشن يا سوڄ جي نشاني آهي.",
        "اڇا جزا (WBC) گهٽ آهن؛ ڊاڪٽر سان صلاح ڪريو.",
    ),
    (
        ("platelet", "platelets", "plt"),
        "Platelets",
        150000.0,
        450000.0,
        "/uL",
        "High platelet count—ask your doctor to review the full blood count.",
        "Low platelets increase bruising or bleeding risk (seen in dengue or viral fevers). See a doctor promptly.",
        "پلیٹلیٹس زیادہ ہیں؛ ڈاکٹر کو مکمل رپورٹ دکھائیں۔",
        "پلیٹلیٹس کم ہیں (جو ڈینگی یا وائرل بخار میں ہو سکتا ہے)۔ فوراً ڈاکٹر کو دکھائیں۔",
        "پليٽليٽس وڌيڪ آهن؛ ڊاڪٽر کي رپورٽ ڏيکاريو.",
        "پليٽليٽس گهٽ آهن (جيڪو ڊينگي يا وائرل بخار ۾ ٿي سگهي ٿو). فورن ڊاڪٽر کي ڏيکاريو.",
    ),
    (
        ("fasting blood glucose", "fasting glucose", "fbs", "blood sugar fasting", "glucose fasting"),
        "Fasting Blood Sugar",
        70.0,
        99.0,
        "mg/dL",
        "Fasting blood sugar is higher than normal (prediabetes or diabetes range). Limit sweets and consult your doctor.",
        "Low blood sugar (hypoglycemia) can cause shakiness or sweating; take quick sugar if symptomatic and consult a doctor.",
        "خالی پیٹ شوگر نارمل سے زیادہ ہے۔ میٹھی چیزوں سے پرہیز کریں اور ڈاکٹر کو دکھائیں۔",
        "خون کی شوگر کم ہے، جس سے کمزوری یا پسینہ آ سکتا ہے۔",
        "خالي پيٽ شگر معمول کان وڌيڪ آهي. مٺين شين کان پرهيز ڪريو ۽ ڊاڪٽر کي ڏيکاريو.",
        "رت جي کنڊ گهٽ آهي، جنهن سان ڪمزوري يا پگهر اچي سگهي ٿو.",
    ),
    (
        ("hba1c", "a1c", "glycated hemoglobin"),
        "HbA1c (3-Month Sugar Average)",
        4.0,
        5.6,
        "%",
        "Your 3-month average blood sugar is high, showing prediabetes or diabetes.",
        "Below typical reference range; review with your physician.",
        "گزشتہ 3 ماہ کی اوسط شوگر زیادہ ہے، جو شوگر کی علامت ہے۔",
        "اوسط شوگر کم ہے؛ ڈاکٹر سے پوچھیں۔",
        "گذريل 3 مهينن جي سراسري شگر وڌيڪ آهي.",
        "سراسري شگر گهٽ آهي؛ ڊاڪٽر کان پڇو.",
    ),
    (
        ("creatinine", "serum creatinine"),
        "Serum Creatinine",
        0.6,
        1.3,
        "mg/dL",
        "High creatinine can mean your kidneys are under extra strain. Drink water and consult your doctor.",
        "Slightly low creatinine is usually harmless (often low muscle mass).",
        "کریٹینائن زیادہ ہے، جو گردوں پر دباؤ کی نشاندہی کر سکتا ہے۔ ڈاکٹر کو دکھائیں۔",
        "کریٹینائن تھوڑا کم ہے جو عموماً تشویش ناک نہیں ہوتا۔",
        "ڪريٽينائن وڌيڪ آهي، جيڪو گڙدن تي دٻاءُ ظاهر ڪري سگهي ٿو. ڊاڪٽر کي ڏيکاريو.",
        "ڪريٽينائن ٿورو گهٽ آهي جيڪو عام طور خطري جو سبب ناهي.",
    ),
    (
        ("alt", "sgpt", "alt (sgpt)"),
        "ALT / SGPT (Liver Enzyme)",
        7.0,
        45.0,
        "U/L",
        "Elevated ALT/SGPT indicates liver stress or inflammation. Avoid unnecessary painkillers and see your doctor.",
        "Normal to low ALT is typically healthy.",
        "جگر کا انزائم (ALT/SGPT) زیادہ ہے، جو جگر کی سوزش یا دباؤ کی علامت ہو سکتا ہے۔ ڈاکٹر کو دکھائیں۔",
        "ALT کی سطح کم ہے جو عموماً نارمل ہے۔",
        "جگر جو انزائم (ALT/SGPT) وڌيڪ آهي. غير ضروري دوائون نه کائو ۽ ڊاڪٽر کي ڏيکاريو.",
        "ALT گهٽ آهي جيڪو عام طور نارمل آهي.",
    ),
    (
        ("cholesterol", "total cholesterol"),
        "Total Cholesterol",
        100.0,
        200.0,
        "mg/dL",
        "High cholesterol increases heart risk over time. Reduce fried foods and ask your doctor.",
        "Low cholesterol is usually fine unless very low.",
        "کولیسٹرول زیادہ ہے؛ تلی ہوئی غذا کم کریں اور ڈاکٹر سے مشورہ کریں۔",
        "کولیسٹرول کم ہے۔",
        "ڪوليسٽرول وڌيڪ آهي؛ تريل کاڌو گهٽايو ۽ ڊاڪٽر سان صلاح ڪريو.",
        "ڪوليسٽرول گهٽ آهي.",
    ),
    (
        ("tsh", "thyroid stimulating hormone"),
        "TSH (Thyroid)",
        0.4,
        4.5,
        "mIU/L",
        "High TSH often points to an underactive thyroid (hypothyroidism), which can cause tiredness or weight gain.",
        "Low TSH can mean an overactive thyroid (hyperthyroidism), causing fast heartbeat or weight loss.",
        "ٹی ایس ایچ (TSH) زیادہ ہے، جو تھائرائیڈ کی سستی کی علامت ہو سکتا ہے۔",
        "ٹی ایس ایچ (TSH) کم ہے، جو تھائرائیڈ کی تیزی کی علامت ہو سکتا ہے۔",
        "ٽي ايس ايڇ (TSH) وڌيڪ آهي، جيڪو ٿائرائيڊ جي سستي ظاهر ڪري سگهي ٿو.",
        "ٽي ايس ايڇ (TSH) گهٽ آهي، جيڪو ٿائرائيڊ جي تيزي ظاهر ڪري سگهي ٿو.",
    ),
]

_NORMAL_TEXT: Dict[str, str] = {
    "en": "Within normal healthy range.",
    "ur": "نارمل اور صحت مند حد کے اندر ہے۔",
    "sd": "نارمل ۽ صحتمند حد اندر آهي.",
}


def parse_lab_report(raw_text: str, language: str = "en") -> LabReportResult:
    """Extract known biomarkers from lab report text and explain high/low flags simply."""
    biomarkers: List[LabBiomarker] = []
    lines = [ln.strip() for ln in (raw_text or "").splitlines() if ln.strip()]

    for line in lines:
        lower = line.lower()
        # Pick the test whose alias match is the most specific (longest), so
        # "Glycated Hemoglobin (HbA1c)" is read as HbA1c, not Hemoglobin.
        best_entry = None
        best_alias_match = None
        for entry in _LAB_TESTS:
            for alias in entry[0]:
                m = re.search(rf"\b{re.escape(alias)}\b", lower)
                if m and (best_alias_match is None or len(alias) > len(best_alias_match.group(0))):
                    best_entry, best_alias_match = entry, m
        if best_entry is None:
            continue

        for entry in (best_entry,):
            aliases, canonical, low, high, unit, en_h, en_l, ur_h, ur_l, sd_h, sd_l = entry

            # First standalone number after the test name. Digits glued to letters
            # (the "1" in "HbA1c") are not measurements; ref-range numbers come later.
            val_match = re.search(
                r"(?<![a-z0-9.])(\d+(?:,\d{3})*(?:\.\d+)?)",
                lower[best_alias_match.start():],
            )
            if not val_match:
                continue

            val = float(val_match.group(1).replace(",", ""))
            if val < low:
                status = "low"
                explanation = {"ur": ur_l, "sd": sd_l}.get(language, en_l)
            elif val > high:
                status = "high"
                explanation = {"ur": ur_h, "sd": sd_h}.get(language, en_h)
            else:
                status = "normal"
                explanation = _NORMAL_TEXT.get(language, _NORMAL_TEXT["en"])

            biomarkers.append(
                LabBiomarker(
                    test_name=canonical,
                    value=val,
                    unit=unit,
                    reference_range=f"{low:g} - {high:g} {unit}",
                    status=status,
                    explanation=explanation,
                )
            )
            break

    abnormal_count = sum(1 for b in biomarkers if b.status != "normal")
    if not biomarkers:
        summary = {
            "en": "No standard lab values were detected automatically. Try capturing a clearer photo or typing the test lines.",
            "ur": "رپورٹ سے کوئی ٹیسٹ خودکار طور پر نہیں پڑھا جا سکا۔ براہ کرم صاف تصویر اپ لوڈ کریں۔",
            "sd": "رپورٽ مان ڪو به ٽيسٽ پاڻمرادو پڙهي نه سگهيو. مهرباني ڪري صاف تصوير اپلوڊ ڪريو.",
        }.get(language, "No standard lab values were detected.")
    elif abnormal_count == 0:
        summary = {
            "en": f"All {len(biomarkers)} checked tests are within the normal range.",
            "ur": f"چیک کیے گئے تمام {len(biomarkers)} ٹیسٹ نارمل حد میں ہیں۔",
            "sd": f"چيڪ ڪيل سڀ {len(biomarkers)} ٽيسٽ نارمل حد ۾ آهن.",
        }.get(language, "")
    else:
        summary = {
            "en": f"Found {len(biomarkers)} tests: {abnormal_count} outside normal range. Review highlighted items with your doctor.",
            "ur": f"کل {len(biomarkers)} ٹیسٹ ملے جن میں سے {abnormal_count} نارمل حد سے باہر ہیں۔ ڈاکٹر سے مشورہ کریں۔",
            "sd": f"ڪل {len(biomarkers)} ٽيسٽ مليا جن مان {abnormal_count} نارمل حد کان ٻاهر آهن. ڊاڪٽر سان صلاح ڪريو.",
        }.get(language, "")

    return LabReportResult(raw_text=raw_text, biomarkers=biomarkers, summary=summary)
