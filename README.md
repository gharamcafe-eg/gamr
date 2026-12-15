# جمر — Gamr

موقع تعريفي لمطعم مشويات على الفحم في شارع ٩، المعادي.
Static site: plain HTML, one stylesheet, one small script. No framework, no build step.

## الملفات
- `index.html` — الصفحة
- `assets/style.css` — التصميم
- `assets/app.js` — الحركة (الستارة، الظهور بالتمرير، البارالاكس، شرار الفحم)
- `assets/fonts.css` + `fonts/` — خطوط مستضافة محليًا: Amiri (العناوين) و IBM Plex Sans Arabic (النص)
- `img/` — صور من Unsplash (توضيحية، تتبدل بصور المطعم الحقيقية)

## التشغيل
Serve the folder with any static server, e.g. `python3 -m http.server`.

## ملاحظات
- عربي بالكامل، RTL، مصمم للموبايل الأول.
- الحركة كلها تتوقف مع `prefers-reduced-motion`.
- عدد الشرار يتقلّل تلقائيًا لو الجهاز بطيء.
