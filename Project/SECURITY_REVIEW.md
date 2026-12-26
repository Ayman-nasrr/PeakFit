# PeakFit Sports — مراجعة أمنية ثابتة قبل التسليم

تاريخ المراجعة: 2026-12-09. المراجعة مبنية على فحص المصدر واختبارات الوحدة، وليست تقرير اختراق خارجيًا أو اعتماد امتثال.

## الضوابط المطبقة
- فصل صفحات ومسارات دخول العميل (`/login.html`, `/api/auth/login`) عن الأدمن (`/admin/login`, `/api/auth/admin/login`).
- Cookies منفصلة `peakfit_customer_access` و`peakfit_admin_access` بخصائص HttpOnly وSameSite=Lax، وSecure في الإنتاج. تسجيل الدخول يلغي Cookie الدور الآخر.
- فحص الدور وصلاحية الحساب و`auth_version` عند المصادقة؛ Logout وزيادة `auth_version` لإبطال الجلسة.
- جميع Customer APIs محمية بدور Customer؛ سجل الطلبات والتفاصيل مقيّدان بـ `req.user.id`، وليس بمعرفة رقم الطلب. العناوين المستخدمة في أي طلب لا يمكن تعديلها أو حذفها؛ أضف عنوانًا جديدًا للحفاظ على لقطة بيانات الشحن التاريخية.
- Admin routes deny-by-default، مع صلاحيات على مستوى الدور والـ endpoint، وحجب بيانات PII والمدفوعات حسب الصلاحيات. البحث بالاسم/الإيميل وفلترة الدفع مقيدان بالصلاحيات على الخادم، وليس بالواجهة فقط.
- CSRF guard يرفض `Origin` غير المطابق وطلبات `Sec-Fetch-Site: cross-site` للطلبات المغيّرة للبيانات. في الإنتاج، غياب Origin مرفوض.
- Rate limits على جميع API requests، ومحاولات المصادقة، ودخول الأدمن، ورفع الصور؛ يتم تطبيق الحد العام والتحقق من Origin قبل تحليل JSON/form bodies.
- Helmet CSP، منع `x-powered-by`، تعطيل التخزين المؤقت لصفحات/واجهات الحساب والأدمن، ومنع ملفات HTML من مجلدات assets المحمية.
- أحجام محددة لـ JSON والـ form payloads والملفات؛ قبول JPEG/PNG/WebP فقط، والتحقق من بايتات الصورة باستخدام Sharp قبل حفظها باسم UUID.
- SQL parameters من خلال طبقة SQL Server؛ لا يتم بناء قيم المستخدم داخل نص SQL.
- رسائل أخطاء 500 عامة في الإنتاج، وسجلات الإنتاج لا تطبع stack أو نص الخطأ الكامل. Reset tokens مخزنة كـ SHA-256 hashes، أحادية الاستخدام ومنتهية الصلاحية، ولا تتم طباعتها في الإنتاج. رابط الاستعادة يستخدم fragment (`#token=`) بدل query string، وصفحة الاستعادة تزيل الرمز من شريط العنوان/سجل التنقل بعد قراءته.
- إعداد الإنتاج يفرض HTTPS، JWT secret قوي، Cookies Secure، SQL encryption مع تحقق الشهادة، كلمة مرور DB حقيقية، وتعطيل reset-email console mode.
- تحديث Multer إلى 2.5.0 (يعالج CVE-2026-113872)، وSharp إلى 0.35.6، وexpress-rate-limit إلى 8.7.5 (يتضمن إصلاحات إرشادات 2026)، وHelmet إلى 8.3.1، وdotenv إلى 18.0.10، وExpress إلى 4.22.3. تم الإبقاء على mssql 11.0.3 من خط release-11.x للحفاظ على التوافق مع طبقة SQL Server الحالية؛ وهو إصدار محدث ضمن هذا الخط.
- حد Node.js الأدنى في الإصدار أصبح 24.23.0؛ كما تم تحديث `dotenv` إلى 18.0.10 وHelmet إلى 8.3.1، وإضافة فحص Syntax لصفحة Checkout واستعادة كلمة المرور. Node 24.18.0 الذي ظهر في جلسة التطوير ليس runtime مناسبًا للنشر؛ يجب استخدام أحدث إصدار أمني متاح من خط 24.x قبل البناء/النشر.

## نقاط يجب إكمالها قبل إطلاق تجاري عام
- تشغيل `npm run security:check` على جهاز/CI متصل بسجل npm، ومراجعة كل نتائج الـ transitive dependencies قبل الإنتاج. لم يكن سجل npm متاحًا من بيئة بناء هذه الحزمة، لذلك لا ندّعي أن `npm audit` الكامل انتهى بصفر ثغرات.
- إجراء DAST/penetration test خارجي بعد النشر، واختبار الصلاحيات بكافة الحسابات الحقيقية.
- دمج مزود بريد حقيقي لاستعادة كلمة المرور؛ قالب الإنتاج يبقيها Disabled حتى ذلك الحين.
- Sandbox الدفع محاكاة فقط؛ بوابة حقيقية تحتاج webhook signed verification، idempotency، reconciliation، ومراجعة أمنية مستقلة.
- تهيئة WAF/reverse proxy وTLS ونسخ SQL الاحتياطية ومراقبة السجلات في بيئة الاستضافة.
- اعتماد مصفوفة صلاحيات أدوار الأدمن على السياسة التشغيلية الفعلية للمؤسسة قبل إنشاء حسابات الفرق.

## اختبارات آلية في الحزمة
تتضمن 50 اختبارًا قواعد التحول بين حالات الطلب، صلاحيات الأدوار، إخفاء PII والحقول المالية، فلاتر الطلبات، فصل Cookies، CSRF origin validation، إعدادات الإنتاج، السلة والتحقق من Checkout وتحويل SQL، وإغلاق reset tokens في روابط query القديمة وثبات عنوان الشحن للطلبات السابقة. يجب إعادة تشغيل `npm test` و`npm run security:check` في بيئة الإصدار.


## مراجع تحديثات الأمان وقت تجهيز الإصدار
- Multer 2.5.0 هو الإصدار الذي أصلح CVE-2026-113872 في الإصدارات السابقة المتأثرة: https://security-tracker.debian.org/tracker/CVE-2026-113872
- `express-rate-limit` 8.7.5 يعالج تنبيه prototype pollution المؤثر على الإصدارات حتى 8.7.4؛ وتنبيه MemoryStore للطلبات المتأخرة عولج في 8.7.2: https://github.com/express-rate-limit/express-rate-limit/security/advisories/GHSA-cppf-2hm6-mrvm و https://github.com/express-rate-limit/express-rate-limit/security/advisories/GHSA-j3cq-92fq-qg5f
- Node.js أعلن عن تحديثات أمان جديدة لخطوط 26.x و24.x و22.x بتاريخ 9 ديسمبر 2026؛ يجب اعتماد أحدث patch متاح وقت النشر: https://nodejs.org/en/blog/vulnerability/december-2026-security-releases
