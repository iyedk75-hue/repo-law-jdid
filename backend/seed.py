"""Seed the database with sample data."""

import asyncio
from datetime import datetime, timedelta, timezone

from app.database import init_db
from app.deps import hash_password
from app.models.models import (
    AutoSchool,
    Course,
    CourseResource,
    ExamSchedule,
    Notification,
    Question,
    QuestionOption,
    QuizAnswer,
    QuizSession,
    User,
)


async def seed():
    await init_db()

    # ── Clean previous data ───────────────────
    for model in (User, AutoSchool, ExamSchedule, Question, QuestionOption, QuizSession, QuizAnswer, Course, CourseResource, Notification):
        await model.find().delete()

    # ── Auto-schools ──────────────────────────
    school1 = await AutoSchool(
        name="Auto-école Massar Tunis", city="Tunis",
        address="12 Rue de la Liberté", whatsapp_phone="+21612345678",
    ).insert()
    school2 = await AutoSchool(
        name="Auto-école Massar Sfax", city="Sfax",
        address="45 Avenue Bourguiba", whatsapp_phone="+21698765432",
    ).insert()

    # ── Users ─────────────────────────────────
    super_admin = await User(
        name="Super Admin", email="super@massar.tn", phone="+21600000000",
        password_hash=hash_password("password"), role="super_admin", status="active",
    ).insert()
    # Each school has exactly one admin (1:1)
    admin1 = await User(
        name="Admin Tunis", email="admin@massar.tn", phone="+21611111111",
        password_hash=hash_password("password"), role="admin", status="active",
        auto_school_id=school1.id,
    ).insert()
    admin2 = await User(
        name="Admin Sfax", email="admin.sfax@massar.tn", phone="+21622222222",
        password_hash=hash_password("password"), role="admin", status="active",
        auto_school_id=school2.id,
    ).insert()
    candidate1 = await User(
        name="أحمد بن علي", email="ahmed@test.tn", phone="+21633333333",
        password_hash=hash_password("password"), role="candidate", status="active",
        gender="male", auto_school_id=school1.id,
    ).insert()
    candidate2 = await User(
        name="فاطمة الزهراء", email="fatma@test.tn", phone="+21644444444",
        password_hash=hash_password("password"), role="candidate", status="active",
        gender="female", auto_school_id=school1.id,
    ).insert()
    candidate3 = await User(
        name="محمد التونسي", email="mohamed@test.tn", phone="+21655555555",
        password_hash=hash_password("password"), role="candidate", status="active",
        gender="male", auto_school_id=school2.id,
    ).insert()

    tunis_candidate_names = [
        "سليم التونسي", "مريم بن عمر", "يوسف القاسمي", "آمنة الزواري", "خليل بن صالح",
        "رحمة السالمي", "هيثم العيادي", "إيمان المحمدي", "ريان الحداد", "سارة الجلاصي",
    ]
    tunis_candidate_count = 100
    existing_tunis_candidates = 2

    for idx in range(existing_tunis_candidates + 1, tunis_candidate_count + 1):
        base_name = tunis_candidate_names[(idx - existing_tunis_candidates - 1) % len(tunis_candidate_names)]
        gender = "male" if idx % 2 else "female"
        await User(
            name=f"{base_name} {idx}",
            email=f"tunis.candidate{idx:03d}@massar.tn",
            phone=f"+21670{idx:06d}",
            password_hash=hash_password("password"),
            role="candidate",
            status="active",
            gender=gender,
            auto_school_id=school1.id,
        ).insert()

    # ── Exams ─────────────────────────────────
    now = datetime.now(timezone.utc)
    for e in [
        ExamSchedule(user_id=candidate1.id, auto_school_id=school1.id,
                     exam_date=(now + timedelta(days=14)).isoformat(), status="scheduled",
                     note="Code exam"),
        ExamSchedule(user_id=candidate2.id, auto_school_id=school1.id,
                     exam_date=(now + timedelta(days=21)).isoformat(), status="scheduled"),
        ExamSchedule(user_id=candidate1.id, auto_school_id=school1.id,
                     exam_date=(now - timedelta(days=30)).isoformat(), status="passed",
                     note="Theory exam passed"),
    ]:
        await e.insert()

    # ── Questions ────────────────────────────
    questions_data = [
        # ch1_signalisation
        ("ما هي السرعة القصوى في المناطق السكنية؟", "ch1_signalisation", "A", "easy",
         [("A", "50 كم/س"), ("B", "70 كم/س"), ("C", "90 كم/س"), ("D", "30 كم/س")]),
        ("ماذا يعني الضوء الأصفر الثابت؟", "ch1_signalisation", "B", "easy",
         [("A", "تسارع"), ("B", "استعد للتوقف"), ("C", "توقف فوري"), ("D", "مر بحذر")]),
        ("ماذا تعني العلامة المثلثة ذات الإطار الأحمر؟", "ch1_signalisation", "A", "easy",
         [("A", "تحذير من خطر"), ("B", "منع المرور"), ("C", "إجبار"), ("D", "إرشاد")]),
        ("ما لون علامات المنع؟", "ch1_signalisation", "C", "easy",
         [("A", "أزرق"), ("B", "أخضر"), ("C", "أحمر وأبيض"), ("D", "أصفر")]),
        ("ماذا تعني العلامة الدائرية الزرقاء؟", "ch1_signalisation", "B", "medium",
         [("A", "منع"), ("B", "إجبار"), ("C", "تحذير"), ("D", "إرشاد")]),

        # ch2_arret_stationnement
        ("ما هو الفرق بين التوقف والوقوف؟", "ch2_arret_stationnement", "A", "easy",
         [("A", "التوقف مؤقت والوقوف طويل الأمد"), ("B", "لا فرق"), ("C", "التوقف فقط في الليل"), ("D", "الوقوف فقط في النهار")]),
        ("هل يجوز الوقوف على الرصيف؟", "ch2_arret_stationnement", "B", "easy",
         [("A", "نعم دائماً"), ("B", "لا يجوز"), ("C", "فقط ليلاً"), ("D", "فقط أيام العطل")]),
        ("ما هي المسافة الدنيا للوقوف قبل تقاطع؟", "ch2_arret_stationnement", "C", "medium",
         [("A", "3 أمتار"), ("B", "10 أمتار"), ("C", "5 أمتار"), ("D", "15 متر")]),
        ("متى يجوز التوقف على الطريق السريع؟", "ch2_arret_stationnement", "D", "medium",
         [("A", "عند التعب"), ("B", "للاتصال بالهاتف"), ("C", "لتناول الطعام"), ("D", "في حالة عطب أو طوارئ فقط")]),
        ("أين يُمنع الوقوف؟", "ch2_arret_stationnement", "B", "easy",
         [("A", "أمام المنازل"), ("B", "أمام مداخل المرآب والمستشفيات"), ("C", "في المواقف العمومية"), ("D", "في الشوارع الفرعية")]),

        # ch3_croisement_depassement
        ("متى يُمنع التجاوز؟", "ch3_croisement_depassement", "A", "medium",
         [("A", "عند الخط المتصل"), ("B", "عند الخط المتقطع"), ("C", "في الطريق السريع"), ("D", "عند الضوء الأخضر")]),
        ("من أي جهة يتم التجاوز؟", "ch3_croisement_depassement", "A", "easy",
         [("A", "من اليسار"), ("B", "من اليمين"), ("C", "من أي جهة"), ("D", "حسب الطريق")]),
        ("ما هو واجبك عند المقاطعة في طريق ضيق؟", "ch3_croisement_depassement", "B", "medium",
         [("A", "التقدم دائماً"), ("B", "إعطاء الأولوية للعربة الصاعدة"), ("C", "التوقف في المكان"), ("D", "التراجع")]),
        ("هل يمكن التجاوز قبل منعرج؟", "ch3_croisement_depassement", "B", "easy",
         [("A", "نعم"), ("B", "لا"), ("C", "فقط نهاراً"), ("D", "فقط إذا كانت الرؤية واضحة")]),
        ("ماذا تفعل إذا أراد سائق خلفك التجاوز؟", "ch3_croisement_depassement", "C", "medium",
         [("A", "تسرع"), ("B", "تتجاوز أنت أيضاً"), ("C", "تبقى في مسارك ولا تتسارع"), ("D", "تتوقف")]),

        # ch4_eclairage
        ("متى يجب استعمال أضواء الضباب الأمامية؟", "ch4_eclairage", "A", "medium",
         [("A", "عند انخفاض الرؤية لأقل من 50 متر"), ("B", "في الليل دائماً"), ("C", "عند المطر الخفيف"), ("D", "على الطريق السريع")]),
        ("ما هي الأضواء المستعملة داخل المدينة ليلاً؟", "ch4_eclairage", "B", "easy",
         [("A", "الأضواء العالية"), ("B", "الأضواء القصيرة (القريبة)"), ("C", "أضواء الضباب"), ("D", "أضواء الوقوف فقط")]),
        ("متى تستعمل الأضواء العالية؟", "ch4_eclairage", "C", "easy",
         [("A", "في المدينة"), ("B", "عند المقاطعة"), ("C", "خارج المدينة في غياب عربات مقابلة"), ("D", "دائماً")]),
        ("ما واجبك عند مقاطعة عربة ليلاً؟", "ch4_eclairage", "A", "medium",
         [("A", "التحويل من الأضواء العالية إلى القصيرة"), ("B", "إطفاء الأضواء"), ("C", "استعمال الكلاكسون"), ("D", "التوقف")]),
        ("هل يجب إضاءة العربة نهاراً أثناء المطر الغزير؟", "ch4_eclairage", "A", "easy",
         [("A", "نعم"), ("B", "لا"), ("C", "فقط على الطريق السريع"), ("D", "فقط خارج المدينة")]),

        # ch5_regles_circulation
        ("ما هي السرعة القصوى على الطريق السريع في تونس؟", "ch5_regles_circulation", "C", "easy",
         [("A", "100 كم/س"), ("B", "90 كم/س"), ("C", "110 كم/س"), ("D", "130 كم/س")]),
        ("ما هي مسافة الأمان على الطريق السريع؟", "ch5_regles_circulation", "B", "medium",
         [("A", "مسافة ثانية واحدة"), ("B", "مسافة ثانيتين على الأقل"), ("C", "50 متر"), ("D", "10 أمتار")]),
        ("هل يجوز استعمال الهاتف أثناء السياقة؟", "ch5_regles_circulation", "B", "easy",
         [("A", "نعم بيد واحدة"), ("B", "لا يجوز"), ("C", "فقط رسائل قصيرة"), ("D", "فقط عبر مكبر الصوت")]),
        ("ما هي نسبة الكحول المسموح بها للسائق في تونس؟", "ch5_regles_circulation", "A", "medium",
         [("A", "0 غ/ل (صفر)"), ("B", "0.5 غ/ل"), ("C", "0.8 غ/ل"), ("D", "0.2 غ/ل")]),
        ("ما هي السرعة القصوى في المنطقة السكنية؟", "ch5_regles_circulation", "B", "easy",
         [("A", "60 كم/س"), ("B", "50 كم/س"), ("C", "40 كم/س"), ("D", "70 كم/س")]),

        # ch6_premiers_secours
        ("ما هو أول شيء تفعله عند حادث مرور؟", "ch6_premiers_secours", "A", "easy",
         [("A", "حماية المكان ثم إنذار المصالح المختصة"), ("B", "نقل الجرحى فوراً"), ("C", "الاتصال بالتأمين"), ("D", "مغادرة المكان")]),
        ("ما هو رقم الطوارئ في تونس؟", "ch6_premiers_secours", "C", "easy",
         [("A", "15"), ("B", "112"), ("C", "190"), ("D", "17")]),
        ("هل يجوز تحريك جريح من مكان الحادث؟", "ch6_premiers_secours", "B", "medium",
         [("A", "نعم دائماً"), ("B", "لا إلا في حالة خطر حريق أو انفجار"), ("C", "نعم لتسهيل المرور"), ("D", "فقط إذا كان واعياً")]),
        ("ماذا تفعل إذا كان الجريح ينزف بشدة؟", "ch6_premiers_secours", "A", "medium",
         [("A", "الضغط على الجرح بقماش نظيف"), ("B", "وضع ماء بارد"), ("C", "ترك الجرح مكشوفاً"), ("D", "إعطاء دواء")]),
        ("ما هي وضعية الأمان الجانبية؟", "ch6_premiers_secours", "C", "hard",
         [("A", "إيقاف الجريح واقفاً"), ("B", "وضعه على ظهره"), ("C", "وضعه على جانبه لمنع الاختناق"), ("D", "رفع رأسه عالياً")]),

        # ch6_priorite
        ("ما هي الأولوية عند دوار؟", "ch6_priorite", "B", "medium",
         [("A", "من اليمين دائماً"), ("B", "للعربات داخل الدوار"), ("C", "من اليسار"), ("D", "للأسرع")]),
        ("من له الأولوية عند تقاطع بدون علامات؟", "ch6_priorite", "A", "medium",
         [("A", "القادم من اليمين"), ("B", "القادم من اليسار"), ("C", "الأسرع"), ("D", "الأكبر حجماً")]),
        ("ماذا تعني علامة المثلث المقلوب؟", "ch6_priorite", "B", "easy",
         [("A", "قف"), ("B", "أعط الأولوية"), ("C", "طريق ذو أولوية"), ("D", "تقاطع خطير")]),
        ("ماذا يعني الضوء الأحمر الوامض؟", "ch6_priorite", "A", "medium",
         [("A", "توقف إجباري ثم مر بحذر"), ("B", "مر دون توقف"), ("C", "تقاطع معطل"), ("D", "مر بسرعة")]),
        ("هل لسيارة الإسعاف أولوية المرور؟", "ch6_priorite", "A", "easy",
         [("A", "نعم عند تشغيل صفارات الإنذار"), ("B", "لا"), ("C", "فقط في المدينة"), ("D", "فقط على الطريق السريع")]),

        # ch7_infractions_sanctions
        ("ما عقوبة السياقة بدون رخصة في تونس؟", "ch7_infractions_sanctions", "C", "hard",
         [("A", "تحذير شفهي"), ("B", "خطية 50 دينار"), ("C", "خطية وسجن وحجز العربة"), ("D", "سحب نقاط فقط")]),
        ("كم نقطة في رخصة السياقة بنظام النقاط؟", "ch7_infractions_sanctions", "B", "medium",
         [("A", "10 نقاط"), ("B", "20 نقطة"), ("C", "30 نقطة"), ("D", "12 نقطة")]),
        ("ما عقوبة تجاوز السرعة بأكثر من 30 كم/س؟", "ch7_infractions_sanctions", "A", "medium",
         [("A", "خطية وسحب نقاط"), ("B", "تحذير فقط"), ("C", "لا عقوبة"), ("D", "سحب الرخصة مباشرة")]),
        ("ما عقوبة السياقة تحت تأثير الكحول؟", "ch7_infractions_sanctions", "D", "hard",
         [("A", "تحذير فقط"), ("B", "خطية بسيطة"), ("C", "سحب نقاط فقط"), ("D", "خطية وسحب رخصة وإمكانية سجن")]),
        ("ماذا يحدث عند خسارة جميع النقاط من الرخصة؟", "ch7_infractions_sanctions", "A", "hard",
         [("A", "إلغاء الرخصة وإعادة الامتحان"), ("B", "تحذير أخير"), ("C", "خطية مالية فقط"), ("D", "لا شيء")]),
    ]
    questions_data.extend([
        ("Question supplÃ©mentaire premiers secours 1", "ch6_premiers_secours", "D", "medium",
         [("A", "Donner de l'eau"), ("B", "Retirer le casque"), ("C", "DÃ©placer la voiture"), ("D", "SÃ©curiser les lieux avant d'aider")]),
        ("Question supplÃ©mentaire premiers secours 2", "ch6_premiers_secours", "A", "easy",
         [("A", "Oui pour alerter les autres usagers"), ("B", "Non"), ("C", "Seulement la nuit"), ("D", "Seulement sur autoroute")]),
        ("Question supplÃ©mentaire infractions 1", "ch7_infractions_sanctions", "A", "easy",
         [("A", "Amende financiÃ¨re"), ("B", "Aucune sanction"), ("C", "Prison immÃ©diate"), ("D", "Confiscation du vÃ©hicule")]),
        ("Question supplÃ©mentaire infractions 2", "ch7_infractions_sanctions", "B", "medium",
         [("A", "Simple avertissement"), ("B", "Amende et possible retrait de points"), ("C", "Aucune consÃ©quence"), ("D", "Renouvellement du permis")]),
        ("Question supplÃ©mentaire stationnement", "ch2_arret_stationnement", "B", "easy",
         [("A", "Pendant les vacances seulement"), ("B", "Quand cela gÃªne la visibilitÃ© ou met en danger"), ("C", "Jamais interdit"), ("D", "Seulement le jour")]),
        ("Question supplÃ©mentaire eclairage", "ch4_eclairage", "A", "medium",
         [("A", "Quand la visibilitÃ© baisse ou que le temps se dÃ©grade"), ("B", "Uniquement Ã  l'arrÃªt"), ("C", "Seulement en tunnel"), ("D", "Jamais")]),
        ("Question supplÃ©mentaire signalisation 1", "ch1_signalisation", "A", "easy",
         [("A", "Un danger proche"), ("B", "Une obligation"), ("C", "Une interdiction temporaire"), ("D", "Une direction")]),
        ("Question supplÃ©mentaire signalisation 2", "ch1_signalisation", "C", "medium",
         [("A", "Vert et blanc"), ("B", "Bleu et rouge"), ("C", "Rouge et blanc"), ("D", "Jaune et noir")]),
        ("Question supplÃ©mentaire croisement 1", "ch3_croisement_depassement", "B", "medium",
         [("A", "Accelerer"), ("B", "Garder sa trajectoire sans accelerer"), ("C", "Klaxonner longtemps"), ("D", "Freiner brusquement")]),
        ("Question supplÃ©mentaire croisement 2", "ch3_croisement_depassement", "A", "easy",
         [("A", "Par la gauche"), ("B", "Par la droite"), ("C", "Par le bas-cote"), ("D", "Selon la largeur")]),
        ("Question supplÃ©mentaire circulation 1", "ch5_regles_circulation", "B", "medium",
         [("A", "Une seconde"), ("B", "Deux secondes minimum"), ("C", "Cinq metres"), ("D", "Dix metres")]),
        ("Question supplÃ©mentaire circulation 2", "ch5_regles_circulation", "D", "easy",
         [("A", "Oui toujours"), ("B", "Oui en ville seulement"), ("C", "Oui si l'appel est court"), ("D", "Non sans dispositif autorise")]),
        ("Question supplÃ©mentaire priorite 1", "ch6_priorite", "A", "medium",
         [("A", "Le vehicule deja engage"), ("B", "Le plus rapide"), ("C", "Le plus grand"), ("D", "Celui qui vient de gauche")]),
        ("Question supplÃ©mentaire priorite 2", "ch6_priorite", "C", "easy",
         [("A", "Arret interdit"), ("B", "Passage libre"), ("C", "Ceder le passage"), ("D", "Stationnement autorise")]),
        ("Question supplÃ©mentaire sanctions 3", "ch7_infractions_sanctions", "B", "medium",
         [("A", "Aucune mesure"), ("B", "Amende et retrait possible de points"), ("C", "Simple rappel"), ("D", "Renouvellement automatique du permis")]),
        ("Question supplÃ©mentaire sanctions 4", "ch7_infractions_sanctions", "A", "easy",
         [("A", "Le non-port de la ceinture"), ("B", "Le nettoyage du vehicule"), ("C", "Le controle technique valide"), ("D", "Le stationnement autorise")]),
        ("Eco conduite 1", "ch8_eco_conduite", "A", "easy",
         [("A", "Reduire la consommation et conduire souplement"), ("B", "Rouler toujours vite"), ("C", "Freiner tard"), ("D", "Garder le moteur haut dans les tours")]),
        ("Eco conduite 2", "ch8_eco_conduite", "B", "medium",
         [("A", "Accelerer brusquement"), ("B", "Anticiper le trafic et garder une allure stable"), ("C", "Laisser tourner le moteur a l'arret longtemps"), ("D", "Transporter une charge inutile")]),
        ("Entretien vehicule 1", "ch9_entretien_vehicule", "C", "easy",
         [("A", "Le klaxon"), ("B", "Le siege"), ("C", "La pression des pneus"), ("D", "L'autoradio")]),
        ("Entretien vehicule 2", "ch9_entretien_vehicule", "A", "medium",
         [("A", "Verifier les niveaux d'huile et de liquide de refroidissement"), ("B", "Nettoyer le pare-brise seulement"), ("C", "Changer le volant"), ("D", "Desactiver les feux")]),
        ("Conditions climatiques 1", "ch10_conditions_climatiques", "D", "easy",
         [("A", "Accelerer en cas de pluie"), ("B", "Suivre de tres pres"), ("C", "Freiner brusquement"), ("D", "Augmenter la distance de securite")]),
        ("Conditions climatiques 2", "ch10_conditions_climatiques", "B", "medium",
         [("A", "Utiliser les feux de route dans le brouillard"), ("B", "Utiliser les feux adaptes et reduire la vitesse"), ("C", "Eteindre les feux"), ("D", "Depasser plus vite")]),
    ])
    for text, cat, correct, diff, opts in questions_data:
        q = await Question(
            question_text=text, category=cat, correct_answer=correct,
            difficulty=diff, is_active=True,
        ).insert()
        for oid, otext in opts:
            await QuestionOption(question_id=q.id, option_id=oid, text=otext).insert()

    # ── Courses ──────────────────────────────
    # All seeded courses are global for every candidate, regardless of auto-school.
    c1 = await Course(
        auto_school_id=None, category="ch1_signalisation",
        title="إشارات المرور", title_ar="إشارات المرور", title_fr="La signalisation routière",
        description="درس شامل حول إشارات المرور",
        description_ar="درس شامل حول إشارات المرور",
        description_fr="Cours complet sur la signalisation routière",
        duration_minutes=45, is_active=True,
    ).insert()
    c2 = await Course(
        auto_school_id=None, category="ch5_regles_circulation",
        title="قواعد الجولان", title_ar="قواعد الجولان", title_fr="Règles de circulation",
        description="أساسيات قواعد الجولان والسلامة المرورية",
        description_ar="أساسيات قواعد الجولان والسلامة المرورية",
        description_fr="Les bases des règles de circulation et la sécurité routière",
        duration_minutes=60, is_active=True,
    ).insert()

    await CourseResource(
        course_id=c1.id, resource_type="pdf", title="ملخص الإشارات",
        file_path="/uploads/courses/signalisation.pdf",
        file_mime="application/pdf", is_active=True,
    ).insert()
    await CourseResource(
        course_id=c2.id, resource_type="video", title="فيديو تعليمي",
        file_path="/uploads/courses/conduite.mp4",
        file_mime="video/mp4", is_active=True,
    ).insert()

    print("✅ Database seeded successfully!")
    print("   Accounts:")
    print("   - super@massar.tn / password  (super_admin)")
    print("   - admin@massar.tn / password  (admin – Tunis)")
    print("   - admin.sfax@massar.tn / password  (admin – Sfax)")
    print("   - ahmed@test.tn / password  (candidate)")
    print("   - fatma@test.tn / password  (candidate)")
    print("   - mohamed@test.tn / password  (candidate)")
    print("   - tunis.candidate003@massar.tn ... tunis.candidate100@massar.tn / password  (98 generated Tunis candidates)")
    print("   Tunis auto-school total candidates: 100")
    c3 = await Course(
        auto_school_id=None, category="ch2_arret_stationnement",
        title="Arret et stationnement", title_ar="Arret et stationnement", title_fr="Arret et stationnement",
        description="Comprendre les zones autorisees et interdites pour s'arreter ou stationner",
        description_ar="Comprendre les zones autorisees et interdites pour s'arreter ou stationner",
        description_fr="Comprendre les zones autorisees et interdites pour s'arreter ou stationner",
        duration_minutes=40, is_active=True,
    ).insert()
    c4 = await Course(
        auto_school_id=None, category="ch4_eclairage",
        title="Eclairage et visibilite", title_ar="Eclairage et visibilite", title_fr="Eclairage et visibilite",
        description="Bien utiliser les feux du vehicule de jour, de nuit et par mauvais temps",
        description_ar="Bien utiliser les feux du vehicule de jour, de nuit et par mauvais temps",
        description_fr="Bien utiliser les feux du vehicule de jour, de nuit et par mauvais temps",
        duration_minutes=35, is_active=True,
    ).insert()
    c5 = await Course(
        auto_school_id=None, category="ch6_premiers_secours",
        title="Premiers secours routiers", title_ar="Premiers secours routiers", title_fr="Premiers secours routiers",
        description="Les bons gestes a adopter avant l'arrivee des secours",
        description_ar="Les bons gestes a adopter avant l'arrivee des secours",
        description_fr="Les bons gestes a adopter avant l'arrivee des secours",
        duration_minutes=55, is_active=True,
    ).insert()
    c6 = await Course(
        auto_school_id=None, category="ch7_infractions_sanctions",
        title="Infractions et sanctions", title_ar="Infractions et sanctions", title_fr="Infractions et sanctions",
        description="Un resume des principales infractions et de leurs consequences",
        description_ar="Un resume des principales infractions et de leurs consequences",
        description_fr="Un resume des principales infractions et de leurs consequences",
        duration_minutes=50, is_active=True,
    ).insert()
    c7 = await Course(
        auto_school_id=None, category="ch3_croisement_depassement",
        title="Croisement et depassement", title_ar="Croisement et depassement", title_fr="Croisement et depassement",
        description="Les bonnes pratiques pour doubler et croiser en toute securite",
        description_ar="Les bonnes pratiques pour doubler et croiser en toute securite",
        description_fr="Les bonnes pratiques pour doubler et croiser en toute securite",
        duration_minutes=48, is_active=True,
    ).insert()

    await CourseResource(
        course_id=c3.id, resource_type="pdf", title="Guide arret stationnement",
        file_path="/uploads/courses/arret-stationnement.pdf",
        file_mime="application/pdf", is_active=True,
    ).insert()
    await CourseResource(
        course_id=c3.id, resource_type="video", title="Video stationnement",
        file_path="/uploads/courses/arret-stationnement.mp4",
        file_mime="video/mp4", is_active=True,
    ).insert()
    await CourseResource(
        course_id=c4.id, resource_type="pdf", title="Guide eclairage",
        file_path="/uploads/courses/eclairage.pdf",
        file_mime="application/pdf", is_active=True,
    ).insert()
    await CourseResource(
        course_id=c5.id, resource_type="video", title="Video premiers secours",
        file_path="/uploads/courses/premiers-secours.mp4",
        file_mime="video/mp4", is_active=True,
    ).insert()
    await CourseResource(
        course_id=c5.id, resource_type="pdf", title="Fiche premiers secours",
        file_path="/uploads/courses/premiers-secours.pdf",
        file_mime="application/pdf", is_active=True,
    ).insert()
    await CourseResource(
        course_id=c6.id, resource_type="pdf", title="Tableau des infractions",
        file_path="/uploads/courses/infractions.pdf",
        file_mime="application/pdf", is_active=True,
    ).insert()
    await CourseResource(
        course_id=c7.id, resource_type="video", title="Video depassement",
        file_path="/uploads/courses/depassement.mp4",
        file_mime="video/mp4", is_active=True,
    ).insert()

    c8 = await Course(
        auto_school_id=None, category="ch6_priorite",
        title="Priorite et intersections", title_ar="Priorite et intersections", title_fr="Priorite et intersections",
        description="Apprendre a gerer la priorite dans les carrefours et les ronds-points",
        description_ar="Apprendre a gerer la priorite dans les carrefours et les ronds-points",
        description_fr="Apprendre a gerer la priorite dans les carrefours et les ronds-points",
        duration_minutes=42, is_active=True,
    ).insert()
    c9 = await Course(
        auto_school_id=None, category="ch1_signalisation",
        title="Panneaux de danger", title_ar="Panneaux de danger", title_fr="Panneaux de danger",
        description="Reconnaissance rapide des panneaux de danger et reactions attendues",
        description_ar="Reconnaissance rapide des panneaux de danger et reactions attendues",
        description_fr="Reconnaissance rapide des panneaux de danger et reactions attendues",
        duration_minutes=38, is_active=True,
    ).insert()
    c10 = await Course(
        auto_school_id=None, category="ch5_regles_circulation",
        title="Conduite en ville", title_ar="Conduite en ville", title_fr="Conduite en ville",
        description="Bonnes pratiques de circulation urbaine, anticipation et partage de la route",
        description_ar="Bonnes pratiques de circulation urbaine, anticipation et partage de la route",
        description_fr="Bonnes pratiques de circulation urbaine, anticipation et partage de la route",
        duration_minutes=46, is_active=True,
    ).insert()
    c11 = await Course(
        auto_school_id=None, category="ch7_infractions_sanctions",
        title="Permis a points", title_ar="Permis a points", title_fr="Permis a points",
        description="Comprendre les retraits de points, les sanctions et les cas de suspension",
        description_ar="Comprendre les retraits de points, les sanctions et les cas de suspension",
        description_fr="Comprendre les retraits de points, les sanctions et les cas de suspension",
        duration_minutes=44, is_active=True,
    ).insert()
    c12 = await Course(
        auto_school_id=None, category="ch4_eclairage",
        title="Conduite de nuit", title_ar="Conduite de nuit", title_fr="Conduite de nuit",
        description="Adapter sa vitesse et utiliser les feux correctement pendant la conduite nocturne",
        description_ar="Adapter sa vitesse et utiliser les feux correctement pendant la conduite nocturne",
        description_fr="Adapter sa vitesse et utiliser les feux correctement pendant la conduite nocturne",
        duration_minutes=36, is_active=True,
    ).insert()

    await CourseResource(
        course_id=c8.id, resource_type="pdf", title="Guide priorite",
        file_path="/uploads/courses/priorite.pdf",
        file_mime="application/pdf", is_active=True,
    ).insert()
    await CourseResource(
        course_id=c9.id, resource_type="pdf", title="Panneaux de danger",
        file_path="/uploads/courses/panneaux-danger.pdf",
        file_mime="application/pdf", is_active=True,
    ).insert()
    await CourseResource(
        course_id=c10.id, resource_type="video", title="Video conduite en ville",
        file_path="/uploads/courses/conduite-ville.mp4",
        file_mime="video/mp4", is_active=True,
    ).insert()
    await CourseResource(
        course_id=c11.id, resource_type="pdf", title="Permis a points",
        file_path="/uploads/courses/permis-points.pdf",
        file_mime="application/pdf", is_active=True,
    ).insert()
    await CourseResource(
        course_id=c12.id, resource_type="video", title="Video conduite de nuit",
        file_path="/uploads/courses/conduite-nuit.mp4",
        file_mime="video/mp4", is_active=True,
    ).insert()

    print("Database seeded successfully!")
    print("  Accounts:")
    print("  - super@massar.tn / password  (super_admin)")
    print("  - admin@massar.tn / password  (admin Tunis)")
    print("  - admin.sfax@massar.tn / password  (admin Sfax)")
    print("  - ahmed@test.tn / password  (candidate)")
    print("  - fatma@test.tn / password  (candidate)")
    print("  - mohamed@test.tn / password  (candidate)")
    print("  - tunis.candidate003@massar.tn ... tunis.candidate100@massar.tn / password")
    print("  All seeded courses are visible to all candidates.")


if __name__ == "__main__":
    asyncio.run(seed())
