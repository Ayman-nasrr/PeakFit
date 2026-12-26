# دليل رفع PeakFit Sports كاملًا على GitHub وإضافة الفريق

الريبو المستخدم بالفعل هو:

`https://github.com/Ayman-nasrr/PeakFit-Sports-Ecommerce`

الريبو الحالي Public، وموجود على الفرع `main`. الحزمة دي مجهزة لتحديثه بالمشروع الكامل (Sections 1–9 مع ملفات التسليم والمراجع الموجودة في الحزمة).

## 1) تجهيز نسخة الريبو على جهازك

افتح PowerShell في المكان اللي تحب تنزل فيه المشروع، ونفّذ:

```powershell
git clone https://github.com/Ayman-nasrr/PeakFit-Sports-Ecommerce.git
cd PeakFit-Sports-Ecommerce
git switch main
git pull --rebase origin main
```

## 2) نقل الملفات الكاملة

فك ضغط ملف `PeakFit-Sports-Ecommerce-GitHub-Ready.zip` في مكان مؤقت. من داخل فولدر الريبو اللي عملت له clone، انسخ محتويات الفولدر الناتج إلى جذر الريبو. في PowerShell، عدّل المسار التالي حسب مكان فك الضغط ثم نفّذ:

```powershell
robocopy "C:\PATH\PeakFit-Sports-Ecommerce-GitHub-Ready" "." /MIR /XD ".git"
```

استخدم الأمر ده داخل نسخة clone نظيفة، لأنه يطابق الملفات مع الحزمة وقد يحذف الملفات المحلية غير الموجودة فيها. استثناء `.git` يحافظ على اتصال الريبو.

## 3) راجع الملفات قبل الـ Push

```powershell
git status --short
git diff --stat
git add -A
git diff --cached --stat
git status --short
```

تأكد إن الملفات دي **مش ظاهرة كملفات مضافة أو متعدلة**:
- `Project/Task7/Backend/.env`
- أي ملف `.env` أو `.env.production` حقيقي
- أي مجلد `node_modules`

ملفات `.env.example` و`.env.production.example` القوالب فقط ومسموح تترفع. لا تكتب كلمات مرور أو مفاتيح API داخلها.

بعد المراجعة:

```powershell
git commit -m "chore: publish complete PeakFit Sports Sections 1-9"
git push origin main
```

لو ظهر تعارض أو رفض Push، لا تستخدم `--force`. راجع حالة Git والرسالة قبل أي خطوة أخرى.

## 4) إضافة أصحابك كـ Collaborators

من صفحة الريبو على GitHub:

1. افتح **Settings**.
2. من قسم **Access** اختار **Collaborators** أو **Collaborators and teams**.
3. اضغط **Add people**.
4. اكتب GitHub username الخاص بكل عضو، واختار الحساب الصحيح.
5. اضغط **Add to repository**.
6. كل عضو لازم يقبل الدعوة اللي وصلته على GitHub أو البريد.

اطلب من كل واحد GitHub username الصحيح. لا تحتاج كلمة مروره أو Personal Access Token.

## 5) طريقة مساهمة كل عضو

بعد قبول الدعوة، كل عضو يستخدم حسابه الشخصي:

```powershell
git clone https://github.com/Ayman-nasrr/PeakFit-Sports-Ecommerce.git
cd PeakFit-Sports-Ecommerce
git switch main
git pull origin main
git switch -c feat/short-description
```

بعد تنفيذ مساهمة حقيقية واختبارها:

```powershell
git add -A
git commit -m "feat: describe the actual contribution"
git push -u origin feat/short-description
```

ثم يفتح Pull Request إلى `main`، أو يتبع آلية الدمج المتفق عليها في الفريق. لا تعمل commits بأسماء أصحابك؛ كل عضو يرفع شغله من حسابه.

## 6) ملاحظات مهمة عن النشر

- المشروع المتكامل يعمل بـ Node.js + Express ويحتاج SQL Server متاحًا عبر الإنترنت؛ GitHub وحده لا يشغّل الموقع أو قاعدة البيانات.
- يوجد `Project/Dockerfile.production` و`Project/DEPLOYMENT_GUIDE_AR.md` لتجهيز النشر.
- إصدار Node المطلوب حسب `package.json` هو `>=24.23.0 <27`.
- يجب ضبط أسرار الإنتاج من لوحة الاستضافة كـ Environment Variables، خصوصًا بيانات SQL Server و`JWT_SECRET` و`APP_BASE_URL`، ولا ترفعها إلى GitHub.
- خيار Sandbox Demo في الدفع محاكاة تعليمية وليس دفعًا حقيقيًا.
- إعدادات الإنتاج تترك استعادة كلمة المرور عبر البريد معطلة حتى ربط مزود بريد حقيقي.

راجع `Project/README.md` و`Project/DEPLOYMENT_GUIDE_AR.md` قبل تشغيل نسخة الإنتاج.
