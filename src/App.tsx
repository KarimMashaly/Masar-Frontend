import { createContext, FormEvent, useContext, useEffect, useId, useRef, useState } from "react";
import { supabase } from "./lib/supabase";

type Page = "home" | "quiz";
type AuthStep = "login" | "register" | "verify" | "verified" | "complete" | "forgot" | "reset" | "success-reset";
type Profile = { email: string; firstName: string; lastName: string; birthDate: string };
const AccountContext = createContext<{ profile: Profile | null; signOut: () => void }>({ profile: null, signOut: () => { } });

type QuizTrack = "frontend" | "backend" | "mobile" | "testing" | "ai";
type QuizOption = { label: string; detail: string; track: QuizTrack };
type QuizQuestion = { prompt: string; hint: string; options: QuizOption[] };
type QuizStage = { name: string; eyebrow: string; intro: string; nextTitle: string; questions: QuizQuestion[] };

const quizOption = (label: string, detail: string, track: QuizTrack): QuizOption => ({ label, detail, track });
const quizQuestion = (prompt: string, options: QuizOption[], hint = "اختر إجابة واحدة تشبه تصرّفك غالبًا."): QuizQuestion => ({ prompt, hint, options });

const QUESTIONS_PER_STAGE = 3;

const quizQuestionBank: QuizStage[] = [
  {
    name: "اكتشاف الشخصية",
    eyebrow: "المحطة الأولى",
    intro: "نفهم كيف تفكر، وتتخذ القرار، وتتعامل مع المواقف الجديدة.",
    nextTitle: "ما الذي يشدّ اهتمامك؟",
    questions: [
      quizQuestion("عندما تبدأ مهمة جديدة وغير واضحة، ما أول ما تفعله؟", [
        quizOption("أفهم الصورة كاملة أولًا", "أبحث وأرتّب المعلومات قبل أن أبدأ.", "backend"),
        quizOption("أسأل وأناقش الآخرين", "أفكّر بصوت عالٍ حتى تتّضح الفكرة.", "frontend"),
        quizOption("أجرّب وأتعلّم في الطريق", "أبدأ بخطوة صغيرة ثم أطوّرها.", "mobile"),
        quizOption("أرسم خطة واضحة", "أقسّم المهمة إلى خطوات ومواعيد.", "testing"),
      ]),
      quizQuestion("عندما تواجه مشكلة معقّدة، ما الأسلوب الأقرب لك؟", [
        quizOption("أحلّل أسبابها بهدوء", "أبحث عن العلاقة بين التفاصيل.", "backend"),
        quizOption("أجرّب حلولًا غير معتادة", "أستمتع باستكشاف احتمالات جديدة.", "ai"),
        quizOption("أفككها إلى حالات صغيرة", "أختبر كل احتمال بصورة منظّمة.", "testing"),
        quizOption("أفكّر في تجربة المستخدم", "أبدأ بما سيشعر به الشخص أمامها.", "frontend"),
      ]),
      quizQuestion("أي وصف يسمعه منك أصدقاؤك كثيرًا؟", [
        quizOption("دقيق وتلاحظ التفاصيل", "تكتشف الأخطاء التي يتجاوزها الآخرون.", "testing"),
        quizOption("فضولي وتحب التجربة", "تسأل دائمًا: ماذا لو؟", "ai"),
        quizOption("عملي وسريع الحركة", "تحب تحويل الفكرة إلى شيء يعمل.", "mobile"),
        quizOption("منظّم وتفكيرك منطقي", "ترتب الخطوات قبل تنفيذها.", "backend"),
      ]),
      quizQuestion("كيف تتعامل مع الضغط وضيق الوقت؟", [
        quizOption("أحدد الأولويات فورًا", "أبني خطة واضحة وألتزم بها.", "backend"),
        quizOption("أنتج نسخة أولى ثم أحسنها", "التقدم السريع يساعدني على التركيز.", "mobile"),
        quizOption("أراجع نقاط الخطر أولًا", "أفضل منع المشكلة قبل حدوثها.", "testing"),
        quizOption("أبسط التجربة قدر الإمكان", "أحذف التعقيد وأركز على المهم.", "frontend"),
      ]),
      quizQuestion("ما الذي يمنحك شعورًا أكبر بالإنجاز؟", [
        quizOption("واجهة جميلة وسهلة", "ترى أثر عملك مباشرة أمامك.", "frontend"),
        quizOption("نظام ثابت يتحمل الضغط", "تعجبك الحلول القوية خلف الكواليس.", "backend"),
        quizOption("توقع ذكي ودقيق", "تستمتع باكتشاف نمط داخل البيانات.", "ai"),
        quizOption("منتج بلا أخطاء مزعجة", "الجودة والاعتمادية تهمانك.", "testing"),
      ]),
      quizQuestion("إذا تغيّرت الخطة فجأة، ماذا تفعل؟", [
        quizOption("أتكيّف وأبني حلًا سريعًا", "أستمتع بالبيئات المتغيرة.", "mobile"),
        quizOption("أعيد تقييم المنطق والبيانات", "أحتاج فهم أثر التغيير كاملًا.", "backend"),
        quizOption("أختبر السيناريو الجديد", "أبحث عن المخاطر قبل الاستمرار.", "testing"),
        quizOption("أعيد ترتيب تجربة الاستخدام", "أتأكد أن التغيير ما زال مفهومًا.", "frontend"),
      ]),
      quizQuestion("في العمل الجماعي، أي دور تأخذه تلقائيًا؟", [
        quizOption("أحوّل الأفكار إلى نموذج واضح", "أجعل ما نتحدث عنه مرئيًا.", "frontend"),
        quizOption("أربط الأجزاء ببعضها", "أفهم كيف يعمل النظام ككل.", "backend"),
        quizOption("أطرح الأسئلة الصعبة", "أتأكد أن الحل صالح فعلًا.", "testing"),
        quizOption("أبحث عن فرصة جديدة", "ألتقط الأنماط التي لم يلاحظها الفريق.", "ai"),
      ]),
      quizQuestion("أي بيئة تساعدك على الإبداع؟", [
        quizOption("مساحة بصرية مليئة بالأفكار", "الألوان والتكوين يحفزانك.", "frontend"),
        quizOption("تحدٍ تقني عميق وهادئ", "تحب التركيز دون مقاطعات.", "backend"),
        quizOption("جهاز وتجربة بين يديك", "تتعلم عندما تلمس النتيجة.", "mobile"),
        quizOption("بيانات وأسئلة مفتوحة", "الغموض العلمي يثير فضولك.", "ai"),
      ]),
      quizQuestion("كيف تعرف أن عملك أصبح جاهزًا؟", [
        quizOption("عندما يصبح واضحًا وسلسًا", "التجربة لا تحتاج إلى شرح.", "frontend"),
        quizOption("عندما ينجح في كل الاختبارات", "تحتاج دليلًا عمليًا على الجودة.", "testing"),
        quizOption("عندما يعمل بكفاءة وثبات", "تقيس الأداء والاعتمادية.", "backend"),
        quizOption("عندما يتعلم ويتحسن", "تراقب النتائج وتطوّر النموذج.", "ai"),
      ]),
    ],
  },
  {
    name: "الاهتمامات",
    eyebrow: "المحطة الثانية",
    intro: "نكتشف الأنشطة والأفكار التي تمنحك فضولًا وطاقة.",
    nextTitle: "كيف تحب أن تتعلّم؟",
    questions: [
      quizQuestion("أي مشروع ستختاره لقضاء عطلة نهاية الأسبوع؟", [
        quizOption("تصميم موقع تفاعلي", "أحب الحركة والتفاصيل البصرية.", "frontend"),
        quizOption("بناء تطبيق للهاتف", "فكرة أستطيع استخدامها يوميًا.", "mobile"),
        quizOption("تحليل مجموعة بيانات", "أريد اكتشاف قصة مخفية داخل الأرقام.", "ai"),
        quizOption("إنشاء خدمة سحابية", "أستمتع ببناء البنية التي يعتمد عليها الآخرون.", "backend"),
      ]),
      quizQuestion("أي موضوع يجذبك عندما تشاهد محتوى تقنيًا؟", [
        quizOption("تصميم الواجهات والتجارب", "كيف تصبح المنتجات أسهل وأجمل.", "frontend"),
        quizOption("أمن الأنظمة وقواعد البيانات", "ما يحدث خلف الشاشة يهمني.", "backend"),
        quizOption("الروبوتات والتعلّم الآلي", "أحب التقنيات التي تتعلم وتتنبأ.", "ai"),
        quizOption("اكتشاف الأخطاء وتحسين الجودة", "لماذا يفشل المنتج وكيف نمنع ذلك؟", "testing"),
      ]),
      quizQuestion("أي نوع من الألغاز تستمتع به أكثر؟", [
        quizOption("لغز منطقي متعدد الخطوات", "أستمتع بالوصول إلى سبب واضح.", "backend"),
        quizOption("العثور على اختلاف صغير", "عيني تلتقط التفاصيل بسرعة.", "testing"),
        quizOption("ابتكار شكل أو تفاعل جديد", "أفضل الألغاز المفتوحة بصريًا.", "frontend"),
        quizOption("التنبؤ بما سيحدث لاحقًا", "أبحث عن النمط وراء الأحداث.", "ai"),
      ]),
      quizQuestion("أي منتج تتمنى أن تبني نسخة أفضل منه؟", [
        quizOption("منصة تعليمية على الويب", "أهتم بتنظيم المحتوى والتفاعل.", "frontend"),
        quizOption("تطبيق يومي ذكي", "أريد تجربة سريعة في جيب المستخدم.", "mobile"),
        quizOption("نظام توصيات شخصي", "يعجبني تخصيص التجربة بالبيانات.", "ai"),
        quizOption("نظام حجوزات موثوق", "أستمتع بتنسيق العمليات والبيانات.", "backend"),
      ]),
      quizQuestion("أي نتيجة تجعلك تنسى الوقت أثناء العمل؟", [
        quizOption("تحسين حركة صغيرة في الواجهة", "التفاصيل المرئية تسعدني.", "frontend"),
        quizOption("حل مشكلة أداء معقدة", "أحب الوصول إلى نظام أسرع.", "backend"),
        quizOption("تحويل فكرة إلى تطبيق يعمل", "أحب النتيجة العملية السريعة.", "mobile"),
        quizOption("كشف خطأ قبل وصوله للمستخدم", "الوقاية تمنحني رضا كبيرًا.", "testing"),
      ]),
      quizQuestion("لو حضرت فعالية تقنية، أي جلسة تختار؟", [
        quizOption("مستقبل الذكاء الاصطناعي", "أريد فهم ما يمكن للآلة تعلّمه.", "ai"),
        quizOption("بناء تطبيقات متعددة المنصات", "يهمني الوصول للمستخدم أينما كان.", "mobile"),
        quizOption("هندسة الأنظمة الكبيرة", "أحب معرفة كيف تتوسع المنتجات.", "backend"),
        quizOption("اختبار المنتجات باحتراف", "الجودة عملية وليست مرحلة أخيرة.", "testing"),
      ]),
      quizQuestion("أي سؤال تطرحه غالبًا عن أي منتج؟", [
        quizOption("هل هو سهل وواضح؟", "أقيّم التجربة من منظور المستخدم.", "frontend"),
        quizOption("هل يعمل في كل الحالات؟", "أفكر في السيناريوهات الاستثنائية.", "testing"),
        quizOption("كيف يخزن ويعالج البيانات؟", "أهتم بالبنية والمنطق.", "backend"),
        quizOption("هل يمكن أن يصبح أذكى؟", "أبحث عن فرصة للتنبؤ والأتمتة.", "ai"),
      ]),
      quizQuestion("ما نوع الإنجاز الذي تحب مشاركته مع الآخرين؟", [
        quizOption("رابط تجربة صنعتها", "أحب أن يتفاعل الناس مع عملي فورًا.", "frontend"),
        quizOption("تطبيق نشرته على الهاتف", "يسعدني أن يصبح جزءًا من يومهم.", "mobile"),
        quizOption("نموذج حقق دقة عالية", "التحسن القابل للقياس يحفزني.", "ai"),
        quizOption("تقرير جودة منع مشكلة", "أفتخر بالأثر الهادئ والدقيق.", "testing"),
      ]),
      quizQuestion("أي مساحة تقنية تريد استكشافها أولًا؟", [
        quizOption("الويب الحديث", "تطبيقات مرئية تصل للجميع.", "frontend"),
        quizOption("الخدمات وواجهات API", "الروابط التي تجعل المنتجات تعمل.", "backend"),
        quizOption("Android وiOS", "تجارب مصممة للهاتف.", "mobile"),
        quizOption("البيانات والنماذج", "المعرفة التي تتحول إلى قرار.", "ai"),
      ]),
    ],
  },
  {
    name: "أسلوب التعلّم",
    eyebrow: "المحطة الثالثة",
    intro: "نحدد الطريقة التي تجعلك تفهم أسرع وتثبّت ما تعلمته.",
    nextTitle: "إلى أين تريد أن تصل؟",
    questions: [
      quizQuestion("عندما تتعلم تقنية جديدة، ما البداية الأفضل لك؟", [
        quizOption("درس بصري مع تطبيق مباشر", "أحتاج أن أرى النتيجة أمامي.", "frontend"),
        quizOption("فهم المفاهيم والبنية أولًا", "أبني أساسًا منطقيًا قبل الكود.", "backend"),
        quizOption("مشروع صغير على الجهاز", "أتعلّم حين أجرب بيدي.", "mobile"),
        quizOption("أمثلة وبيانات حقيقية", "أفهم عبر التجربة والقياس.", "ai"),
      ]),
      quizQuestion("كيف تثبّت معلومة جديدة؟", [
        quizOption("أعيد بناء المثال بطريقتي", "التكرار العملي يثبت الفكرة.", "mobile"),
        quizOption("أكتب حالات لاختبارها", "أتحقق من حدود الفكرة واستثناءاتها.", "testing"),
        quizOption("أرسم مخططًا للعلاقات", "الصورة الكلية تساعدني على التذكر.", "backend"),
        quizOption("أحوّلها إلى مكوّن مرئي", "التكوين البصري يجعلها واضحة.", "frontend"),
      ]),
      quizQuestion("إذا فشل الكود، ما رد فعلك الأول؟", [
        quizOption("أقرأ الخطأ وأتتبع السبب", "أستمتع بالتحقيق المنطقي.", "backend"),
        quizOption("أجرّب على أكثر من حالة", "أريد معرفة متى وكيف يفشل.", "testing"),
        quizOption("أبحث عن مثال يعمل ثم أعدله", "التجربة تقودني للفهم.", "mobile"),
        quizOption("أفحص البيانات والمدخلات", "قد تكون المشكلة في النمط نفسه.", "ai"),
      ]),
      quizQuestion("أي نوع من الملاحظات يفيدك أكثر؟", [
        quizOption("عرض بصري قبل وبعد", "أرى الفرق وأفهمه بسرعة.", "frontend"),
        quizOption("شرح منطقي لسبب الخطأ", "أحتاج فهم القاعدة وراءه.", "backend"),
        quizOption("قائمة حالات واضحة", "المعايير المحددة تساعدني على التحسن.", "testing"),
        quizOption("نتيجة قابلة للقياس", "الأرقام توضح أين أتقدم.", "ai"),
      ]),
      quizQuestion("ما شكل المشروع التعليمي المثالي؟", [
        quizOption("واجهة كاملة ومتجاوبة", "أبني شيئًا يمكن عرضه ومشاركته.", "frontend"),
        quizOption("خدمة حقيقية بقاعدة بيانات", "أريد فهم دورة البيانات كاملة.", "backend"),
        quizOption("تطبيق أستخدمه على هاتفي", "المشروع اليومي يبقيني متحمسًا.", "mobile"),
        quizOption("حزمة اختبارات لمنتج واقعي", "أحب قياس الجودة بوضوح.", "testing"),
      ]),
      quizQuestion("عندما تشعر بالتشتت أثناء التعلم، ماذا يعيدك للمسار؟", [
        quizOption("خريطة واضحة للمفاهيم", "أحتاج معرفة مكاني والخطوة التالية.", "backend"),
        quizOption("تحدٍ قصير بنتيجة مرئية", "إنجاز سريع يعيد الحماس.", "frontend"),
        quizOption("تجربة جديدة ببيانات مختلفة", "الفضول يعيدني للتركيز.", "ai"),
        quizOption("قائمة تحقق صغيرة", "الخطوات المحددة تقلل التشتت.", "testing"),
      ]),
      quizQuestion("أي نشاط تفضله بعد مشاهدة درس؟", [
        quizOption("تقليد النتيجة ثم تحسينها", "أتعلم بالبناء والتعديل.", "frontend"),
        quizOption("كتابة الكود من الذاكرة", "أختبر فهمي للبنية.", "backend"),
        quizOption("تشغيله على جهاز حقيقي", "أريد رؤية السلوك في الواقع.", "mobile"),
        quizOption("تجربة مدخلات تكسر الحل", "أتعلم من الحالات الصعبة.", "testing"),
      ]),
      quizQuestion("كيف تتعامل مع موضوع رياضي أو إحصائي؟", [
        quizOption("أطبقه على بيانات واقعية", "المثال العملي يجعل المعادلة مفهومة.", "ai"),
        quizOption("أفهم منطقه خطوة بخطوة", "لا أحفظ قبل أن أعرف لماذا.", "backend"),
        quizOption("أحوّله إلى رسم أو تفاعل", "التصور البصري يقرّب الفكرة.", "frontend"),
        quizOption("أختبر حدوده بأمثلة مختلفة", "أريد معرفة متى لا يعمل.", "testing"),
      ]),
      quizQuestion("متى تشعر أنك أتقنت مهارة؟", [
        quizOption("عندما أبني بها دون شرح", "الاستقلال في التنفيذ هو المعيار.", "mobile"),
        quizOption("عندما أشرح بنيتها لغيري", "الفهم العميق يظهر في الشرح.", "backend"),
        quizOption("عندما أتوقع أخطاءها", "أعرف نقاط الضعف قبل ظهورها.", "testing"),
        quizOption("عندما أحسن نتائجها بالقياس", "أقارن وأطوّر بناءً على البيانات.", "ai"),
      ]),
    ],
  },
  {
    name: "الأهداف المهنية",
    eyebrow: "المحطة الرابعة",
    intro: "نربط ميولك بنوع العمل والأثر الذي تريد بناءه.",
    nextTitle: "نتيجتك أصبحت جاهزة",
    questions: [
      quizQuestion("أي يوم عمل تتمنى أن تعيشه بعد عام؟", [
        quizOption("أبني واجهات يستخدمها الآلاف", "أرى أثر عملي مباشرة.", "frontend"),
        quizOption("أصمم أنظمة موثوقة وقابلة للتوسع", "أحل تحديات عميقة خلف المنتج.", "backend"),
        quizOption("أطلق تطبيقًا على المتاجر", "منتجي يرافق المستخدم يوميًا.", "mobile"),
        quizOption("أطوّر نموذجًا يحل مشكلة حقيقية", "البيانات تتحول إلى قرار ذكي.", "ai"),
      ]),
      quizQuestion("ما الأثر المهني الأقرب لطموحك؟", [
        quizOption("جعل التقنية أسهل للناس", "أهتم بالوضوح وسهولة الاستخدام.", "frontend"),
        quizOption("بناء أساس تعتمد عليه الفرق", "أفضل الأثر القوي خلف الكواليس.", "backend"),
        quizOption("رفع جودة المنتجات", "أريد أن يثق المستخدم فيما نبنيه.", "testing"),
        quizOption("أتمتة القرارات المتكررة", "أبحث عن حلول أكثر ذكاءً.", "ai"),
      ]),
      quizQuestion("أي فريق تتخيل نفسك داخله؟", [
        quizOption("فريق منتج وتصميم", "تعاون مستمر حول تجربة المستخدم.", "frontend"),
        quizOption("فريق منصات وبنية تحتية", "أنظمة وخدمات وتكاملات.", "backend"),
        quizOption("فريق تطبيقات سريع الإطلاق", "دورات قصيرة ونتائج ملموسة.", "mobile"),
        quizOption("فريق جودة وأتمتة", "معايير واضحة وتحسين مستمر.", "testing"),
      ]),
      quizQuestion("ما نوع التحدي الذي تريد أن تُعرف بحله؟", [
        quizOption("تجربة معقدة أصبحت بسيطة", "أحوّل التشويش إلى وضوح.", "frontend"),
        quizOption("نظام بطيء أصبح قويًا", "الأداء والاستقرار يحمسانني.", "backend"),
        quizOption("خطأ صعب لم يلاحظه أحد", "دقتي تصنع فرقًا.", "testing"),
        quizOption("مشكلة بدت بلا نمط", "أستخرج المعنى من البيانات.", "ai"),
      ]),
      quizQuestion("أي إنجاز تريد إضافته إلى ملف أعمالك؟", [
        quizOption("موقع تفاعلي متكامل", "يعرض حسّي البصري والتقني.", "frontend"),
        quizOption("API موثقة وآمنة", "تثبت فهمي للأنظمة والبيانات.", "backend"),
        quizOption("تطبيق منشور فعليًا", "منتج كامل يصل للمستخدم.", "mobile"),
        quizOption("خطة اختبار آلية شاملة", "تظهر قدرتي على ضمان الجودة.", "testing"),
      ]),
      quizQuestion("ما البيئة المهنية التي تناسبك أكثر؟", [
        quizOption("منتجات تتغير بسرعة", "أحب التفاعل والتحسين المستمر.", "mobile"),
        quizOption("أنظمة تحتاج دقة واستقرارًا", "أرتاح للمنطق والبنية.", "backend"),
        quizOption("مختبر تجارب وبيانات", "الاستكشاف جزء من يومي.", "ai"),
        quizOption("فريق يراجع كل تفصيلة", "الجودة مسؤولية مشتركة.", "testing"),
      ]),
      quizQuestion("أي مهارة تريد أن تصبح نقطة قوتك؟", [
        quizOption("تحويل التصميم إلى تجربة", "أجمع بين الذوق والكود.", "frontend"),
        quizOption("تصميم قواعد البيانات والخدمات", "أبني منطقًا منظمًا ومرنًا.", "backend"),
        quizOption("بناء تجارب الهاتف", "أركز على السرعة والسلاسة.", "mobile"),
        quizOption("تدريب النماذج وتحليلها", "أريد فهم الذكاء من الداخل.", "ai"),
      ]),
      quizQuestion("كيف تريد قياس تقدمك المهني؟", [
        quizOption("منتجات أجمل وأسهل", "الجودة تظهر في تجربة الناس.", "frontend"),
        quizOption("أنظمة أسرع وأكثر ثباتًا", "الأرقام والأداء يوضحان التطور.", "backend"),
        quizOption("تغطية واختبارات أوسع", "أقيس المخاطر التي منعتها.", "testing"),
        quizOption("نماذج أدق وأكثر فائدة", "أقارن النتائج وأحسنها.", "ai"),
      ]),
      quizQuestion("لو بدأت مسارك غدًا، أي جملة تحمسك أكثر؟", [
        quizOption("سأصنع ما يراه الناس", "كل تفصيلة في الشاشة تحمل بصمتي.", "frontend"),
        quizOption("سأبني ما يجعل المنتج يعمل", "المنطق القوي هو أساس كل تجربة.", "backend"),
        quizOption("سأضع فكرة كاملة في يد المستخدم", "التطبيق يصبح جزءًا من يومه.", "mobile"),
        quizOption("سأجعل التقنية تتعلم", "أحوّل البيانات إلى قدرة جديدة.", "ai"),
      ]),
    ],
  },
];

const quizStages = quizQuestionBank.map((stage) => ({
  ...stage,
  questions: stage.questions.slice(0, QUESTIONS_PER_STAGE),
}));
const TOTAL_QUIZ_QUESTIONS = quizStages.length * QUESTIONS_PER_STAGE;

const quizTrackMeta: Record<QuizTrack, { index: number; reason: string; strengths: string[] }> = {
  mobile: { index: 0, reason: "تميل إلى التعلم بالتجربة وتحويل الأفكار بسرعة إلى منتجات عملية قريبة من المستخدم.", strengths: ["التجريب السريع", "حل المشكلات", "التركيز على المنتج"] },
  backend: { index: 1, reason: "تفكيرك المنطقي واهتمامك بالبنية والاستقرار يجعلانك مناسبًا لبناء الأنظمة القوية.", strengths: ["التفكير المنطقي", "تنظيم البيانات", "بناء الأنظمة"] },
  frontend: { index: 2, reason: "تجمع بين الحس البصري والرغبة في صنع تجارب واضحة يتفاعل معها الناس مباشرة.", strengths: ["التفكير البصري", "تجربة المستخدم", "التواصل"] },
  testing: { index: 3, reason: "دقتك واهتمامك بالسيناريوهات المختلفة يمنحانك أساسًا قويًا لضمان جودة المنتجات.", strengths: ["ملاحظة التفاصيل", "التفكير النقدي", "منع المخاطر"] },
  ai: { index: 4, reason: "فضولك تجاه الأنماط والبيانات والتجارب المفتوحة يقودك طبيعيًا نحو الذكاء الاصطناعي.", strengths: ["تحليل البيانات", "الفضول العلمي", "التجريب والقياس"] },
};

const tracks = [
  { title: "Mobile Development", ar: "تطوير تطبيقات الموبايل", description: "تعلم بناء تطبيقات قوية لنظامي iOS وAndroid باستخدام أحدث التقنيات.", image: "/assets/4f6a9.png", color: "#4c8dff" },
  { title: "Backend Development", ar: "تطوير الخلفيات", description: "بناء الأنظمة السحابية، قواعد البيانات، ومعالجة البيانات المعقدة باحترافية.", image: "/assets/7e7c2.png", color: "#39d6c8" },
  { title: "Frontend Development", ar: "تطوير الواجهات الأمامية", description: "تحويل التصاميم إلى واجهات تفاعلية جذابة باستخدام React وJavaScript.", image: "/assets/dbee2.png", color: "#ff963c" },
  { title: "Software Testing", ar: "اختبار البرمجيات", description: "ضمان جودة البرمجيات من خلال الاختبارات اليدوية والآلية.", image: "/assets/4aac0.png", color: "#ff716e" },
  { title: "Artificial Intelligence", ar: "الذكاء الاصطناعي", description: "استكشاف عالم البيانات، نماذج التنبؤ، وتطبيقات تعلم الآلة المتقدمة.", image: "/assets/27eff.png", color: "#e5f256" },
];

const faqs = [
  ["هل أحتاج إلى خبرة برمجية مسبقة للبدء؟", "لا، تبدأ مساراتنا من الأساسيات خطوة بخطوة باللغة العربية، مع تطبيقات عملية من اليوم الأول تناسب المبتدئين تماماً."],
  ["كيف أختار المسار المناسب لي؟", "نساعدك عبر أسئلة قصيرة لفهم اهتماماتك وأهدافك، ثم نقترح المسار الأقرب لطموحك."],
  ["هل التعلم يعتمد على المشاهدة فقط أم هناك تطبيق عملي؟", "كل مرحلة تتضمن تمارين ومشاريع عملية تبني بها ملف أعمال حقيقيًا."],
  ["هل أستطيع التعلم بالسرعة التي تناسب وقتي؟", "نعم، الخطة مرنة ويمكنك متابعة التقدم والعودة إلى أي درس في الوقت المناسب لك."],
  ["كيف تساعدني خريطة الطريق على التقدم؟", "تقسم خريطة الطريق المجال إلى مراحل ومهارات واضحة، وتوضح لك ما الذي تتعلمه الآن وما الخطوة التالية دون تشتت."],
  ["هل تؤهلني مشاريع مسار لسوق العمل؟", "المشاريع مصممة لتطبيق المهارات وبناء ملف أعمال قوي، مع إرشادات تساعدك على الاستعداد للمقابلات والفرص المهنية."],
];

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <button className="logo" onClick={() => navigate("home")} aria-label="مسار - الرئيسية">
      <img src="/assets/ac3d9.svg" alt="" />
      {!compact && <span>مَسَار</span>}
    </button>
  );
}

let navigate: (screen: Page | "login" | "register") => void = () => { };

function Button({
  children,
  variant = "primary",
  type = "button",
  onClick,
  disabled,
  loading,
}: {
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "ghost";
  type?: "button" | "submit";
  onClick?: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <button className={`btn btn-${variant}`} type={type} onClick={onClick} disabled={disabled || loading}>
      {loading ? <span className="spinner" aria-label="جارٍ التحميل" /> : children}
    </button>
  );
}

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#92c6ff]";

function Avatar({ profile }: { profile: Profile }) {
  const initials = [profile.firstName, profile.lastName].map((name) => Array.from(name)[0] ?? "").join("");
  return <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full border border-[#5b9afa] bg-[#19345e] text-sm font-bold text-[#e9f3ff]">{initials}</span>;
}

function AccountActions() {
  const { profile, signOut } = useContext(AccountContext);
  return profile ? (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar profile={profile} />
      <span className="min-w-0 max-w-40 truncate text-sm font-bold" title={`أهلًا ${profile.firstName}`}>أهلًا {profile.firstName}</span>
      <button className={`grid size-11 shrink-0 place-items-center rounded-xl text-[#b9c9de] hover:bg-[#20304c] ${focusRing}`} onClick={signOut} aria-label="تسجيل الخروج" title="تسجيل الخروج">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 17l-5-5 5-5m-5 5h13M13 4h6a1 1 0 011 1v14a1 1 0 01-1 1h-6" /></svg>
      </button>
    </div>
  ) : (
    <>
      <Button variant="secondary" onClick={() => navigate("login")}>تسجيل الدخول</Button>
      <Button onClick={() => navigate("register")}>إنشاء حساب</Button>
    </>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const { profile } = useContext(AccountContext);
  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    setOpen(false);
  };
  return (
    <header className="site-header">
      <div className="shell nav-shell max-[621px]:gap-2! max-[621px]:px-3!">
        <Logo />
        <nav className={open ? "nav-open" : ""} aria-label="التنقل الرئيسي">
          <button onClick={() => scrollTo("home")}>الرئيسية</button>
          <button onClick={() => scrollTo("about")}>عن مسار</button>
          <button onClick={() => scrollTo("steps")}>لماذا مسار؟</button>
          <button onClick={() => scrollTo("contact")}>تواصل معنا</button>
          {!profile && <div className="grid grid-cols-2 gap-2 min-[901px]:hidden">
            <button className={`min-h-11 rounded-lg ${focusRing}`} onClick={() => { setOpen(false); navigate("login"); }}>تسجيل الدخول</button>
            <button className={`min-h-11 rounded-lg ${focusRing}`} onClick={() => { setOpen(false); navigate("register"); }}>إنشاء حساب</button>
          </div>}
        </nav>
        <div className="header-actions">
          <AccountActions />
        </div>
        {profile && <div className="hidden min-w-0 max-[901px]:ml-auto max-[901px]:flex"><AccountActions /></div>}
        <button className={`menu min-h-11 min-w-11 rounded-lg ${focusRing}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "إغلاق القائمة" : "فتح القائمة"}>☰</button>
      </div>
    </header>
  );
}

function SectionTitle({ eyebrow, title, text }: { eyebrow?: string; title: string; text?: string }) {
  return (
    <div className="section-title reveal-section">
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h2>{title}</h2>
      {text && <p>{text}</p>}
    </div>
  );
}

function HeroVisual() {  return (
    <div className="hero-visual" aria-hidden="true">
      <div className="visual-orbit orbit-one" />
      <div className="visual-orbit orbit-two" />
      <div className="coding-illustration">
        <img className="illustration-bg-complete" src="/assets/6a2d0.svg" alt="" />
        <img className="illustration-bg-simple" src="/assets/bff50.svg" alt="" />
        <img className="illustration-floor" src="/assets/9ac74.svg" alt="" />
        <img className="illustration-plant" src="/assets/947ed.svg" alt="" />
        <img className="illustration-device" src="/assets/fcb16.svg" alt="" />
        <img className="illustration-character" src="/assets/db6a0.svg" alt="" />
      </div>
      <div className="floating-code floating-code-a"><i>{"</>"}</i><span><b>تعلّم بالتطبيق</b><small>مشاريع عملية</small></span></div>
      <div className="floating-code floating-code-b"><i>01</i><span><b>خطوة واضحة</b><small>بدون تشتت</small></span></div>
      <div className="floating-code floating-code-c"><i>✓</i><span><b>تقدّم مستمر</b><small>نتائج ملموسة</small></span></div>
    </div>
  );
}

function AboutVisual() {
  return (
    <div className="about-visual" aria-hidden="true">
      <div className="about-illustration">
        <img className="about-bg-complete" src="/assets/9959d.svg" alt="" />
        <img className="about-bg-simple" src="/assets/37264.svg" alt="" />
        <img className="about-plant" src="/assets/8f582.svg" alt="" />
        <img className="about-floor" src="/assets/e05f8.svg" alt="" />
        <img className="about-shadow" src="/assets/ac255.svg" alt="" />
        <img className="about-device" src="/assets/2332b.svg" alt="" />
        <img className="about-folders" src="/assets/27ec8.svg" alt="" />
        <img className="about-character-two" src="/assets/57f0f.svg" alt="" />
        <img className="about-character-one" src="/assets/5ccae.svg" alt="" />
      </div>
    </div>
  );
}

function TrackModal({ track, onClose }: { track: (typeof tracks)[number]; onClose: () => void }) {
  useEffect(() => {
    const close = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", close);
    document.body.classList.add("modal-open");
    return () => {
      document.removeEventListener("keydown", close);
      document.body.classList.remove("modal-open");
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="track-modal" role="dialog" aria-modal="true" aria-labelledby="track-modal-title" onMouseDown={(event) => event.stopPropagation()} style={{ "--accent": track.color } as React.CSSProperties}>
        <button className="modal-close" onClick={onClose} aria-label="إغلاق">×</button>
        <div className="modal-visual"><img src={track.image} alt="" /></div>
        <div className="modal-content">
          <span>مسار مهني متكامل</span>
          <h2 id="track-modal-title">{track.ar}</h2>
          <small dir="ltr">{track.title}</small>
          <p>{track.description} ستبدأ من الأساسيات، ثم تنتقل إلى تطبيقات ومشاريع عملية تبني بها ملف أعمالك.</p>
          <ul><li>خريطة تعلم واضحة</li><li>مشاريع تطبيقية</li><li>تقدم يمكنك قياسه</li></ul>
          <Button onClick={() => navigate("register")}>ابدأ هذا المسار <span>←</span></Button>
        </div>
      </section>
    </div>
  );
}

function Home() {
  const heroFlowRef = useRef<HTMLDivElement>(null);
  const [faq, setFaq] = useState(0);
  const [newsletter, setNewsletter] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [newsletterError, setNewsletterError] = useState("");
  const [selectedTrack, setSelectedTrack] = useState<(typeof tracks)[number] | null>(null);
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    }), { threshold: 0.1, rootMargin: "0px 0px -40px" });
    document.querySelectorAll(".reveal-section,.motion-reveal").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const flow = heroFlowRef.current;
    if (!flow || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const bounds = flow.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, -bounds.top / Math.max(bounds.height * 0.56, 1)));
      flow.style.setProperty("--scroll-content", `${progress * 28}px`);
      flow.style.setProperty("--scroll-visual", `${progress * 58}px`);
      flow.style.setProperty("--scroll-grid", `${progress * 90}px`);
      flow.style.setProperty("--scroll-fade", `${1 - progress * 0.38}`);
    };
    const requestUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    return () => {
      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <main className="home" id="home">
      <Header />
      <div className="hero-flow" ref={heroFlowRef}>
        <section
          className="hero"
          style={{
            background: "radial-gradient(ellipse 72% 46% at calc(50% + var(--mouse-x)) calc(92% + var(--mouse-y)), rgba(22, 58, 108, .58) 0%, rgba(9, 30, 59, .28) 42%, transparent 74%), radial-gradient(ellipse 42% 32% at 18% 48%, rgba(15, 44, 83, .18), transparent 72%), linear-gradient(180deg, #020b18 0%, #030d1b 54%, #071426 100%)",
          } as React.CSSProperties}
          onMouseMove={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            event.currentTarget.style.setProperty("--mouse-x", `${((event.clientX - bounds.left) / bounds.width - 0.5) * 18}px`);
            event.currentTarget.style.setProperty("--mouse-y", `${((event.clientY - bounds.top) / bounds.height - 0.5) * 18}px`);
          }}
          onMouseLeave={(event) => {
            event.currentTarget.style.setProperty("--mouse-x", "0px");
            event.currentTarget.style.setProperty("--mouse-y", "0px");
          }}
        >
          <div className="orb orb-a" /><div className="orb orb-b" /><div className="grid-light" />
          <div className="hero-layout shell">
            <div className="hero-content reveal-section">
              <h1 className="hero-enter-1">لكل طموح وجهة،<br />ولكل بداية <em>مسار</em></h1>
              <p className="hero-enter-2">لا تدع تعدد الخيارات يشتت خطواتك، مَسار يحل مشكلة التشتت بتوفير خارطة طريق واضحة ومخصصة تأخذك من الصفر إلى الاحتراف في عالم التقنية.</p>
              <div className="hero-actions hero-enter-3">
                <Button onClick={() => document.getElementById("tracks")?.scrollIntoView({ behavior: "smooth" })}>اكتشف مسارك <span>←</span></Button>
                <Button variant="secondary" onClick={() => document.getElementById("steps")?.scrollIntoView({ behavior: "smooth" })}>كيف نتعلم؟ <span className="play">▶</span></Button>
              </div>
              <div className="hero-highlights hero-enter-4">
                <span><i className="status-green" />مجتمع نشط</span>
                <span><i className="status-blue" />5 مسارات متخصصة</span>
              </div>
            </div>
            <HeroVisual />
          </div>
        </section>

        <section className="section steps-section shell" id="steps">
          <SectionTitle title="٣ خطوات. وبدايتك أوضح." text="رحلة منظمة تنقلك من الحيرة إلى التطبيق العملي بخطوات ثابتة كل يوم." />
          <div className="steps reveal-section stagger-group">
            {[
              ["01", "اكتشف شغفك", "قول لنا بتحب إيه وإيه هدفك، وإزاي بتحب تتعلم عشان نرسم لك البداية الصح."],
              ["02", "اختار مسارك", "استكشف المجالات المقترحة واختار المسار الأنسب لوقتك وطموحك المهني."],
              ["03", "ابدأ رحلة التعلّم", "خريطة شخصية وخطوة واضحة، ومشاريع عملية تصنع لك تقدّماً ملموساً كل يوم."],
            ].map(([num, title, text]) => <article className="step-card motion-reveal" key={num}><div><span>{num}</span><i>✦</i></div><h3>{title}</h3><p>{text}</p></article>)}
          </div>
        </section>
      </div>

      <section className="section about-section shell" id="about">
        <AboutVisual />
        <div className="about-content reveal-section">
          <span className="eyebrow">عن مسار</span>
          <p>في عالم مليء بالمحتوى التعليمي، يصعب اختيار الطريق الصحيح. مَسَار يحل هذه المشكلة بتوفير خارطة طريق واضحة ومخصصة لكل متعلم.</p>
          <ul>
            {["مسارات مهنية موثوقة ومجربة", "دورات منسقة من أفضل المصادر", "تقارير تقدم تفصيلية", "خرائط مهارات تفاعلية", "دعم في كل خطوة من رحلتك"].map((item) => <li key={item}><i>✓</i>{item}</li>)}
          </ul>
        </div>
      </section>

      <section className="section tracks-section" id="tracks">
        <div
          className="shell tracks-shell"
          onMouseMove={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            event.currentTarget.style.setProperty("--track-x", `${event.clientX - bounds.left}px`);
            event.currentTarget.style.setProperty("--track-y", `${event.clientY - bounds.top}px`);
          }}
          onMouseLeave={(event) => {
            event.currentTarget.style.setProperty("--track-x", "50%");
            event.currentTarget.style.setProperty("--track-y", "42%");
          }}
        >
          <div className="tracks-heading reveal-section"><div><span className="eyebrow">المتاحة حالياً</span><h2>المسارات</h2><p>اختر مجالك التقني المفضل وابدأ رحلة احتراف حقيقية.</p></div><button onClick={() => document.getElementById("tracks")?.scrollIntoView({ behavior: "smooth" })}>عرض جميع المسارات ←</button></div>
          <div className="tracks-grid reveal-section stagger-group">
            {tracks.map((track, i) => (
              <article className={`track-card track-${i + 1} motion-reveal`} key={track.title} style={{ "--accent": track.color } as React.CSSProperties}>
                <div className="track-image"><img src={track.image} alt="" /></div>
                <div className="track-body"><h3>{track.ar}</h3><small dir="ltr">{track.title}</small><p>{track.description}</p><button onClick={() => setSelectedTrack(track)}>اعرف المزيد <span>←</span></button></div>
              </article>
            ))}
            <article className="path-card path-card-original">
              <span className="path-card-icon"><img src="/assets/ca5b0.svg" alt="" /></span>
              <div className="path-card-copy">
                <h3>لست متأكداً أي مسار تختار؟</h3>
                <p>أجب على بعض الأسئلة لنحدد لك المسار الذي يناسب شغفك ومهاراتك الحالية.</p>
              </div>
              <span className="group relative inline-flex" title="قريبا" aria-label="قريبا: ابدأ اختبار المسار">
                <Button disabled>ابدأ اختبار المسار</Button>
                <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#10233e] px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">قريبا</span>
              </span>
            </article>
          </div>
        </div>
      </section>

      <section className="section faq-section shell" id="faq">
        <SectionTitle eyebrow="إجابات واضحة" title="الأسئلة الشائعة" />
        <div className="faq-list reveal-section">
          {faqs.map(([question, answer], index) => (
            <article className={faq === index ? "open" : ""} key={question}>
              <button onClick={() => setFaq(faq === index ? -1 : index)}><b>{question}</b><span>{faq === index ? "−" : "+"}</span></button>
              <div><p>{answer}</p></div>
            </article>
          ))}
        </div>
      </section>

      <section className="section testimonials-section shell">
        <SectionTitle eyebrow="من مجتمع مسار" title="قصص بدأت بخطوة" text="آلاف المتعلمين يطورون مهاراتهم كل يوم. هذه بعض تجاربهم." />
        <div className="testimonials reveal-section stagger-group">
          {[
            ["سارة المنصور", "مهندسة جودة برمجيات", "كنت تايهة بين عشرات الكورسات، لكن خريطة المهارات في مسار خلتني أركز على اللي سوق العمل محتاجه فعلاً."],
            ["عمر خالد", "مطور برمجيات", "بعد شهرين فقط قدرت أبني بورتفوليو قوي وأتأهل لشغل في المجال. المجتمع هنا فرق جداً معي."],
            ["مريم سامح", "مصممة منتجات", "أول مرة أحس إن المحتوى العربي معمول بالجودة دي. المسار واضح والتطبيقات عملية فعلاً."],
          ].map(([name, role, quote]) => <article className="motion-reveal" key={name}><span className="quote-mark">”</span><p>“{quote}”</p><footer><div><b>{name}</b><span>{role}</span></div><i>{name[0]}</i><div className="stars">★★★★★</div></footer></article>)}
        </div>
        <div className="testimonial-cta reveal-section"><p>اختر المسار الذي يناسبك وابدأ اليوم، أول ثلاثة دروس متاحة مجاناً.</p><span className="group relative inline-flex" title="قريبا" aria-label="قريبا: ابدأ التعلم مجاناً">
            <Button disabled>ابدأ التعلم مجاناً <span>←</span></Button>
            <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#10233e] px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">قريبا</span>
          </span></div>
      </section>

      <section className="newsletter shell reveal-section" id="contact">
        <div className="newsletter-art" aria-hidden="true"><img src="/assets/5351c.svg" alt="" /></div>
        <div className="newsletter-content">
          <h2>ابقَ على تواصل معنا<br /><em>ليصلك</em> كل جديد من مسار!</h2>
          <form onSubmit={async (event) => {
            event.preventDefault();
            const email = newsletter.trim();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
              setNewsletterError("أدخل بريدًا إلكترونيًا صحيحًا.");
              return;
            }

            setNewsletterError("");
            setSubscribing(true);
            setSubscribed(false);

            try {
              const response = await fetch("https://themasar-masar.hf.space/api/Email/send-message", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  name: "مشترك جديد في النشرة البريدية",
                  email,
                  message: "يرغب صاحب هذا البريد الإلكتروني في متابعة آخر أخبار ومسارات منصة مسار."
                })
              });

              const responseText = await response.text();
              let data: { success?: boolean; message?: string } = {};
              if (responseText) {
                try {
                  data = JSON.parse(responseText) as { success?: boolean; message?: string };
                } catch {
                  throw new Error("استجابة غير صالحة من خدمة إرسال البريد.");
                }
              }

              if (response.ok && data.success) {
                setSubscribed(true);
                setNewsletterError("");
                setNewsletter("");
              } else {
                setNewsletterError(data.message || "حدث خطأ أثناء إرسال طلب الاشتراك. حاول مرة أخرى.");
              }
            } catch (error) {
              setNewsletterError(
                error instanceof Error && error.message
                  ? error.message
                  : "تعذر الاتصال بخدمة إرسال البريد. تحقق من اتصالك وحاول مرة أخرى."
              );
            } finally {
              setSubscribing(false);
            }
          }}>
            <label className={newsletterError ? "newsletter-error" : subscribed ? "newsletter-success" : ""}><span>@</span><input type="email" value={newsletter} onChange={(event) => { setNewsletter(event.target.value); setSubscribed(false); setNewsletterError(""); }} placeholder="بريدك الإلكتروني" aria-label="بريدك الإلكتروني" /><button type="submit" disabled={subscribing}>{subscribing ? <span className="spinner" /> : subscribed ? "تم" : "تأكيد"}</button></label>
            <p className={newsletterError ? "form-feedback error" : subscribed ? "form-feedback success" : ""}>{newsletterError || (subscribed ? "تم اشتراكك بنجاح. نراك في رسالتنا القادمة." : "انضم إلى مجتمع مسار، واستقبل أحدث المسارات التعليمية والفرص والمحتوى الذي يساعدك على تطوير مهاراتك ومواصلة رحلتك.")}</p>
          </form>
        </div>
      </section>
      <Footer />
      {selectedTrack && <TrackModal track={selectedTrack} onClose={() => setSelectedTrack(null)} />}
    </main>
  );
}

function Footer({ simple = false }: { simple?: boolean }) {
  return (
    <footer className={`footer ${simple ? "footer-simple" : ""}`}>
      <div className="shell footer-main">
        <div className="footer-brand"><Logo /><p>منصتك الذكية لاكتشاف المسار المهني وبناء مهاراتك بطريقة منظمة وممتعة.</p><div className="socials"><a>f</a><a>in</a><a>𝕏</a></div></div>
        {!simple && <><div><h4>روابط سريعة</h4><a href="#about">عن مَسَار</a><a href="#steps">كيف نعمل</a><a href="#faq">الأسئلة الشائعة</a></div><div><h4>المسارات</h4><a href="#tracks">تطوير الواجهات</a><a href="#tracks">تطوير الخلفيات</a><a href="#tracks">الذكاء الاصطناعي</a></div><div><h4>تواصل معنا</h4><a href="mailto:info@masar.sa">info@masar.sa</a><a>مصر</a></div></>}
      </div>
      <div className="shell footer-bottom"><span>© 2026 مَسَار. جميع الحقوق محفوظة.</span><div><a>سياسة الخصوصية</a><a>شروط الاستخدام</a><a>ملفات تعريف الارتباط</a></div></div>
    </footer>
  );
}

function QuizHeader({ intro = false }: { intro?: boolean }) {
  return (
    <header className="quiz-header shell">
      <button className="quiz-home" onClick={() => navigate("home")}>العودة للرئيسية <span><img src="/assets/8e464.svg" alt="" style={{ transform: "rotate(180deg)" }} /></span></button>
      <div className="quiz-brand"><small>{intro ? "" : "اكتشف ذاتك، وارسم اتجاهك"}</small>{!intro && <i />}<img src={intro ? "/assets/75970.svg" : "/assets/bb04a.svg"} alt="مسار" /></div>
    </header>
  );
}

function QuizFooter() {
  return (
    <footer className="quiz-footer shell">
      <div><a>سياسة الخصوصية</a><a>شروط الاستخدام</a><a>ملفات تعريف الارتباط</a></div>
      <span>© 2026 مَسَار. جميع الحقوق محفوظة.</span>
    </footer>
  );
}

function QuizSidebar({ current, answers }: { current: number; answers: Record<number, number> }) {
  const answered = Object.keys(answers).length;
  const stageIndex = Math.min(quizStages.length - 1, Math.floor(current / QUESTIONS_PER_STAGE));
  const percent = Math.round((answered / TOTAL_QUIZ_QUESTIONS) * 100);
  return (
    <aside className="quiz-sidebar">
      <span>رحلتك إلى نفسك</span>
      <h2>أربع محطات. اتجاه أوضح.</h2>
      <div className="quiz-overall"><label>التقدّم الكلي <b>{percent}٪</b></label><div><i style={{ width: `${percent}%` }} /></div><small>{answered} من ١٢ سؤالًا مكتملًا</small></div>
      <ol>
        {quizStages.map((stage, index) => {
          const complete = answered >= (index + 1) * QUESTIONS_PER_STAGE;
          const active = index === stageIndex && !complete;
          const count = Math.max(0, Math.min(QUESTIONS_PER_STAGE, answered - index * QUESTIONS_PER_STAGE));
          return (
            <li className={complete ? "complete" : active ? "active" : ""} key={stage.name}>
              <i>{complete ? "✓" : ["١", "٢", "٣", "٤"][index]}</i>
              <div><b>{stage.name}</b><small>{complete ? "اكتملت · ٣ من ٣" : active ? `${count} من ٣ · أنت هنا` : "٣ أسئلة · قريبًا"}</small></div>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

type QuizView = "intro" | "questions" | "transition" | "analysis" | "ready" | "result" | "roadmap";

type RoadmapPhase = {
  title: string;
  description: string;
  duration: string;
  lessons: string[];
};

const roadmapContent: Record<QuizTrack, RoadmapPhase[]> = {
  frontend: [
    { title: "أساسيات الويب", description: "ابنِ قاعدة قوية وافهم كيف تعمل صفحات الويب من الداخل.", duration: "3 أسابيع", lessons: ["كيف يعمل الويب؟", "HTML وبناء الصفحة", "CSS والتصميم المتجاوب", "أساسيات JavaScript"] },
    { title: "واجهات تفاعلية حديثة", description: "حوّل التصميم إلى تجربة سريعة وسهلة الاستخدام.", duration: "4 أسابيع", lessons: ["JavaScript المتقدم", "إدارة البيانات في الواجهة", "React والمكوّنات", "بناء مشروع تفاعلي"] },
    { title: "تجربة المستخدم والأداء", description: "اصنع واجهات احترافية قابلة للوصول وسريعة.", duration: "3 أسابيع", lessons: ["أنظمة التصميم", "الوصولية", "تحسين الأداء", "الاختبارات للواجهات"] },
    { title: "مشروع التخرج والاستعداد للعمل", description: "اجمع مهاراتك في منتج متكامل يضيف قيمة لملفك.", duration: "4 أسابيع", lessons: ["تخطيط المشروع", "بناء المنتج", "النشر والتحسين", "ملف الأعمال والمقابلات"] },
  ],
  backend: [
    { title: "أساسيات البرمجة والخوادم", description: "افهم المنطق الذي يعمل خلف كل منتج رقمي.", duration: "3 أسابيع", lessons: ["كيف يعمل الخادم؟", "أساسيات البرمجة", "Git وسير العمل", "بناء أول API"] },
    { title: "قواعد البيانات وواجهات API", description: "صمّم بيانات منظمة وخدمات يعتمد عليها المنتج.", duration: "4 أسابيع", lessons: ["نمذجة البيانات", "SQL عملي", "REST APIs", "المصادقة والصلاحيات"] },
    { title: "أنظمة قوية وقابلة للتوسع", description: "طوّر خدمات سريعة، آمنة، وقابلة للنمو.", duration: "4 أسابيع", lessons: ["الأمان", "التخزين المؤقت", "الاختبارات", "الأداء والتوسع"] },
    { title: "مشروع التخرج والاستعداد للعمل", description: "ابنِ خدمة حقيقية موثقة وجاهزة للعرض.", duration: "4 أسابيع", lessons: ["تصميم النظام", "تنفيذ المشروع", "النشر والمراقبة", "ملف الأعمال والمقابلات"] },
  ],
  mobile: [
    { title: "أساسيات تطبيقات الموبايل", description: "تعرّف على دورة حياة التطبيق وابنِ أول تجربة تعمل.", duration: "3 أسابيع", lessons: ["عالم تطبيقات الموبايل", "أساسيات اللغة", "واجهات التطبيق", "التنقل بين الشاشات"] },
    { title: "بناء تطبيقات حقيقية", description: "اربط الواجهات بالبيانات والخدمات الخارجية.", duration: "4 أسابيع", lessons: ["إدارة الحالة", "التعامل مع APIs", "التخزين المحلي", "الإشعارات والصلاحيات"] },
    { title: "الجودة وتجربة المستخدم", description: "اصنع تطبيقًا سريعًا ومتوافقًا مع مختلف الأجهزة.", duration: "3 أسابيع", lessons: ["التصميم المتجاوب", "تحسين الأداء", "اختبار التطبيق", "الوصولية"] },
    { title: "الإطلاق والاستعداد للعمل", description: "جهّز تطبيقك للنشر وابنِ ملف أعمال قويًا.", duration: "4 أسابيع", lessons: ["تخطيط المنتج", "مشروع التخرج", "النشر على المتاجر", "ملف الأعمال والمقابلات"] },
  ],
  testing: [
    { title: "أساسيات جودة البرمجيات", description: "افهم عقلية الاختبار وكيف تمنع المشكلات قبل وصولها للمستخدم.", duration: "3 أسابيع", lessons: ["لماذا نختبر؟", "دورة حياة الخطأ", "كتابة حالات الاختبار", "اختبار الويب يدويًا"] },
    { title: "اختبارات احترافية", description: "غطِ السيناريوهات الحقيقية ونظّم عملية الجودة.", duration: "4 أسابيع", lessons: ["اختبار APIs", "اختبار قواعد البيانات", "تقارير الأخطاء", "إدارة خطة الاختبار"] },
    { title: "أتمتة الاختبارات", description: "حوّل الحالات المتكررة إلى اختبارات سريعة وموثوقة.", duration: "4 أسابيع", lessons: ["أساسيات الأتمتة", "اختبارات الواجهة", "اختبارات التكامل", "الاختبار المستمر"] },
    { title: "مشروع التخرج والاستعداد للعمل", description: "طبّق استراتيجية جودة كاملة على منتج حقيقي.", duration: "3 أسابيع", lessons: ["تحليل المنتج", "بناء الخطة", "تنفيذ الأتمتة", "ملف الأعمال والمقابلات"] },
  ],
  ai: [
    { title: "أساسيات البيانات والذكاء الاصطناعي", description: "ابدأ من المفاهيم الأساسية وتعلّم كيف تتحول البيانات إلى قرار.", duration: "4 أسابيع", lessons: ["ما هو الذكاء الاصطناعي؟", "Python للبيانات", "تنظيف البيانات", "التحليل والاستكشاف"] },
    { title: "التعلّم الآلي", description: "درّب نماذج تتنبأ وقيّم نتائجها بصورة صحيحة.", duration: "5 أسابيع", lessons: ["أساسيات النماذج", "التعلّم الموجّه", "قياس الأداء", "تحسين النموذج"] },
    { title: "تطبيقات الذكاء الاصطناعي", description: "استخدم النماذج في حلول عملية قريبة من سوق العمل.", duration: "4 أسابيع", lessons: ["معالجة النصوص", "الرؤية الحاسوبية", "الذكاء التوليدي", "نشر النماذج"] },
    { title: "مشروع التخرج والاستعداد للعمل", description: "حوّل مشكلة حقيقية إلى مشروع بيانات متكامل.", duration: "4 أسابيع", lessons: ["تحديد المشكلة", "بناء خط البيانات", "تطوير الحل", "ملف الأعمال والمقابلات"] },
  ],
};

const analysisTasks = [
  "تحليل اهتماماتك",
  "مطابقة المسارات المهنية",
  "اختيار الدورات",
  "بناء خارطة طريقك",
  "وضع اللمسات الأخيرة",
];

function QuizAnalysis({
  progress,
  ready,
  onShowResult,
  onLater,
}: {
  progress: number;
  ready: boolean;
  onShowResult: () => void;
  onLater: () => void;
}) {
  const activeTask = progress >= 100 ? 5 : progress >= 30 ? 2 : progress >= 20 ? 1 : 0;
  return (
    <section className="quiz-analysis" aria-live="polite">
      <div className="analysis-glow analysis-glow-a" />
      <div className="analysis-glow analysis-glow-b" />
      <div
        className="analysis-panel"
        style={{
          padding: "32px",
          border: "1px solid rgba(182, 204, 247, .16)",
          borderRadius: "28px",
          background: "linear-gradient(145deg, rgba(15, 27, 48, .94), rgba(7, 17, 32, .9))",
          boxShadow: "0 28px 80px rgba(0, 0, 0, .3), inset 0 1px rgba(255, 255, 255, .035)",
        }}
      >
        <header>
          <h1>جارٍ إنشاء خارطة التعلم الشخصية</h1>
          <p>يرجى الانتظار بينما نقوم بإنشاء المسار المثالي لك...</p>
        </header>
        <div className="analysis-tasks">
          {analysisTasks.map((task, index) => {
            const complete = index < activeTask || progress === 100;
            const active = index === activeTask && progress < 100;
            return (
              <div
                className={complete ? "complete" : active ? "active" : ""}
                key={task}
                style={{
                  borderColor: complete ? "rgba(229, 242, 86, .42)" : active ? "rgba(182, 204, 247, .58)" : "rgba(182, 204, 247, .13)",
                  background: complete ? "rgba(229, 242, 86, .075)" : active ? "rgba(182, 204, 247, .09)" : "rgba(8, 20, 38, .72)",
                }}
              >
                <span
                  className="analysis-status"
                  style={{
                    background: complete ? "#e5f256" : active ? "#263a5d" : "#101e35",
                    color: complete ? "#0b111e" : "#b6ccf7",                  }}
                >{complete ? "✓" : active ? <i /> : "·"}</span>
                <b>{task}</b>
                <small style={{ color: complete ? "#e5f256" : active ? "#b6ccf7" : "#7183a3" }}>{complete ? "اكتمل" : active ? "جارٍ التحليل" : "في الانتظار"}</small>
              </div>
            );
          })}
        </div>
        <div className="analysis-progress">
          <div style={{ background: "rgba(182, 204, 247, .12)" }}><i style={{ width: `${progress}%`, background: "linear-gradient(90deg, #b6ccf7, #e5f256)" }} /></div>
          <span style={{ color: "#e5f256" }}>{progress}٪ مكتمل</span>
        </div>
        {ready && (
          <div className="analysis-actions">
            <button onClick={onShowResult}>عرض مسارك <img src="/assets/b220c.svg" alt="" /></button>
            <button onClick={onLater}>لاحقًا</button>
          </div>
        )}
      </div>
    </section>
  );
}

function RoadmapDashboard({
  trackKey,
  track,
  onBack,
}: {
  trackKey: QuizTrack;
  track: (typeof tracks)[number];
  onBack: () => void;
}) {
  const { profile } = useContext(AccountContext);
  const phases = roadmapContent[trackKey];
  const [openPhase, setOpenPhase] = useState(0);
  const [premiumNotice, setPremiumNotice] = useState(false);
  const [startedLesson, setStartedLesson] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const freeLessons = 1;
  const completedLessons = Math.max(0, startedLesson - 1);
  const currentLessonNumber = startedLesson || 1;
  const showPremium = () => setPremiumNotice(true);

  return (
    <main className={`roadmap-dashboard ${sidebarCollapsed ? "sidebar-collapsed" : ""}`} style={{ "--roadmap-accent": track.color } as React.CSSProperties}>
      <aside className="roadmap-sidebar">
        <div className="roadmap-logo"><img src="/assets/65aa4.svg" alt="شعار مَسَار" /></div>
        <nav aria-label="لوحة المتعلم">
          <button onClick={onBack}><img src="/assets/819b9.svg" alt="" /><span>لوحة التحكم</span></button>
          <button className="active"><img src="/assets/5dbe9.svg" alt="" /><span>خارطة الطريق</span></button>
          <button><img src="/assets/8a9df.svg" alt="" /><span>المهام والمشاريع</span></button>
          <button><img src="/assets/97c90.svg" alt="" /><span>جدول التعلّم</span></button>
          <button><img src="/assets/f6956.svg" alt="" /><span>تقدّمي</span></button>
          <button><img src="/assets/93d11.svg" alt="" /><span>الإعدادات</span></button>
        </nav>
        <div className="roadmap-user-card">
          {profile ? <Avatar profile={profile} /> : <img src="/assets/f3b6f.png" alt="" />}
          <div><b className="block truncate">{profile ? `${profile.firstName} ${profile.lastName}` : "متعلّم مَسَار"}</b><small>الخطة المجانية</small></div>
        </div>
      </aside>

      <section className="roadmap-content">
        <header className="roadmap-topbar" style={{ justifyContent: "space-between" }}>
          <div className="roadmap-top-primary">
            {profile ? <div className="flex min-w-0 items-center gap-2.5 text-sm"><Avatar profile={profile} /><span className="max-w-36 truncate">أهلًا {profile.firstName}</span></div> : <div className="roadmap-top-profile"><img src="/assets/f3b6f.png" alt="" /><span>متعلّم مَسَار</span></div>}
            <button className="roadmap-sidebar-toggle" onClick={() => setSidebarCollapsed((collapsed) => !collapsed)} aria-label={sidebarCollapsed ? "إظهار القائمة الجانبية" : "إخفاء القائمة الجانبية"} aria-expanded={!sidebarCollapsed}>
              <i /><i /><i />
            </button>
          </div>
          <div className="roadmap-top-actions">
            <button className="roadmap-notification" aria-label="الإشعارات"><img src="/assets/bd57e.svg" alt="" /><i /></button>
            <button className="roadmap-home-link" onClick={() => navigate("home")}>العودة للرئيسية <span>←</span></button>
          </div>
        </header>

        <div className="roadmap-page-body">
          <section className="roadmap-course-card">
            <div className="roadmap-course-info">
              <span>مسارك الحالي</span>
              <h2>{track.ar}</h2>
              <p>{track.description}</p>
            </div>
          </section>

          <div className="roadmap-workspace">
            <section className="roadmap-main" id="roadmap-phases">
              <div className="roadmap-section-heading">
                <h2>مراحل المسار</h2>
              </div>
              <div className="roadmap-phases">
                {phases.map((phase, phaseIndex) => {
                  const open = openPhase === phaseIndex;
                  const phaseLocked = phaseIndex > 0;
                  const phaseStart = phaseIndex * phase.lessons.length + 1;
                  const phaseEnd = phaseStart + phase.lessons.length - 1;
                  const phaseComplete = completedLessons >= phaseEnd;
                  const phaseCurrent = currentLessonNumber >= phaseStart && currentLessonNumber <= phaseEnd;
                  const phaseState = phaseComplete ? "completed" : phaseCurrent ? "current" : phaseLocked ? "locked" : "upcoming";
                  return (
                    <article className={`roadmap-phase ${open ? "open" : ""} ${phaseState}`} key={phase.title}>
                      <button className="roadmap-phase-toggle" onClick={() => setOpenPhase(open ? -1 : phaseIndex)} aria-expanded={open}>
                        <span className="roadmap-phase-number">{String(phaseIndex + 1).padStart(2, "0")}</span>
                        <div><span>{phaseComplete ? "مرحلة مكتملة" : phaseCurrent ? "المرحلة الحالية" : phaseLocked ? "مرحلة مقفلة" : "مرحلة قادمة"}</span><h3>{phase.title}</h3><p>{phase.description}</p></div>
                        <small><span>{phase.duration}</span><b>{phase.lessons.length} دروس</b></small>
                        <i>{open ? "−" : "+"}</i>
                      </button>
                      <div className="roadmap-lessons">
                        <div>
                          {phase.lessons.map((lesson, lessonIndex) => {
                            const locked = phaseLocked || lessonIndex >= freeLessons;
                            const lessonNumber = phaseIndex * 4 + lessonIndex + 1;
                            const completed = lessonNumber <= completedLessons;
                            const current = lessonNumber === currentLessonNumber && !locked;
                            const lessonState = completed ? "completed" : current ? "current" : locked ? "locked" : "upcoming";
                            return (
                              <button
                                id={`roadmap-lesson-${lessonNumber}`}
                                className={`roadmap-lesson ${lessonState}`}
                                key={lesson}
                                onClick={() => locked ? showPremium() : setStartedLesson((activeLesson) => activeLesson === lessonNumber ? Math.min(freeLessons, lessonNumber + 1) : lessonNumber)}
                              >
                                <span className="roadmap-lesson-state">{locked ? <i className="roadmap-lock" /> : completed ? "✓" : lessonIndex + 1}</span>
                                <div><b>{lesson}</b><small><span>درس</span><span>٢٠ دقيقة</span><span>{locked ? "متاح مع مَسَار بلس" : completed ? "مكتمل" : current ? "خطوتك التالية" : "قادم"}</span></small></div>
                                <span className="roadmap-lesson-action">{locked ? "معاينة" : completed ? "مراجعة" : current ? (startedLesson ? "متابعة" : "ابدأ الآن") : "ابدأ الدرس"}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

          </div>
        </div>
      </section>

      {premiumNotice && (
        <div className="roadmap-premium-backdrop" role="presentation" onMouseDown={() => setPremiumNotice(false)}>
          <section className="roadmap-premium-modal" role="dialog" aria-modal="true" aria-labelledby="premium-title" onMouseDown={(event) => event.stopPropagation()}>
            <button className="premium-close" onClick={() => setPremiumNotice(false)} aria-label="إغلاق">×</button>
            <span className="premium-mark"><i className="roadmap-lock" /></span>
            <small>مَسَار بلس</small>
            <h2 id="premium-title">خطوتك التالية جاهزة</h2>
            <p>اشترك في مَسَار بلس لفتح جميع مراحل المسار، المشاريع العملية، ومجتمع المتعلمين كاملًا.</p>
            <ul><li>كل دروس المسار</li><li>مشاريع تطبيقية</li><li>متابعة تقدّم كاملة</li></ul>
            <Button onClick={() => setPremiumNotice(false)}>اشترك في مَسَار بلس</Button>
            <button onClick={() => setPremiumNotice(false)}>أكمل المحتوى المجاني الآن</button>
          </section>
        </div>
      )}
    </main>
  );
}

function PathQuiz({ onRequestAccount }: { onRequestAccount: (onComplete: () => void) => void }) {
  const { profile } = useContext(AccountContext);
  const questions = quizStages.flatMap((stage) => stage.questions);
  const [view, setView] = useState<QuizView>("intro");
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [message, setMessage] = useState("");
  const [analysisProgress, setAnalysisProgress] = useState(10);
  const question = questions[current];
  const stageIndex = Math.min(quizStages.length - 1, Math.floor(current / QUESTIONS_PER_STAGE));
  const selected = answers[current];
  const answered = Object.keys(answers).length;
  const score = (Object.entries(answers) as [string, number][]).reduce<Record<QuizTrack, number>>((total, [questionIndex, optionIndex]) => {
    const track = questions[Number(questionIndex)].options[optionIndex]?.track;
    if (track) total[track] += 1;
    return total;
  }, { frontend: 0, backend: 0, mobile: 0, testing: 0, ai: 0 });
  const ranking = (Object.keys(score) as QuizTrack[]).sort((a, b) => score[b] - score[a]);
  const resultKey = ranking[0];
  const resultTrack = tracks[quizTrackMeta[resultKey].index];

  useEffect(() => {
    if (view !== "questions") return;
    const onKey = (event: KeyboardEvent) => {
      if (["1", "2", "3", "4"].includes(event.key)) {
        setAnswers((previous) => ({ ...previous, [current]: Number(event.key) - 1 }));
        setMessage("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, view]);

  useEffect(() => {
    if (view !== "analysis") return;
    setAnalysisProgress(10);
    const timers = [
      window.setTimeout(() => setAnalysisProgress(20), 1000),
      window.setTimeout(() => setAnalysisProgress(30), 2100),
      window.setTimeout(() => setAnalysisProgress(100), 3200),
      window.setTimeout(() => setView("ready"), 4300),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [view]);

  const next = () => {
    if (selected === undefined) return setMessage("اختر الإجابة الأقرب لك قبل المتابعة.");
    setMessage("");
    if (current === questions.length - 1) return setView("analysis");
    if ((current + 1) % QUESTIONS_PER_STAGE === 0) return setView("transition");
    setCurrent((value) => value + 1);
  };
  const previous = () => {
    setMessage("");
    if (!current) return setView("intro");
    setCurrent((value) => value - 1);
  };
  const continueStage = () => {
    setCurrent((stageIndex + 1) * QUESTIONS_PER_STAGE);
    setView("questions");
  };
  const restart = () => {
    setAnswers({});
    setCurrent(0);
    setMessage("");
    setView("intro");
  };
  if (view === "roadmap") return <RoadmapDashboard trackKey={resultKey} track={resultTrack} onBack={() => setView("result")} />;

  if (view === "analysis" || view === "ready") {
    return (
      <main className="quiz-analysis-page">
        <QuizAnalysis
          progress={view === "analysis" ? analysisProgress : 100}
          ready={view !== "analysis"}
          onShowResult={() => profile ? setView("result") : onRequestAccount(() => setView("result"))}
          onLater={() => navigate("home")}
        />
      </main>
    );
  }

  return (
    <main className="quiz-page">
      <QuizHeader intro={view === "intro"} />
      {view === "intro" && (
        <section className="quiz-intro shell">
          <div className="quiz-intro-panel">
            <img className="quiz-doodle doodle-a" src="/assets/2eef7.svg" alt="" />
            <img className="quiz-doodle doodle-b" src="/assets/32c17.svg" alt="" />
            <img className="quiz-doodle doodle-c" src="/assets/ec0a3.svg" alt="" />
            <div className="quiz-intro-content">
              <h1>أنت لا تخوض اختبارًا، أنت تكتشف <em>مسارك</em>!</h1>
              <p>تعرّف على شخصيتك واهتماماتك وطريقتك في التعلّم،<br />لنقرّبك من مسارات مهنية تشبهك فعلًا.</p>
              <div className="quiz-facts"><article><strong>١٢</strong><b>سؤالًا عنك</b><small>أسئلة قصيرة ومواقف من الحياة</small></article><article><strong>٤</strong><b>محطات للاكتشاف</b><small>من شخصيتك إلى أهدافك</small></article></div>
              <Button onClick={() => setView("questions")}>اكتشف مسارك</Button>
            </div>
          </div>
        </section>
      )}
      {view === "questions" && (
        <section className="quiz-workspace shell">
          <div className="quiz-main">
            <div className="quiz-progress-meta"><span>{Math.round((answered / TOTAL_QUIZ_QUESTIONS) * 100)}٪ مكتمل</span><b>{quizStages[stageIndex].eyebrow} / {quizStages[stageIndex].name}</b><small>السؤال {current + 1} من ١٢</small></div>
            <div className="quiz-progress"><i style={{ width: `${((current + 1) / TOTAL_QUIZ_QUESTIONS) * 100}%` }} /></div>
            <div className="quiz-question" key={current}>
              <h1>{question.prompt}</h1>
              <p>{question.hint}</p>
              <div className="quiz-options">
                {question.options.map((option, index) => (
                  <button className={selected === index ? "selected" : ""} onClick={() => { setAnswers({ ...answers, [current]: index }); setMessage(""); }} key={option.label}>
                    <i>{selected === index ? "●" : "○"}</i><span><b>{option.label}</b><small>{option.detail}</small></span><kbd>{index + 1}</kbd>
                  </button>
                ))}
              </div>
            </div>
            <div className="quiz-navigation">
              <button onClick={previous}><img src="/assets/ace84.svg" alt="" style={{ transform: "rotate(180deg)" }} /> السابق</button>
              <Button onClick={next}>التالي <img src="/assets/5512e.svg" alt="" /></Button>
              {message && <span role="alert">{message}</span>}
            </div>
          </div>
          <QuizSidebar current={current} answers={answers} />
        </section>
      )}
      {view === "transition" && (
        <section className="quiz-workspace quiz-transition shell">
          <div className="quiz-stage-summary">
            <div className="quiz-summary-heading"><div><strong>{(stageIndex + 1) * 25}٪</strong><small>من رحلتك اكتمل</small></div><div><h1>{stageIndex === 0 ? "أول ملامحك بدأت تتّضح." : stageIndex === 1 ? "اهتماماتك ترسم اتجاهًا أوضح." : "طريقة تعلّمك أصبحت واضحة."}</h1><p>ثلاث إجابات قرّبتك خطوة من فهم نفسك.<br />{quizStages[stageIndex + 1].intro}</p></div></div>
            <article className="quiz-next-preview"><span>التالي / {quizStages[stageIndex + 1].eyebrow}</span><h2>{quizStages[stageIndex].nextTitle}</h2><p>{quizStages[stageIndex + 1].intro}</p></article>
            <div className="quiz-summary-actions"><Button onClick={continueStage}>{stageIndex === 0 ? "اكتشف اهتماماتك" : stageIndex === 1 ? "اكتشف أسلوب تعلّمك" : "حدّد أهدافك"} <img src="/assets/5512e.svg" alt="" /></Button><button onClick={() => { setCurrent((stageIndex + 1) * QUESTIONS_PER_STAGE - 1); setView("questions"); }}><span>→</span> المحطة السابقة</button></div>
          </div>
          <QuizSidebar current={(stageIndex + 1) * QUESTIONS_PER_STAGE} answers={answers} />
        </section>
      )}
      {view === "result" && (
        <section className="quiz-result shell">
          <div className="quiz-result-card">
            <div className="quiz-result-image" style={{ "--result-accent": resultTrack.color } as React.CSSProperties}><img src={resultTrack.image} alt="" /><span>توصيتك الأقرب</span></div>
            <div className="quiz-result-content">
              <span>اكتملت رحلتك · ١٢ من ١٢</span>
              <h1>مسارك الأقرب هو<br /><em>{resultTrack.ar}</em></h1>
              <p>{quizTrackMeta[resultKey].reason}</p>
              <div className="quiz-strengths">{quizTrackMeta[resultKey].strengths.map((strength) => <i key={strength}>✓ {strength}</i>)}</div>
              <div className="quiz-result-actions"><Button onClick={() => setView("roadmap")}>اعرض خارطة الطريق</Button><button onClick={restart}>أعد الاختبار</button></div>
              <small>النتيجة إرشادية ومبنية على إجاباتك. يمكنك دائمًا استكشاف بقية المسارات.</small>
            </div>
          </div>
          <div className="quiz-result-ranking"><h2>ميولك عبر المسارات</h2>{ranking.map((key) => { const item = tracks[quizTrackMeta[key].index]; return <div key={key}><span>{item.ar}</span><i><b style={{ width: `${Math.max(8, (score[key] / Math.max(1, score[resultKey])) * 100)}%`, background: item.color }} /></i><strong>{score[key]}</strong></div>; })}</div>
        </section>
      )}
      <QuizFooter />
    </main>
  );
}

const authPanel = "rounded-2xl border border-[#34425b] bg-[#11192b] text-[#f8fafc] shadow-[0_24px_90px_#020510a8]";
const authPrimary = `inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#ecf665] px-4 py-2 text-center text-sm font-bold text-[#111426] hover:bg-[#f5ff8e] ${focusRing}`;
const authLink = `inline-flex min-h-11 items-center rounded-md text-sm font-bold text-[#a9ccff] hover:underline ${focusRing}`;
const authCopy: Record<AuthStep, [string, string]> = {
  login: ["مرحبًا بعودتك", "أكمل رحلتك من حيث توقفت."],
  register: ["أنشئ حسابك", "ابدأ رحلتك مع مَسَار باستخدام بريدك الإلكتروني."],
  verify: ["تحقّق من بريدك الإلكتروني", "أرسلنا رسالة تأكيد إلى بريدك. افتح صندوق الوارد واضغط على رابط التأكيد لتفعيل حسابك."],
  verified: ["تم تأكيد بريدك الإلكتروني", "أصبح حسابك جاهزًا. يمكنك الآن الانتقال إلى تسجيل الدخول."],
  complete: ["أكمل بياناتك", "تم تأكيد بريدك الإلكتروني بنجاح. أدخل بياناتك الأساسية لإنشاء ملفك الشخصي في مَسَار."],
  forgot: ["نسيت كلمة المرور؟", "أدخل بريدك ثم تابع إلى إعادة التعيين التجريبية. لن يُرسل بريد حقيقي."],
  reset: ["تعيين كلمة مرور جديدة", "اختر كلمة مرور تجريبية وأكّدها للمتابعة."],
  "success-reset": ["اكتملت محاكاة إعادة التعيين", "لم تُحفظ أو تُغيّر أي كلمة مرور فعلية."],
};

function AuthInput({ label, error, ...input }: React.ComponentProps<"input"> & { label: string; error?: string }) {
  const id = useId();
  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className="text-sm font-bold">{label}</label>
      <input {...input} id={id} required aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}
        className={`min-h-11 w-full min-w-0 rounded-xl border bg-[#1b2438] px-3.5 py-2 text-sm text-white scheme-dark placeholder:text-[#a7b3c8] ${error ? "border-[#ff9d9a]" : "border-[#556580]"} ${focusRing}`} />
      {error && <span id={`${id}-error`} className="text-sm text-[#ffaaa6]" role="alert">{error}</span>}
    </div>
  );
}

function AuthDialog({ children, onDismiss }: { children: React.ReactNode; onDismiss: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    dialog.showModal();
    root.style.overflow = "hidden";
    return () => {
      dialog.close();
      root.style.overflow = overflow;
    };
  }, []);
  return (
    <dialog ref={ref} dir="rtl" aria-labelledby="auth-title" aria-describedby="auth-description"
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onDismiss(); }}
      className={`fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[416px] overflow-y-auto overscroll-contain p-0 bg-[#11192b] text-[#f8fafc] shadow-[0_24px_90px_#020510a8] backdrop:bg-[#020613ad] backdrop:backdrop-blur-[5px] ${authPanel}`}>
      <div className="relative px-5 pt-6 pb-5 sm:px-7 sm:pt-7">
        <button onClick={onDismiss} aria-label="إغلاق النافذة" className={`absolute top-4 left-4 grid size-11 place-items-center rounded-full bg-[#26324b] text-xl hover:bg-[#344769] ${focusRing}`}>×</button>
        {children}
      </div>
    </dialog>
  );
}

function AuthFlow({ step, setStep, onDismiss, rememberedEmail, verifiedEmail, onLogin, onRegister, onResendVerification, onComplete }: {
  step: AuthStep; setStep: (step: AuthStep) => void; onDismiss: () => void; rememberedEmail: string; verifiedEmail: string;
  onLogin: (email: string, password: string, remember: boolean) => Promise<{ error?: string }>;
  onRegister: (email: string, password: string) => Promise<{ error?: string }>;
  onResendVerification: (email: string) => Promise<{ error?: string }>;
  onComplete: (profile: Profile) => Promise<{ error?: string }>;
}) {
  const [email, setEmail] = useState(step === "login" ? rememberedEmail : "");
  const [remember, setRemember] = useState(Boolean(rememberedEmail));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const registrationStep = ["register", "verify", "complete"].indexOf(step);
  const today = new Date();
  const maxDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const transition = (next: AuthStep) => { setErrors({}); setNotice(""); setStep(next); };

  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    if (step === "complete") window.scrollTo({ top: 0, behavior: "instant" });
    if ((step === "verified" || step === "complete") && verifiedEmail) setEmail(verifiedEmail);
  }, [step, verifiedEmail]);

  const resendVerification = async () => {
    setNotice("");
    setIsSubmitting(true);
    try {
      const result = await onResendVerification(email.trim().toLowerCase());
      setNotice(result.error ?? "تم إرسال رسالة تأكيد جديدة. راجع بريدك الإلكتروني.");
    } catch {
      setNotice("تعذر إعادة إرسال الرسالة الآن. حاول مرة أخرى.");
    } finally {
      setIsSubmitting(false);
    }  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "");
    const next: Record<string, string> = {};
    const address = email.trim().toLowerCase();
    if (["login", "register", "forgot"].includes(step) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) next.email = "أدخل بريدًا إلكترونيًا صحيحًا.";
    if (["login", "register", "reset"].includes(step) && value("password").length < 8) next.password = "استخدم ٨ أحرف على الأقل.";
    if (["register", "reset"].includes(step) && (!value("confirm") || value("password") !== value("confirm"))) next.confirm = "أعد إدخال كلمة المرور نفسها.";
    const firstName = value("firstName").trim();
    const lastName = value("lastName").trim();
    const birthDate = value("birthDate");
    if (step === "complete") {
      if (!firstName) next.firstName = "أدخل اسمك الأول.";
      if (!lastName) next.lastName = "أدخل اسمك الأخير.";
      if (birthDate && (birthDate < "1900-01-01" || birthDate > maxDate)) next.birthDate = "أدخل تاريخ ميلاد صحيحًا لا يتجاوز اليوم.";
    }
    setErrors(next);
    const firstError = Object.keys(next)[0];
    if (firstError) { event.currentTarget.querySelector<HTMLInputElement>(`[name="${firstError}"]`)?.focus(); return; }
    if (step === "login") {
      setIsSubmitting(true);
      try {
        const result = await onLogin(address, value("password"), remember);
        if (result.error) setErrors({ form: result.error });
      } catch {
        setErrors({ form: "تعذر تسجيل الدخول الآن. حاول مرة أخرى." });
      } finally {
        setIsSubmitting(false);
      }
      return;
    }
    if (step === "register") {
      setIsSubmitting(true);
      try {
        const result = await onRegister(address, value("password"));
        if (result.error) { setErrors({ form: result.error }); return; }
        setEmail(address);
        transition("verify");
      } catch {
        setErrors({ form: "تعذر إنشاء الحساب بسبب مشكلة في الاتصال. حاول مرة أخرى." });
      } finally {
        setIsSubmitting(false);
      }
      return;
    }
    if (step === "forgot") transition("reset");
    if (step === "reset") transition("success-reset");
    if (step === "complete") {
      setIsSubmitting(true);
      try {
        const result = await onComplete({ email: verifiedEmail || address, firstName, lastName, birthDate });
        if (result.error) setErrors({ form: result.error });
      } catch {
        setErrors({ form: "تعذر حفظ بياناتك الآن. حاول مرة أخرى." });
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const fields = [
    { name: "email", label: "البريد الإلكتروني", type: "email", placeholder: "name@example.com", autoComplete: "email", dir: "ltr", value: email, onChange: (event: React.ChangeEvent<HTMLInputElement>) => setEmail(event.target.value) },
    { name: "password", label: step === "reset" ? "كلمة المرور الجديدة" : "كلمة المرور", type: "password", placeholder: "••••••••", autoComplete: step === "login" ? "current-password" : "new-password", dir: "ltr" },
    { name: "confirm", label: "تأكيد كلمة المرور", type: "password", placeholder: "••••••••", autoComplete: "new-password", dir: "ltr" },
  ];
  const headingProps = { id: "auth-title", tabIndex: -1, ref: title, className: "text-xl leading-snug font-bold text-[#f8fafc]" };
  const content = (
    <>
      <header className={`mb-5 ${step !== "complete" ? "pl-12" : ""}`}>
        {registrationStep >= 0 && <p className="mb-2 text-sm font-bold text-[#ecf665]">الخطوة {["١", "٢", "٣"][registrationStep]} من ٣</p>}
        {step === "complete" ? <h1 {...headingProps}>{authCopy[step][0]}</h1> : <h2 {...headingProps}>{authCopy[step][0]}</h2>}
        <p id="auth-description" className="mt-1.5 text-sm leading-relaxed text-[#bdc9dc]">{authCopy[step][1]}</p>
      </header>
      {registrationStep >= 0 && (
        <ol aria-label="خطوات إنشاء الحساب" className="mb-5 grid grid-cols-3 gap-2">
          {["الحساب", "التحقّق", "البيانات"].map((label, index) => (
            <li key={label} aria-current={index === registrationStep ? "step" : undefined} className={`border-t-2 pt-2 text-center text-sm ${index === registrationStep ? "border-[#ecf665] font-bold text-[#ecf665]" : index < registrationStep ? "border-[#7fb8f4] text-[#d4e7ff]" : "border-[#465571] text-[#bdc9dc]"}`}>{label}</li>
          ))}
        </ol>
      )}
      {step === "verified" ? (
        <div className="grid gap-3">
          <div className="rounded-xl border border-[#40516d] bg-[#1b2438] p-4 text-sm leading-relaxed text-[#d6e7ff]" role="status">
            تم تفعيل الحساب بنجاح للبريد <bdi className="break-all font-bold text-white">{verifiedEmail || email}</bdi>.
          </div>
          <button type="button" className={authPrimary} onClick={() => transition("complete")}>استكمال بيانات الحساب</button>
        </div>
      ) : step === "verify" ? (
        <div className="grid gap-3">
          <div className="grid gap-3 rounded-xl border border-[#40516d] bg-[#1b2438] p-4 text-sm">
            <div className="flex items-center gap-2 font-bold text-[#d6e7ff]">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7 8 6 8-6" /></svg>
              رسالة تأكيد البريد الإلكتروني
            </div>
            <p className="text-[#bdc9dc]">أرسلنا رابط التأكيد إلى: <bdi className="break-all text-white">{email}</bdi></p>
          </div>
          <p className="text-sm leading-relaxed text-[#bdc9dc]">افتح الرسالة واضغط على رابط التأكيد. لو لم تجدها، راجع Spam أو Junk.</p>
          {notice && <p className="text-sm text-[#d6e7ff]" role="status">{notice}</p>}
          <button type="button" className={authPrimary} onClick={resendVerification} disabled={isSubmitting}>{isSubmitting ? "جارٍ الإرسال..." : "إعادة إرسال رسالة التأكيد"}</button>
          <button type="button" className={`${authLink} justify-self-center`} onClick={() => transition("register")}>تعديل البريد الإلكتروني</button>
        </div>
      ) : step === "success-reset" ? (
        <button type="button" className={authPrimary} onClick={() => transition("login")}>العودة لتسجيل الدخول</button>
      ) : (
        <form key={step} onSubmit={submit} noValidate className="grid gap-3.5">
          {step === "complete" ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <AuthInput name="firstName" label="الاسم الأول" autoComplete="given-name" maxLength={40} error={errors.firstName} />
                <AuthInput name="lastName" label="الاسم الأخير" autoComplete="family-name" maxLength={40} error={errors.lastName} />
              </div>
              <AuthInput name="birthDate" type="date" label="تاريخ الميلاد" min="1900-01-01" max={maxDate} autoComplete="bday" error={errors.birthDate} />
            </>
          ) : fields.filter(({ name }) => step === "register" || (step === "login" && name !== "confirm") || (step === "forgot" && name === "email") || (step === "reset" && name !== "email")).map(({ name, ...field }) => (
            <AuthInput key={name} name={name} {...field} error={errors[name]} />
          ))}
          {step === "login" && (
            <div className="flex flex-wrap items-center justify-between gap-x-2">
              <button type="button" className={authLink} onClick={() => transition("forgot")}>نسيت كلمة المرور؟</button>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-[#d4deee]">
                <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} className={`size-4 accent-[#ecf665] ${focusRing}`} title="تذكّر البريد في المعاينة الحالية" /> تذكّرني
              </label>
            </div>
          )}
          {errors.form && <p className="text-sm text-[#ffaaa6]" role="alert">{errors.form}</p>}
          <button type="submit" className={authPrimary} disabled={isSubmitting}>{isSubmitting ? (step === "complete" ? "جارٍ حفظ البيانات..." : step === "login" ? "جارٍ تسجيل الدخول..." : "جارٍ إنشاء الحساب...") : step === "login" ? "تسجيل الدخول" : step === "register" ? "إنشاء الحساب وإرسال رسالة التأكيد" : step === "complete" ? "حفظ البيانات والمتابعة" : step === "forgot" ? "متابعة إلى إعادة التعيين" : "تأكيد كلمة المرور الجديدة"}</button>
          {(step === "login" || step === "register") && (
            <p className="text-center text-sm text-[#d4deee]">
              {step === "login" ? "ليس لديك حساب؟ " : "لديك حساب بالفعل؟ "}
              <button type="button" className={authLink} onClick={() => transition(step === "login" ? "register" : "login")}>{step === "login" ? "أنشئ حسابك مجانًا" : "سجّل الدخول"}</button>
            </p>
          )}
          {(step === "forgot" || step === "complete") && <button type="button" className={`${authLink} justify-self-center`} onClick={() => transition(step === "forgot" ? "login" : "verify")}>{step === "forgot" ? "العودة لتسجيل الدخول" : "العودة إلى رسالة التحقّق"}</button>}
        </form>
      )}
    </>
  );

  return <AuthDialog onDismiss={onDismiss}>{content}</AuthDialog>;
}

export default function App() {
  const [page, setPage] = useState<Page>("home");
  const [step, setStep] = useState<AuthStep | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [rememberedEmail, setRememberedEmail] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const afterAuth = useRef<(() => void) | null>(null);
  const origin = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const verificationRedirect = new URLSearchParams(window.location.search).get("verified") === "1";
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (verificationRedirect && session?.user.email_confirmed_at) {
        setVerifiedEmail(session.user.email ?? "");
        setStep("complete");
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const openAuth = (next: "login" | "register", onComplete?: () => void) => {
    origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    afterAuth.current = onComplete ?? null;
    setStep(next);
  };
  const restoreFocus = (fallback: string) => {
    requestAnimationFrame(() => {
      if (origin.current?.isConnected && origin.current.getClientRects().length) origin.current.focus({ preventScroll: true });
      else document.querySelector<HTMLElement>(fallback)?.focus({ preventScroll: true });
      origin.current = null;
    });
  };
  const dismiss = () => { afterAuth.current = null; setStep(null); restoreFocus(".site-header .menu"); };
  const finish = (next: Profile) => {
    const continuation = afterAuth.current;
    afterAuth.current = null;
    setProfile(next);
    setStep(null);
    if (continuation) {
      continuation();
      window.scrollTo({ top: 0, behavior: "instant" });
    } else {
      restoreFocus('.site-header button[aria-label="تسجيل الخروج"]');
    }
  };
  navigate = (next) => {
    if (next === "login" || next === "register") {
      if (next === "register" && profile) { setPage("quiz"); window.scrollTo({ top: 0, behavior: "instant" }); }
      else openAuth(next);
      return;
    }
    setPage(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  return (
    <AccountContext.Provider value={{ profile, signOut: () => setProfile(null) }}>
      <div>{page === "quiz" ? <PathQuiz onRequestAccount={(done) => openAuth("register", done)} /> : <Home />}</div>
      {step && <AuthFlow step={step} setStep={setStep} onDismiss={dismiss} rememberedEmail={rememberedEmail} verifiedEmail={verifiedEmail}
        onRegister={async (email, password) => {
          if (!supabase) return { error: "إعدادات Supabase غير مكتملة. أضف VITE_SUPABASE_URL وVITE_SUPABASE_ANON_KEY إلى ملف .env.local." };
          const { error } = await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: `${window.location.origin}/?verified=1` },
          });
          return error ? { error: error.message } : {};
        }}
        onResendVerification={async (email) => {
          if (!supabase) return { error: "إعدادات Supabase غير مكتملة." };
          const { error } = await supabase.auth.resend({
            type: "signup",
            email,
            options: { emailRedirectTo: `${window.location.origin}/?verified=1` },
          });
          return error ? { error: error.message } : {};
        }}
        onLogin={async (email, password, remember) => {
          if (!supabase) {
            return { error: "إعدادات Supabase غير مكتملة. أضف VITE_SUPABASE_URL وVITE_SUPABASE_ANON_KEY إلى ملف .env.local." };
          }

          const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
          });

          if (error) {
            if (error.message.toLowerCase().includes("invalid login credentials")) {
              return { error: "البريد الإلكتروني أو كلمة المرور غير صحيحة." };
            }
            if (error.message.toLowerCase().includes("email not confirmed")) {
              return { error: "يجب تأكيد بريدك الإلكتروني أولًا قبل تسجيل الدخول." };
            }
            return { error: "تعذر تسجيل الدخول. راجع بياناتك وحاول مرة أخرى." };
          }

          if (!data.session) {
            return { error: "لم نتمكن من إنشاء جلسة تسجيل الدخول. حاول مرة أخرى." };
          }

          try {
            const response = await fetch(
              "https://masartest.runasp.net/api/identity/profile",
              {
                method: "GET",
                headers: {
                  Accept: "application/json",
                  Authorization: `Bearer ${data.session.access_token}`,
                },
              }
            );

            if (!response.ok) {
              const responseText = await response.text();
              let message = "تعذر تحميل بيانات ملفك الشخصي.";
              if (responseText) {
                try {
                  const problem = JSON.parse(responseText) as { detail?: string; title?: string };
                  message = problem.detail || problem.title || message;
                } catch {
                  // Keep the user-facing fallback for non-JSON responses.
                }
              }

              if (response.status === 401) {
                message = "تعذر التحقق من جلسة تسجيل الدخول. حاول مرة أخرى.";
              } else if (response.status === 404) {
                message = "تم تسجيل الدخول، لكن لم يتم العثور على ملفك الشخصي. تواصل مع الدعم لاستكمال بيانات الحساب.";
              }

              return { error: message };
            }

            const userProfile = await response.json() as {
              userProfileId: string;
              firstName: string;
              lastName: string;
              dateOfBirth: string | null;
            };

            if (
              typeof userProfile.firstName !== "string" ||
              typeof userProfile.lastName !== "string"
            ) {
              return { error: "استجابة بيانات الملف الشخصي من الخادم غير صالحة." };
            }

            const nextProfile: Profile = {
              email: data.user.email ?? email,
              firstName: userProfile.firstName,
              lastName: userProfile.lastName,
              birthDate: userProfile.dateOfBirth ?? "",
            };

            setRememberedEmail(remember ? email : "");
            finish(nextProfile);
            return {};
          } catch (error) {
            if (error instanceof TypeError) {
              return { error: "تعذر الاتصال بالخادم أثناء تحميل بياناتك. تحقق من الاتصال وحاول مرة أخرى." };
            }
            return { error: "حدث خطأ غير متوقع أثناء تحميل بيانات ملفك الشخصي." };
          }
        }}
        onComplete={async (next) => {
          try {
            if (!supabase) {
              throw new Error(
                "Supabase is not configured. Check your environment variables."
              );
            }
            const { data: { session }, error: sessionError } =
              await supabase.auth.getSession();

            if (sessionError || !session) {
              throw new Error("Your session has expired. Please sign in again.");
            }

            const response = await fetch(
              "https://masartest.runasp.net/api/identity/profile",
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${session.access_token}`,
                },
                body: JSON.stringify({
                  firstName: next.firstName,
                  lastName: next.lastName,
                  dateOfBirth: next.birthDate || null,
                }),
              }
            );

            if (!response.ok) {
              let message = "حدث خطأ أثناء حفظ بياناتك.";
              const responseText = await response.text();
              if (responseText) {
                try {
                  const problem = JSON.parse(responseText) as { detail?: string; title?: string };
                  message = problem.detail || problem.title || message;
                } catch {
                  message = responseText;
                }
              }
              if (response.status === 409) message = "يوجد ملف شخصي مسجل بالفعل لهذا الحساب.";
              return { error: message };
            }

            finish(next);
            return {};
          } catch (error) {
            if (error instanceof TypeError) {
              return { error: "تعذر الاتصال بالخادم. قد تكون المشكلة في الاتصال أو إعدادات CORS في الـ Backend." };
            }
            return { error: "حدث خطأ غير متوقع أثناء حفظ بياناتك." };
          }
        }} />}
    </AccountContext.Provider>
  );
}