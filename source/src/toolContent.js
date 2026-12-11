// Per-tool "how it works" steps and FAQ, in the three site languages.
// Used by the tool pages (main.js) and by the build script to prerender
// each tool's HTML (title, description, FAQ structured data).

const coordsFaq = {
  ar: { q: "كيف أحدد قيم X و Y والعرض والارتفاع؟", a: "القيم بالنقاط (pt)، وتُقاس من الزاوية السفلية اليسرى للصفحة. صفحة A4 عرضها 595 وارتفاعها 842 نقطة تقريباً، فالقيمة Y = 80 تعني قرب أسفل الصفحة." },
  de: { q: "Wie gebe ich X, Y, Breite und Höhe an?", a: "Die Werte sind PDF-Punkte (pt), gemessen ab der linken unteren Ecke der Seite. Eine A4-Seite ist etwa 595 × 842 pt groß; Y = 80 liegt also nahe am unteren Rand." },
  en: { q: "How do I set X, Y, width and height?", a: "Values are PDF points (pt), measured from the bottom-left corner of the page. An A4 page is about 595 × 842 pt, so Y = 80 is near the bottom edge." },
};

const passwordFaq = {
  ar: { q: "هل تعمل الأداة مع ملفات PDF المحمية بكلمة مرور؟", a: "لا. الملفات المشفّرة أو المحمية بكلمة مرور قد لا تُفتح. أزل الحماية أولاً من البرنامج الذي أنشأ الملف ثم أعد المحاولة." },
  de: { q: "Funktioniert das mit passwortgeschützten PDFs?", a: "Nein. Verschlüsselte oder passwortgeschützte PDFs lassen sich möglicherweise nicht öffnen. Entfernen Sie den Schutz zuerst im ursprünglichen Programm und versuchen Sie es erneut." },
  en: { q: "Does it work with password-protected PDFs?", a: "No. Encrypted or password-protected PDFs may not open. Remove the protection in the app that created the file, then try again." },
};

const privacyFaq = {
  ar: { q: "هل تُرفع ملفاتي إلى خادم؟", a: "لا. تتم المعالجة بالكامل داخل متصفحك، ولا يغادر الملف جهازك. يمكنك حتى قطع الإنترنت بعد تحميل الصفحة وستستمر الأداة في العمل." },
  de: { q: "Werden meine Dateien auf einen Server hochgeladen?", a: "Nein. Die Verarbeitung findet vollständig in Ihrem Browser statt, die Datei verlässt Ihr Gerät nicht. Nach dem Laden der Seite funktioniert das Werkzeug sogar ohne Internetverbindung." },
  en: { q: "Are my files uploaded to a server?", a: "No. Processing happens entirely in your browser and the file never leaves your device. Once the page has loaded, the tool keeps working even without an internet connection." },
};

export const toolContent = {
  "merge-pdf": {
    steps: {
      ar: ["اختر ملفَّي PDF أو أكثر، أو اسحبها إلى منطقة الرفع.", "رتّب الملفات بالسحب أو بأزرار التحريك حتى يصبح الترتيب كما تريد.", "اضغط «معالجة الملف» ثم حمّل ملف PDF المدموج."],
      de: ["Wählen Sie zwei oder mehr PDF-Dateien aus oder ziehen Sie sie in den Upload-Bereich.", "Bringen Sie die Dateien per Drag & Drop oder mit den Pfeiltasten in die gewünschte Reihenfolge.", "Klicken Sie auf „Datei verarbeiten“ und laden Sie das zusammengefügte PDF herunter."],
      en: ["Choose two or more PDF files, or drop them into the upload area.", "Drag the files, or use the move buttons, until they are in the order you want.", "Click “Process file” and download the merged PDF."],
    },
    faq: {
      ar: [{ q: "هل يتغير ترتيب الصفحات داخل كل ملف؟", a: "لا. تُنسخ صفحات كل ملف كما هي وبنفس ترتيبها، وأنت تختار فقط ترتيب الملفات." }, { q: "هل تقل جودة الملفات بعد الدمج؟", a: "لا. يتم نسخ الصفحات دون إعادة ضغط، فتبقى النصوص قابلة للبحث والصور بنفس الجودة." }, privacyFaq.ar],
      de: [{ q: "Ändert sich die Seitenreihenfolge innerhalb einer Datei?", a: "Nein. Die Seiten jeder Datei werden unverändert und in ihrer Reihenfolge übernommen; Sie legen nur die Reihenfolge der Dateien fest." }, { q: "Verlieren die Dateien beim Zusammenfügen an Qualität?", a: "Nein. Die Seiten werden ohne erneute Komprimierung kopiert, Text bleibt durchsuchbar und Bilder behalten ihre Qualität." }, privacyFaq.de],
      en: [{ q: "Does the page order inside each file change?", a: "No. Each file's pages are copied unchanged and in their original order; you only choose the order of the files." }, { q: "Does merging reduce quality?", a: "No. Pages are copied without recompression, so text stays searchable and images keep their quality." }, privacyFaq.en],
    },
  },
  "split-pdf": {
    steps: {
      ar: ["اختر ملف PDF واحداً.", "اختر «حسب نطاقات الصفحات» واكتب النطاقات مثل 1-3, 4-6, 7، أو اختر حفظ كل صفحة في ملف مستقل.", "اضغط «معالجة الملف» وحمّل الملفات الناتجة مجمّعة في ملف ZIP."],
      de: ["Wählen Sie eine PDF-Datei aus.", "Wählen Sie „Nach Seitenbereichen“ und geben Sie z. B. 1-3, 4-6, 7 ein – oder speichern Sie jede Seite als eigene Datei.", "Klicken Sie auf „Datei verarbeiten“ und laden Sie die Dateien als ZIP herunter."],
      en: ["Choose one PDF file.", "Pick “By page ranges” and enter ranges such as 1-3, 4-6, 7, or choose to save every page as its own file.", "Click “Process file” and download the resulting files as a ZIP."],
    },
    faq: {
      ar: [{ q: "كيف أكتب النطاقات؟", a: "افصل بين النطاقات بفاصلة. كل نطاق يصبح ملفاً مستقلاً: 1-3 ملف، و7 وحدها ملف آخر." }, { q: "لماذا أحصل على ملف ZIP؟", a: "لأن التقسيم ينتج عدة ملفات، فنجمعها في ملف ZIP واحد لتحميلها دفعة واحدة. افتحه بأي برنامج فك ضغط." }, privacyFaq.ar],
      de: [{ q: "Wie gebe ich Bereiche ein?", a: "Trennen Sie Bereiche durch Kommas. Jeder Bereich wird zu einer eigenen Datei: 1-3 ist eine Datei, 7 allein eine weitere." }, { q: "Warum erhalte ich eine ZIP-Datei?", a: "Beim Teilen entstehen mehrere Dateien. Sie werden in einer ZIP-Datei gebündelt, damit Sie alles auf einmal herunterladen können." }, privacyFaq.de],
      en: [{ q: "How do I write ranges?", a: "Separate ranges with commas. Each range becomes its own file: 1-3 is one file, 7 on its own is another." }, { q: "Why do I get a ZIP file?", a: "Splitting produces several files, so they are bundled into one ZIP for a single download. Open it with any unzip tool." }, privacyFaq.en],
    },
  },
  editor: {
    steps: {
      ar: ["افتح ملف PDF في المحرر.", "استخدم أدوات النص والتمييز والرسم والأشكال والممحاة على أي صفحة، ونظّم الصفحات من الشريط الجانبي.", "احفظ وحمّل ملف PDF بعد التعديل."],
      de: ["Öffnen Sie eine PDF-Datei im Editor.", "Fügen Sie auf jeder Seite Text, Markierungen, Zeichnungen und Formen hinzu oder radieren Sie Inhalte; organisieren Sie Seiten in der Seitenleiste.", "Speichern und laden Sie das bearbeitete PDF herunter."],
      en: ["Open a PDF file in the editor.", "Add text, highlights, drawings and shapes or erase content on any page, and organize pages from the sidebar.", "Save and download the edited PDF."],
    },
    faq: {
      ar: [{ q: "هل أستطيع التراجع عن خطوة؟", a: "نعم. استخدم أزرار التراجع والإعادة أو الاختصارين Ctrl+Z و Ctrl+Y." }, { q: "هل يمكنني تعديل النص الموجود أصلاً في الملف؟", a: "نعم. اختر أداة «تعديل نص موجود» واضغط على الكلمة، ثم اكتب التعديل. يأخذ النص الجديد نفس اللون والحجم والوزن ونفس الخلفية، ويُحفظ نصًا حقيقيًا قابلًا للبحث، ويُزال النص القديم من الصفحة. الخط يكون أقرب خط متاح للأصل (مثل Arimo بدل Arial)." }, privacyFaq.ar],
      de: [{ q: "Kann ich Schritte rückgängig machen?", a: "Ja. Verwenden Sie die Schaltflächen Rückgängig/Wiederholen oder Strg+Z und Strg+Y." }, { q: "Kann ich vorhandenen Text im PDF ändern?", a: "Ja. Wählen Sie „Vorhandenen Text ändern“, klicken Sie auf das Wort und tippen Sie. Der neue Text übernimmt Farbe, Größe, Stärke und Hintergrund, wird als echter, durchsuchbarer Text gespeichert, und der alte Text wird von der Seite entfernt. Als Schrift dient die ähnlichste verfügbare (z. B. Arimo statt Arial)." }, privacyFaq.de],
      en: [{ q: "Can I undo a step?", a: "Yes. Use the undo and redo buttons or Ctrl+Z and Ctrl+Y." }, { q: "Can I change text that is already in the PDF?", a: "Yes. Choose Edit existing text, click the word and type. The new text takes the same colour, size, weight and background, is saved as real searchable text, and the old words are removed from the page. The font is the closest available match (for example Arimo for Arial)." }, privacyFaq.en],
    },
  },
  "images-to-pdf": {
    steps: {
      ar: ["اختر صور JPG أو PNG أو WebP.", "رتّب الصور، واختر حجم الصفحة والاتجاه والهوامش.", "اضغط «إنشاء PDF» وحمّل الملف."],
      de: ["Wählen Sie JPG-, PNG- oder WebP-Bilder aus.", "Ordnen Sie die Bilder und wählen Sie Seitenformat, Ausrichtung und Ränder.", "Klicken Sie auf „PDF erstellen“ und laden Sie die Datei herunter."],
      en: ["Choose JPG, PNG or WebP images.", "Arrange the images and pick page size, orientation and margins.", "Click “Create PDF” and download the file."],
    },
    faq: {
      ar: [{ q: "ما أحجام الصفحات المتاحة؟", a: "A4 و Letter، أو «نفس حجم الصورة» لتأخذ كل صفحة مقاس صورتها." }, { q: "هل تنخفض جودة الصور؟", a: "لا. صور JPG و PNG تُضاف كما هي بدقتها الأصلية، فيبقى الملف مناسباً للطباعة. إذا أردت ملفاً أصغر فعّل خيار «تصغير حجم الملف» (200 DPI)." }, privacyFaq.ar],
      de: [{ q: "Welche Seitenformate gibt es?", a: "A4 und Letter oder „Bildgröße“, sodass jede Seite die Größe ihres Bildes erhält." }, { q: "Verlieren die Bilder an Qualität?", a: "Nein. JPG- und PNG-Bilder werden unverändert in Originalauflösung eingefügt und bleiben druckfähig. Für eine kleinere Datei aktivieren Sie „Dateigröße verringern“ (200 DPI)." }, privacyFaq.de],
      en: [{ q: "Which page sizes are available?", a: "A4 and Letter, or “Same as image” so each page takes the size of its image." }, { q: "Do the images lose quality?", a: "No. JPG and PNG images are added unchanged at their original resolution, so the PDF stays print-ready. For a smaller file, turn on “Reduce file size” (200 DPI)." }, privacyFaq.en],
    },
  },
  "pdf-to-images": {
    steps: {
      ar: ["اختر ملف PDF.", "حدّد الصفحات (أو اتركها فارغة لكل الصفحات)، والجودة، والصيغة PNG أو JPG.", "اضغط «معالجة الملف» وحمّل الصور أو ملف ZIP يجمعها."],
      de: ["Wählen Sie eine PDF-Datei aus.", "Legen Sie Seiten (leer = alle), Qualität und Format PNG oder JPG fest.", "Klicken Sie auf „Datei verarbeiten“ und laden Sie die Bilder bzw. die ZIP-Datei herunter."],
      en: ["Choose a PDF file.", "Set the pages (leave empty for all), the quality and the format, PNG or JPG.", "Click “Process file” and download the images or a ZIP containing them."],
    },
    faq: {
      ar: [{ q: "ما الفرق بين PNG و JPG؟", a: "PNG أوضح للنصوص والرسومات لكن حجمه أكبر، و JPG أصغر حجماً ومناسب للصور الفوتوغرافية." }, { q: "أي جودة أختار؟", a: "المتوسطة مناسبة للشاشة والإرسال. اختر العالية إذا كنت ستطبع الصور أو تحتاج تكبيرها." }, privacyFaq.ar],
      de: [{ q: "Was ist der Unterschied zwischen PNG und JPG?", a: "PNG ist schärfer bei Text und Grafiken, aber größer; JPG ist kleiner und gut für Fotos." }, { q: "Welche Qualität soll ich wählen?", a: "Mittel reicht für Bildschirm und Versand. Wählen Sie Hoch, wenn Sie drucken oder vergrößern möchten." }, privacyFaq.de],
      en: [{ q: "What is the difference between PNG and JPG?", a: "PNG is sharper for text and graphics but larger; JPG is smaller and suits photos." }, { q: "Which quality should I choose?", a: "Medium is fine for screens and sharing. Choose high if you will print or zoom into the images." }, privacyFaq.en],
    },
  },
  "remove-pages": {
    steps: {
      ar: ["اختر ملف PDF.", "اضغط على الصفحات التي تريد حذفها، أو اكتب أرقامها مثل 2, 5-7.", "اضغط «معالجة الملف» وحمّل الملف بدون تلك الصفحات."],
      de: ["Wählen Sie eine PDF-Datei aus.", "Klicken Sie auf die Seiten, die entfernt werden sollen, oder geben Sie z. B. 2, 5-7 ein.", "Klicken Sie auf „Datei verarbeiten“ und laden Sie das PDF ohne diese Seiten herunter."],
      en: ["Choose a PDF file.", "Click the pages you want to delete, or type their numbers such as 2, 5-7.", "Click “Process file” and download the PDF without those pages."],
    },
    faq: {
      ar: [{ q: "هل يتغير الملف الأصلي؟", a: "لا. يبقى ملفك الأصلي كما هو، وتحصل على نسخة جديدة بدون الصفحات المحذوفة." }, { q: "هل يمكنني حذف كل الصفحات؟", a: "لا. يجب أن تبقى صفحة واحدة على الأقل في الملف الناتج." }, privacyFaq.ar],
      de: [{ q: "Wird die Originaldatei verändert?", a: "Nein. Ihre Originaldatei bleibt unverändert; Sie erhalten eine neue Kopie ohne die entfernten Seiten." }, { q: "Kann ich alle Seiten löschen?", a: "Nein. Mindestens eine Seite muss im Ergebnis bleiben." }, privacyFaq.de],
      en: [{ q: "Is my original file changed?", a: "No. Your original stays as it is; you get a new copy without the removed pages." }, { q: "Can I delete every page?", a: "No. At least one page must remain in the result." }, privacyFaq.en],
    },
  },
  "extract-pages": {
    steps: {
      ar: ["اختر ملف PDF.", "اضغط على الصفحات التي تحتاجها، أو اكتب أرقامها مثل 1-3, 8.", "اضغط «معالجة الملف» وحمّل ملف PDF جديداً يحتوي تلك الصفحات فقط."],
      de: ["Wählen Sie eine PDF-Datei aus.", "Klicken Sie auf die benötigten Seiten oder geben Sie z. B. 1-3, 8 ein.", "Klicken Sie auf „Datei verarbeiten“ und laden Sie ein neues PDF mit nur diesen Seiten herunter."],
      en: ["Choose a PDF file.", "Click the pages you need, or type their numbers such as 1-3, 8.", "Click “Process file” and download a new PDF with only those pages."],
    },
    faq: {
      ar: [{ q: "ما الفرق بين استخراج الصفحات وتقسيم PDF؟", a: "الاستخراج ينتج ملفاً واحداً بالصفحات المختارة، أما التقسيم فينتج عدة ملفات، ملفاً لكل نطاق." }, { q: "هل تبقى النصوص قابلة للبحث؟", a: "نعم. تُنسخ الصفحات كما هي دون تحويلها إلى صور." }, privacyFaq.ar],
      de: [{ q: "Was ist der Unterschied zu „PDF teilen“?", a: "Beim Extrahieren entsteht eine Datei mit den gewählten Seiten; beim Teilen entstehen mehrere Dateien, eine pro Bereich." }, { q: "Bleibt der Text durchsuchbar?", a: "Ja. Die Seiten werden unverändert kopiert und nicht in Bilder umgewandelt." }, privacyFaq.de],
      en: [{ q: "How is this different from Split PDF?", a: "Extracting creates one file with the selected pages; splitting creates several files, one per range." }, { q: "Does the text stay searchable?", a: "Yes. Pages are copied as they are, not converted to images." }, privacyFaq.en],
    },
  },
  "compress-pdf": {
    steps: {
      ar: ["اختر ملف PDF.", "اختر مستوى الضغط: خفيف للطباعة، أو متوسط، أو قوي للبريد.", "اضغط «معالجة الملف»، وقارن الحجم الجديد، ثم حمّل النتيجة."],
      de: ["Wählen Sie eine PDF-Datei aus.", "Wählen Sie die Komprimierung: leicht, mittel oder stark.", "Klicken Sie auf „Datei verarbeiten“, vergleichen Sie die neue Größe und laden Sie das Ergebnis herunter."],
      en: ["Choose a PDF file.", "Pick a compression level: light, medium or strong.", "Click “Process file”, compare the new size and download the result."],
    },
    faq: {
      ar: [{ q: "أي مستوى ضغط أختار؟", a: "للطباعة اختر الخفيف (200 DPI). للطباعة العادية والإرسال اختر المتوسط (150 DPI). للبريد والعرض على الشاشة اختر القوي (100 DPI)." }, { q: "لماذا لم يصغر ملفي كثيراً؟", a: "الضغط يصغّر الصور داخل الملف. الملفات المكوّنة من نصوص فقط، أو التي ضُغطت مسبقاً، لا يمكن تصغيرها كثيراً. في هذه الحالة تحصل على الملف الأصلي كما هو." }, privacyFaq.ar],
      de: [{ q: "Welche Stufe soll ich wählen?", a: "Zum Drucken „leicht“ (200 DPI). Für normalen Druck und Versand „mittel“ (150 DPI). Für E-Mail und Bildschirm „stark“ (100 DPI)." }, { q: "Warum wurde meine Datei kaum kleiner?", a: "Die Komprimierung verkleinert die Bilder in der Datei. Reine Textdateien oder bereits komprimierte PDFs lassen sich kaum verkleinern; dann erhalten Sie die Originaldatei." }, privacyFaq.de],
      en: [{ q: "Which level should I pick?", a: "For printing, light (200 DPI). For everyday printing and sharing, medium (150 DPI). For email and screens, strong (100 DPI)." }, { q: "Why did my file barely shrink?", a: "Compression shrinks the images inside the file. Text-only or already compressed PDFs cannot get much smaller; in that case you get the original file." }, privacyFaq.en],
    },
  },
  "sign-pdf": {
    steps: {
      ar: ["اختر ملف PDF.", "ارسم توقيعك في المربع أو ارفع صورة توقيع PNG، ثم حدّد الصفحة والحجم والموضع.", "اضغط «معالجة الملف» وحمّل الملف الموقّع."],
      de: ["Wählen Sie eine PDF-Datei aus.", "Zeichnen Sie Ihre Unterschrift oder laden Sie ein PNG hoch; legen Sie Seite, Größe und Position fest.", "Klicken Sie auf „Datei verarbeiten“ und laden Sie das unterschriebene PDF herunter."],
      en: ["Choose a PDF file.", "Draw your signature or upload a PNG, then set the page, size and position.", "Click “Process file” and download the signed PDF."],
    },
    faq: {
      ar: [{ q: "هل هذا توقيع إلكتروني معتمد قانونياً؟", a: "لا. الأداة تضع صورة توقيعك على الصفحة، وهي ليست توقيعاً رقمياً بشهادة. تحقق من متطلبات الجهة التي سترسل لها الملف." }, coordsFaq.ar, privacyFaq.ar],
      de: [{ q: "Ist das eine qualifizierte elektronische Signatur?", a: "Nein. Das Werkzeug setzt ein Bild Ihrer Unterschrift auf die Seite; es ist keine zertifikatsbasierte digitale Signatur. Prüfen Sie die Anforderungen des Empfängers." }, coordsFaq.de, privacyFaq.de],
      en: [{ q: "Is this a legally certified e-signature?", a: "No. The tool places an image of your signature on the page; it is not a certificate-based digital signature. Check what the recipient requires." }, coordsFaq.en, privacyFaq.en],
    },
  },
  "rotate-pdf": {
    steps: {
      ar: ["اختر ملف PDF.", "اكتب أرقام الصفحات (أو اتركها فارغة لكل الصفحات) واختر اتجاه التدوير.", "اضغط «معالجة الملف» وحمّل الملف بعد التدوير."],
      de: ["Wählen Sie eine PDF-Datei aus.", "Geben Sie Seitenzahlen ein (leer = alle) und wählen Sie die Drehrichtung.", "Klicken Sie auf „Datei verarbeiten“ und laden Sie das gedrehte PDF herunter."],
      en: ["Choose a PDF file.", "Enter page numbers (leave empty for all pages) and pick the rotation.", "Click “Process file” and download the rotated PDF."],
    },
    faq: {
      ar: [{ q: "هل يقلّل التدوير جودة الملف؟", a: "لا. التدوير يغيّر اتجاه عرض الصفحة فقط، ويبقى المحتوى والنصوص كما هي." }, { q: "كيف أدوّر صفحة واحدة فقط؟", a: "اكتب رقمها في حقل الصفحات، مثل 3، وستدور تلك الصفحة وحدها." }, privacyFaq.ar],
      de: [{ q: "Verschlechtert das Drehen die Qualität?", a: "Nein. Nur die Ausrichtung der Seite ändert sich; Inhalt und Text bleiben unverändert." }, { q: "Wie drehe ich nur eine Seite?", a: "Geben Sie ihre Nummer, z. B. 3, in das Seitenfeld ein – dann wird nur diese Seite gedreht." }, privacyFaq.de],
      en: [{ q: "Does rotating reduce quality?", a: "No. Only the page orientation changes; content and text stay the same." }, { q: "How do I rotate just one page?", a: "Type its number, such as 3, in the pages field and only that page is rotated." }, privacyFaq.en],
    },
  },
  "page-numbers": {
    steps: {
      ar: ["اختر ملف PDF.", "اختر موضع الرقم، ورقم البداية، وحجم الخط واللون والتنسيق.", "اضغط «معالجة الملف» وحمّل الملف المرقّم."],
      de: ["Wählen Sie eine PDF-Datei aus.", "Legen Sie Position, Startnummer, Schriftgröße, Farbe und Format fest.", "Klicken Sie auf „Datei verarbeiten“ und laden Sie das nummerierte PDF herunter."],
      en: ["Choose a PDF file.", "Set the position, starting number, font size, color and format.", "Click “Process file” and download the numbered PDF."],
    },
    faq: {
      ar: [{ q: "ما التنسيقات المتاحة للترقيم؟", a: "رقم فقط (1)، أو Page 1، أو Seite 1، أو رقم من إجمالي الصفحات (1 / 10)." }, { q: "هل يمكن أن يبدأ الترقيم من رقم غير 1؟", a: "نعم. غيّر «بداية الترقيم»، مثلاً إلى 0 أو 5، إذا كان الملف جزءاً من مستند أكبر." }, privacyFaq.ar],
      de: [{ q: "Welche Formate gibt es?", a: "Nur die Zahl (1), Page 1, Seite 1 oder Seite von Gesamtzahl (1 / 10)." }, { q: "Kann die Nummerierung bei einer anderen Zahl beginnen?", a: "Ja. Ändern Sie die „Startnummer“, z. B. auf 0 oder 5, wenn die Datei Teil eines größeren Dokuments ist." }, privacyFaq.de],
      en: [{ q: "Which number formats are available?", a: "Number only (1), Page 1, Seite 1, or page of total (1 / 10)." }, { q: "Can numbering start at something other than 1?", a: "Yes. Change the starting number, for example to 0 or 5, if the file is part of a larger document." }, privacyFaq.en],
    },
  },
  "watermark-pdf": {
    steps: {
      ar: ["اختر ملف PDF.", "اكتب نص العلامة المائية أو ارفع صورة، ثم اضبط الشفافية والزاوية والموضع.", "اضغط «معالجة الملف» وحمّل الملف بالعلامة المائية."],
      de: ["Wählen Sie eine PDF-Datei aus.", "Geben Sie einen Text ein oder laden Sie ein Bild hoch; stellen Sie Deckkraft, Winkel und Position ein.", "Klicken Sie auf „Datei verarbeiten“ und laden Sie das PDF mit Wasserzeichen herunter."],
      en: ["Choose a PDF file.", "Type the watermark text or upload an image, then set opacity, angle and position.", "Click “Process file” and download the watermarked PDF."],
    },
    faq: {
      ar: [{ q: "هل تُضاف العلامة إلى كل الصفحات؟", a: "نعم. تُضاف العلامة المائية إلى جميع صفحات الملف بنفس الإعدادات." }, { q: "ما الشفافية المناسبة؟", a: "القيمة الافتراضية خفيفة بحيث يبقى النص مقروءاً. ارفعها إذا أردت علامة أوضح، أو اختر «مكرر على كامل الصفحة»." }, privacyFaq.ar],
      de: [{ q: "Wird das Wasserzeichen auf alle Seiten gesetzt?", a: "Ja. Es wird mit denselben Einstellungen auf jede Seite angewendet." }, { q: "Welche Deckkraft ist sinnvoll?", a: "Der Standardwert ist dezent, damit der Text lesbar bleibt. Erhöhen Sie ihn für ein deutlicheres Zeichen oder wählen Sie „Auf ganzer Seite wiederholen“." }, privacyFaq.de],
      en: [{ q: "Is the watermark added to every page?", a: "Yes. It is applied to all pages with the same settings." }, { q: "What opacity should I use?", a: "The default is subtle so the text stays readable. Raise it for a stronger mark, or choose “Repeated across page”." }, privacyFaq.en],
    },
  },
  "redact-pdf": {
    steps: {
      ar: ["اختر ملف PDF.", "حدّد الصفحة وموضع المستطيل الأسود وحجمه فوق البيانات الحساسة.", "اضغط «معالجة الملف» وحمّل النسخة المحجوبة وراجعها قبل إرسالها."],
      de: ["Wählen Sie eine PDF-Datei aus.", "Legen Sie Seite, Position und Größe des schwarzen Rechtecks über den sensiblen Daten fest.", "Klicken Sie auf „Datei verarbeiten“, laden Sie die geschwärzte Kopie herunter und prüfen Sie sie vor dem Versand."],
      en: ["Choose a PDF file.", "Set the page and the position and size of the black box over the sensitive data.", "Click “Process file”, download the redacted copy and check it before sharing."],
    },
    faq: {
      ar: [{ q: "هل يُحذف النص المخفي فعلاً؟", a: "نعم. بعد الحجب تُحوَّل الصفحات إلى صور، فلا يبقى النص الأصلي تحت المستطيل. لهذا لا يمكن البحث أو النسخ في النسخة الناتجة." }, coordsFaq.ar, privacyFaq.ar],
      de: [{ q: "Wird der verdeckte Text wirklich entfernt?", a: "Ja. Nach dem Schwärzen werden die Seiten in Bilder umgewandelt, sodass der Originaltext unter dem Rechteck nicht erhalten bleibt. Deshalb ist das Ergebnis nicht durchsuchbar." }, coordsFaq.de, privacyFaq.de],
      en: [{ q: "Is the hidden text really removed?", a: "Yes. After redaction the pages are converted to images, so the original text under the box does not survive. That is why the result cannot be searched or copied." }, coordsFaq.en, privacyFaq.en],
    },
  },
  "crop-pdf": {
    steps: {
      ar: ["اختر ملف PDF.", "حدّد منطقة القص بقيم X و Y والعرض والارتفاع، واختر صفحة واحدة أو كل الصفحات.", "اضغط «معالجة الملف» وحمّل الملف بعد القص."],
      de: ["Wählen Sie eine PDF-Datei aus.", "Legen Sie den Zuschnitt mit X, Y, Breite und Höhe fest – für eine Seite oder alle Seiten.", "Klicken Sie auf „Datei verarbeiten“ und laden Sie das zugeschnittene PDF herunter."],
      en: ["Choose a PDF file.", "Define the crop area with X, Y, width and height, for one page or all pages.", "Click “Process file” and download the cropped PDF."],
    },
    faq: {
      ar: [{ q: "هل يُحذف المحتوى خارج منطقة القص؟", a: "لا. القص يحدد المنطقة الظاهرة من الصفحة فقط، وقد يبقى المحتوى المخفي موجوداً داخل الملف. لإخفاء بيانات حساسة استخدم أداة الحجب." }, coordsFaq.ar, privacyFaq.ar],
      de: [{ q: "Wird der Inhalt außerhalb des Zuschnitts gelöscht?", a: "Nein. Der Zuschnitt legt nur den sichtbaren Bereich fest; ausgeblendeter Inhalt kann in der Datei verbleiben. Für sensible Daten nutzen Sie „PDF schwärzen“." }, coordsFaq.de, privacyFaq.de],
      en: [{ q: "Is content outside the crop area deleted?", a: "No. Cropping only sets the visible area; hidden content may remain in the file. To hide sensitive data, use the redact tool." }, coordsFaq.en, privacyFaq.en],
    },
  },
  "reorder-pages": {
    steps: {
      ar: ["اختر ملف PDF لتظهر صفحاته كبطاقات.", "اسحب البطاقات لتغيير الترتيب، واستخدم أزرار التحريك والحذف والتدوير عند الحاجة.", "اضغط «معالجة الملف» وحمّل الملف بالترتيب الجديد."],
      de: ["Wählen Sie eine PDF-Datei aus; die Seiten erscheinen als Karten.", "Ziehen Sie die Karten in eine neue Reihenfolge und nutzen Sie bei Bedarf Verschieben, Löschen und Drehen.", "Klicken Sie auf „Datei verarbeiten“ und laden Sie das neu sortierte PDF herunter."],
      en: ["Choose a PDF file and its pages appear as cards.", "Drag the cards into a new order, and use move, delete and rotate buttons as needed.", "Click “Process file” and download the reordered PDF."],
    },
    faq: {
      ar: [{ q: "هل يمكنني الترتيب من الجوال؟", a: "نعم. إذا كان السحب صعباً على شاشة اللمس استخدم أزرار التحريك الموجودة على كل بطاقة." }, passwordFaq.ar, privacyFaq.ar],
      de: [{ q: "Kann ich auf dem Smartphone sortieren?", a: "Ja. Wenn Ziehen auf dem Touchscreen schwierig ist, nutzen Sie die Pfeiltasten auf jeder Karte." }, passwordFaq.de, privacyFaq.de],
      en: [{ q: "Can I reorder on a phone?", a: "Yes. If dragging is awkward on a touch screen, use the move buttons on each card." }, passwordFaq.en, privacyFaq.en],
    },
  },
  "prepare-submission": {
    steps: {
      ar: ["اختر ملفات PDF وصوراً (مثل صور المستندات من الجوال).", "رتّب الملفات واختر الجهة، مثل Jobcenter أو Familienkasse، ليُقترح اسم ملف مناسب.", "اضغط «إنشاء PDF» وحمّل ملفاً واحداً جاهزاً للإرسال."],
      de: ["Wählen Sie PDFs und Bilder aus, z. B. Handyfotos von Dokumenten.", "Ordnen Sie die Dateien und wählen Sie die Stelle, etwa Jobcenter oder Familienkasse, für einen passenden Dateinamen.", "Klicken Sie auf „PDF erstellen“ und laden Sie eine einzige, versandfertige Datei herunter."],
      en: ["Choose PDFs and images, such as phone photos of documents.", "Arrange the files and pick the office, such as Jobcenter or Familienkasse, to get a fitting file name.", "Click “Create PDF” and download a single file ready to submit."],
    },
    faq: {
      ar: [{ q: "كيف تُعالج الصور؟", a: "توضع كل صورة في صفحة A4 مستقلة، في المنتصف، بدقة 200 DPI، وهي مناسبة للطباعة مع حجم ملف معقول." }, { q: "لماذا يكون اسم الملف بالألمانية؟", a: "لأن الأداة مخصصة للمعاملات في ألمانيا، والاسم الواضح مثل Jobcenter_Unterlagen.pdf يسهّل على الموظف التعرف على الملف." }, privacyFaq.ar],
      de: [{ q: "Wie werden Bilder verarbeitet?", a: "Jedes Bild wird zentriert auf eine eigene A4-Seite gesetzt mit 200 DPI eingefügt – druckfähig bei vernünftiger Dateigröße." }, { q: "Warum ist der Dateiname auf Deutsch?", a: "Das Werkzeug ist für Anträge in Deutschland gedacht; ein klarer Name wie Jobcenter_Unterlagen.pdf hilft der Sachbearbeitung, die Datei zuzuordnen." }, privacyFaq.de],
      en: [{ q: "How are images handled?", a: "Each image is centered on its own A4 page at 200 DPI, sharp enough to print while keeping the file small." }, { q: "Why is the file name in German?", a: "The tool is built for paperwork in Germany; a clear name such as Jobcenter_Unterlagen.pdf helps the case worker recognize the file." }, privacyFaq.en],
    },
  },
};
