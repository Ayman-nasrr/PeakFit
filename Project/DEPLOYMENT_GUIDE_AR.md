# PeakFit Sports — دليل النشر والإنتاج

## الحالة
هذه الحزمة **مجهزة للنشر** وتحتوي على Dockerfile وCompose وملف إعدادات إنتاج نموذجي. لم يتم نشرها على نطاق عام من هذه البيئة؛ النشر الفعلي يحتاج دومينًا، شهادة TLS، حساب استضافة، وخادم SQL Server يمكن للتطبيق الوصول إليه.

## المتطلبات
- Node.js 24.23.0 أو أحدث إصدار أمني متاح من خط 24.x (أو Node.js 26 LTS بعد التحقق من أحدث تحديث أمني) أو Docker Engine/Compose حديث. لا تستخدم Node 24.18.0؛ راجع صفحة تحديثات الأمان الرسمية قبل النشر: https://nodejs.org/en/blog/vulnerability/december-2026-security-releases
- SQL Server متاح عبر TCP من خادم التطبيق.
- دومين HTTPS وشهادة TLS صالحة.
- قيمة `APP_BASE_URL` هي أصل الموقع فقط، دون مسار إضافي.

## تجهيز قاعدة البيانات الحالية
إذا كنت تستخدم قاعدة `PeakFit_Sports` التي تم إعدادها في النسخ السابقة، فلا تعِد تشغيل Schema أو Seed Data أو migrations 05/06 التي تم تنفيذها مسبقًا. نفّذ ملف الترحيل التالي مرة واحدة فقط في SSMS على قاعدة `PeakFit_Sports`:

`Task7/Backend/database/sqlserver/07_order_status_history.sql`

هذا الملف ينشئ سجل انتقالات حالة الطلبات ويضيف سجلًا أوليًا للطلبات القديمة. لا يحذف طلبات أو عملاء أو منتجات.

إذا كنت تنشئ قاعدة جديدة تمامًا، استخدم ملفات SQL Server بالترتيب الموثق في `Task7/Backend/README.md`، ثم أنشئ مستخدم التطبيق بصلاحيات قراءة/كتابة على قاعدة المشروع فقط، وليس `db_owner` أو `sysadmin`.

## النشر باستخدام Docker Compose
1. انسخ `Task7/Backend/.env.production.example` إلى `Task7/Backend/.env.production`.
2. املأ بيانات SQL Server الحقيقية، و`APP_BASE_URL`، وكلمة مرور `peakfit_app`، وJWT secret عشوائيًا لا يقل عن 64 حرفًا. لا تضع أي سر في Git أو داخل ZIP.
3. تأكد أن `DB_ENCRYPT=true` و`DB_TRUST_SERVER_CERTIFICATE=false` في الإنتاج، وأن شهادة SQL Server صالحة ويمكن التحقق منها.
4. شغّل من مجلد `Project` بعد التحقق من `docker compose version`:

```bash
docker compose -f compose.production.example.yml build
docker compose -f compose.production.example.yml up -d
docker compose -f compose.production.example.yml ps
```

5. يجب أن يعرض `/health/ready` حالة `ready`. افحص السجلات بحثًا عن أخطاء تشغيل فقط، ولا تطبع `.env.production`.
6. ضع Nginx أو مزود HTTPS موثوقًا أمام `127.0.0.1:3000`. لا تعرض منفذ التطبيق مباشرة للإنترنت دون TLS وreverse proxy. إذا كان أمام التطبيق proxy واحد موثوق، استخدم `TRUST_PROXY=1`؛ لا تستخدم `true` عشوائيًا خلف عدة شبكات.
7. أنشئ حساب الأدمن الأول من داخل الحاوية مرة واحدة، بعد وضع بيانات bootstrap مؤقتًا في بيئة آمنة:

```bash
docker compose -f compose.production.example.yml run --rm peakfit-sports npm run create-admin
```

بعد إنشاء الحساب، احذف `ADMIN_PASSWORD` من أسرار التشغيل/البيئة إن لم تعد تحتاج bootstrap، وغيّر كلمة المرور إذا استُخدمت مؤقتًا.

## النشر دون Docker
داخل `Task7/Backend`، واجعل مدير الخدمة يحمّل `Task7/Backend/.env.production` كمتغيرات بيئة (مثل `EnvironmentFile` في systemd) قبل تشغيل Node. لا تعتمد على `dotenv` لتحميل `.env.production` تلقائيًا؛ `dotenv` يقرأ `.env` افتراضيًا ما لم يُحدد مسار آخر.

```bash
npm install
npm run check
npm test
npm run security:check
npm run db:check
npm start
```

شغّل العملية تحت مدير خدمة مثل systemd أو خدمة استضافة Node، واجعل ملفات `.env.production` خارج مسار الويب وبصلاحيات قراءة مقيدة.

## البريد واستعادة كلمة المرور
`RESET_EMAIL_MODE=disabled` مقصود في قالب الإنتاج. استعادة كلمة المرور لن ترسل بريدًا حتى يتم دمج مزود بريد حقيقي والتحقق من إعداداته؛ لا تفعّل console tokens في الإنتاج.

## الدفع
خيار Sandbox في المشروع محاكاة تعليمية لا يخصم أموالًا حقيقية. لا تعتبر الطلب مدفوعًا بواسطة Sandbox في إنتاج تجاري. ربط بوابة دفع حقيقية يحتاج حساب تاجر، مفاتيح API سرية، تحقق webhook وتوقيع، واختبارات تسوية منفصلة.

## النسخ الاحتياطي والتشغيل
- فعّل نسخًا احتياطيًا دوريًا مشفرًا لقاعدة SQL Server، واختبر الاستعادة.
- احتفظ بنسخ احتياطية من مجلد `Task7/Backend/storage` أو volume `peakfit_product_uploads`.
- قيّد وصول SQL Server على شبكة التطبيق فقط، ولا تفتح 1433 للعامة.
- راقب `/health/ready` وسجلات الخادم، ولا تسجل Cookies أو JWT أو reset tokens أو بيانات الدفع.
- استخدم سر JWT جديدًا لكل بيئة، ودوّر كلمات المرور/الأسرار عند الاشتباه في كشفها.
- محددات المعدل تستخدم الذاكرة المحلية افتراضيًا ومناسبة لحاوية واحدة؛ عند تشغيل أكثر من نسخة/replica، اربط express-rate-limit بمخزن مركزي مشترك مثل Redis قبل زيادة عدد النسخ.
