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
    for text, cat, correct, diff, opts in questions_data:
        q = await Question(
            question_text=text, category=cat, correct_answer=correct,
            difficulty=diff, is_active=True,
        ).insert()
        for oid, otext in opts:
            await QuestionOption(question_id=q.id, option_id=oid, text=otext).insert()

    # ── Courses ──────────────────────────────
    c1 = await Course(
        auto_school_id=school1.id, category="ch1_signalisation",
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


if __name__ == "__main__":
    asyncio.run(seed())
