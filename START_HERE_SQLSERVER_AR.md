# تشغيل PeakFit Sports على SQL Server — ابدأ من هنا

النسخة دي هي المشروع الكامل Sections 1–9. تم تجهيز Backend الخاص بـ Task 7 وTask 8 للعمل مع Microsoft SQL Server بدل MySQL. وبناءً على اختبار التشغيل، أُضيف تكامل محدد في ملفات السلة والهيدر داخل Task 5 لحفظ سلة العميل المسجل في SQL Server وإظهار زر تسجيل الخروج؛ بقية ملفات المشروع محفوظة.

## بما إنك جهزت SQL Server بالفعل

أنت بالفعل أنشأت قاعدة `PeakFit_Sports`، وأدخلت الجداول والبيانات، وفعّلت Mixed Mode وTCP/IP على المنفذ `14330`، وأنشأت المستخدم `peakfit_app`. لذلك **لا تعِد تشغيل ملفات إنشاء قاعدة البيانات أو الـ Schema أو Seed Data** على قاعدة البيانات الحالية. إذا كنت قد شغّلت `05_cart_variant_support.sql` بالفعل في النسخة السابقة، لا تعِده. إذا كنت على v1.6 وطبّقت 05 و06 و07 بالفعل، المطلوب الآن تشغيل الترقية `08_section9_commerce_completion.sql` مرة واحدة فقط لإضافة الكوبونات والضريبة والمراجعات الموثقة وسجل الإشعارات. لا تعِد تشغيل 05 أو 06 أو 07.

## المطلوب منك بعد فك الضغط

1. فك ضغط النسخة الجديدة في مجلد منفصل وافتح `Project/Task7/Backend` في VS Code.
2. انقل ملف `.env` الحالي من نسخة المشروع القديمة إلى مجلد `Project/Task7/Backend` الجديد. لو لم تحتفظ به، انسخ `.env.example` إلى `.env` وأعد إدخال بيانات الاتصال والأسرار.
3. تأكد أن `DB_PASSWORD` ما زالت كلمة مرور مستخدم SQL Server `peakfit_app`، وأن `JWT_SECRET` لا يقل عن 32 حرفًا وأن `ADMIN_PASSWORD` مضبوط.
4. افتح SSMS، وافتح الملف `Project/Task7/Backend/database/sqlserver/06_order_variant_checkout_support.sql` من النسخة الجديدة، وتأكد أن قاعدة البيانات المختارة هي `PeakFit_Sports`، ثم نفّذه مرة واحدة. هذه الترقية تأتي بعد migrations 05 و06 و07 التي سبق تطبيقها. لا تعِد تنفيذ `00_create_database.sql` أو `01_schema.sql` أو `02_seed_data.sql` أو `05_cart_variant_support.sql` على قاعدة البيانات الحالية.
5. افتح Terminal داخل مجلد `Project/Task7/Backend` ونفّذ الأوامر بالترتيب:

```bash
npm install
npm run check
npm test
npm run db:check
```

6. لا تكمل إلا لو `npm run db:check` أكد الاتصال بقاعدة `PeakFit_Sports`.
7. أنشئ حساب الأدمن:

```bash
npm run create-admin
```

8. شغّل الموقع:

```bash
npm run dev
```

9. افتح `http://localhost:3000/`. تتوفر صفحة Checkout على `/checkout.html`، وسجل طلبات العميل على `/my-orders`، والفاتورة على `/invoice.html?orderId=...`.

## روابط الاختبار

- المتجر: `http://localhost:3000/`
- اختبار قاعدة البيانات: `http://localhost:3000/health`
- حساب العميل: `http://localhost:3000/account`
- دخول الأدمن: `http://localhost:3000/admin/login`

استخدم `localhost:3000` للواجهة المربوطة بالباك. لا تستخدم Live Server على المنفذ 5500 أثناء اختبار الـ API.

## تنبيه

قبل استبدال مجلد المشروع، احتفظ بنسخة من `Task7/Backend/.env` وانقلها إلى مجلد Backend الجديد؛ ملف `.env` لا يُضمّن في ZIP. لا ترسل ملف `.env` أو كلمة مرور `peakfit_app` لأي شخص، ولا ترفع `.env` إلى GitHub. لا تعِد تنفيذ ملفات إنشاء قاعدة البيانات أو الـ Schema أو Seed Data على القاعدة الحالية.


### تحديث السلة وتسجيل الخروج
بعد تحديث ملفات المشروع، شغّل `Project/Task7/Backend/database/sqlserver/05_cart_variant_support.sql` مرة واحدة في SSMS. يضيف `variant_id` لجدول `cart_items` ويربط كل عنصر بالاختيار المحدد. سلة الزائر تظل في `localStorage`، وعند تسجيل دخول العميل تُدمج في سلة حسابه داخل SQL Server. بعدها تتم إضافة/تعديل/حذف/تفريغ عناصر سلة العميل من خلال الـ API. عند أول فتح للموقع بعد تسجيل الدخول، تُدمج أي سلة زائر قديمة محفوظة في `localStorage` تلقائيًا في سلة الحساب؛ لذلك لا تمسح بيانات الموقع من المتصفح قبل أول مزامنة. يظهر زر `Log out` في قائمة التنقل للمستخدم المسجل ويستدعي `/api/auth/logout`؛ وعلى الموبايل يظهر داخل قائمة ☰.


## تشغيل Checkout بعد تحديث النسخة

- افتح `http://localhost:3000/account` وأضف عنوان توصيل واحدًا على الأقل إذا لم يكن لديك عنوان محفوظ.
- سجّل الدخول كعميل، أضف منتجًا إلى السلة، ثم افتح قائمة Cart واضغط **Proceed to checkout** أو افتح `http://localhost:3000/checkout.html`.
- اختر عنوان التوصيل وطريقة الشحن. اختر **Cash on Delivery** للدفع عند الاستلام، أو **Sandbox Demo** لاختبار محاكاة فقط (لا تدخل بيانات بطاقة ولا يتم خصم أموال حقيقية).
- اضغط **Place order**؛ بعدها ستفتح صفحة تأكيد الطلب. يمكن للأدمن مراجعة الطلبات من `/admin` ثم Orders.
- تحقق من خطوات Checkout باستخدام `CHECKOUT_SETUP_GUIDE.md`.


## استكمال Section 9

راجع `Project/Task9/README_Section9.md` لتنفيذ الكوبونات `WELCOME10` و`PEAKFIT50`، مراجعة حسابات الضريبة والخصم، إلغاء الطلب واستعادة المخزون، الفاتورة ومراجعات Verified Purchase. ملف SQL المطلوب لقاعدة v1.6 الحالية هو `Project/Task7/Backend/database/sqlserver/08_section9_commerce_completion.sql` فقط.
