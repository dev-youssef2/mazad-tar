import { mkdirSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const outputDir = resolve(root, 'artifacts');
mkdirSync(outputDir, { recursive: true });
const htmlPath = resolve(outputDir, 'mazad-tar-executive-review.html');
const pdfPath = resolve(outputDir, 'MazadTar-Executive-Review.pdf');

const images = {
  home: `file://${resolve(root, 'ui-review-screenshots', 'desktop', '01-home.png')}`,
  auctions: `file://${resolve(root, 'ui-review-screenshots', 'desktop', '02-auctions.png')}`,
  vehicle: `file://${resolve(root, 'ui-review-screenshots', 'desktop', '03-vehicle-details.png')}`,
  auction: `file://${resolve(root, 'ui-review-screenshots', 'desktop', '04-live-auction.png')}`,
  wallet: `file://${resolve(root, 'ui-review-screenshots', 'desktop', '05-wallet.png')}`,
  admin: `file://${resolve(root, 'ui-review-screenshots', 'desktop', '20-dashboard.png')}`,
};

const html = `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <title>مراجعة تنفيذية | مزاد طار</title>
    <style>
      @page { size: A4; margin: 22mm; }
      html, body { margin: 0; padding: 0; }
      body { font-family: 'Arial', 'Tahoma', sans-serif; color: #1f2937; background: #fff; line-height: 1.55; }
      .page { page-break-after: always; width: 100%; min-height: 277mm; box-sizing: border-box; }
      .content { max-width: 190mm; margin: 0 auto; padding: 16mm 0; }
      .cover { display: flex; flex-direction: column; justify-content: space-between; min-height: 247mm; padding: 24mm 20mm; background: linear-gradient(135deg, #094d43 0%, #126856 100%); color: #fff; }
      .brand-mark { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
      .brand-mark img { height: 72px; }
      .cover-title { font-size: 46px; font-weight: 800; margin: 0; line-height: 1.05; }
      .cover-subtitle { font-size: 22px; margin: 20px 0 0; max-width: 420px; }
      .cover-note { font-size: 16px; opacity: 0.85; margin-top: 10px; }
      .cover-footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: auto; }
      .section-title { font-size: 26px; font-weight: 700; margin-bottom: 10px; color: #0f766e; }
      .section-heading { font-size: 22px; font-weight: 700; margin: 0 0 12px; }
      .text-block { font-size: 15px; color: #334155; margin-bottom: 18px; }
      .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
      .grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
      .feature-card, .stat-card { border: 1px solid #d1d5db; border-radius: 16px; background: #fff; padding: 16px; box-shadow: 0 18px 40px rgba(15, 23, 42, 0.05); }
      .feature-title { font-size: 16px; font-weight: 700; margin-bottom: 8px; }
      .feature-text { font-size: 14px; color: #475569; }
      .stat-card { display: flex; flex-direction: column; justify-content: center; min-height: 116px; }
      .stat-label { font-size: 13px; color: #64748b; margin-bottom: 6px; }
      .stat-value { font-size: 24px; font-weight: 800; color: #0f766e; }
      .screenshot { width: 100%; border-radius: 18px; overflow: hidden; border: 1px solid #e2e8f0; margin: 18px 0; }
      .screenshot img { width: 100%; display: block; }
      .footnote { font-size: 13px; color: #64748b; margin-top: 14px; }
      .footer { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: #475569; padding-top: 8px; border-top: 1px solid #e2e8f0; margin-top: 18px; }
      .page-number { text-align: center; font-size: 12px; color: #475569; margin-top: 18px; }
      .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
      .quote-box { border-left: 4px solid #0f766e; padding: 14px 16px; background: #f8fafc; border-radius: 14px; margin: 18px 0; }
      ul { padding-inline-start: 20px; margin: 0; }
      li { margin-bottom: 10px; color: #334155; font-size: 15px; }
      .pill-list { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 12px; }
      .pill { background: #ecfdf5; color: #166534; border-radius: 999px; padding: 8px 14px; font-size: 13px; font-weight: 700; }
      .small-title { font-size: 13px; font-weight: 700; color: #0f766e; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 6px; }
      .highlight { color: #0f766e; font-weight: 700; }
      .footer-note { margin-top: 8px; font-size: 12px; color: #64748b; }
    </style>
  </head>
  <body>
    <section class="page cover">
      <div>
        <div class="brand-mark">
          <img src="${images.home}" alt="مزاد طار" />
          <div style="text-align:left;">
            <p style="margin:0;font-size:14px;opacity:0.9;">مراجعة تنفيذية</p>
            <p style="margin:8px 0 0;font-size:18px;font-weight:700;">النسخة الأولى للاستعراض</p>
          </div>
        </div>
        <h1 class="cover-title">منصة مزاد طار</h1>
        <p class="cover-subtitle">عرض موجز لتجربة المزادات الرقمية للسيارات في المملكة. هذا المستند يوضح الحالة الحالية، الإمكانات، والمرحلة التالية من المشروع.</p>
        <p class="cover-note">تاريخ الإصدار: 05 أغسطس 2026</p>
      </div>
      <div class="cover-footer">
        <div>
          <p style="margin:0;font-size:14px;opacity:0.88;">Prepared by فريق تطوير مزاد طار</p>
        </div>
        <div style="font-size:12px;opacity:0.85;">Executive Review</div>
      </div>
    </section>

    <section class="page">
      <div class="content">
        <div class="section-title">لمحة عن المشروع</div>
        <p class="text-block">مزاد طار هو منصة إلكترونية متخصصة في عرض مزادات السيارات داخل المملكة. تم بناؤها لتجربة بحث وعرض سيارات أسرع وأكثر وضوحاً، مع تركيز على المعلومات التي تهم مشتري السيارات والمشاركين في المزادات.</p>
        <div class="two-col">
          <div class="feature-card">
            <p class="feature-title">لماذا تم تطويرها؟</p>
            <p class="feature-text">لتوفير واجهة واحدة تجمع سيارات المزاد، معلومات الفحص، وحالة المزايدة بشكل واضح، مع تقليل الوقت اللازم لمتابعة مزاد.</p>
          </div>
          <div class="feature-card">
            <p class="feature-title">المستخدمون المستهدفون</p>
            <p class="feature-text">مهتمون بشراء سيارات بالمزاد، بائعي سيارات، وكلاء السيارات، ومدراء العمليات الذين يحتاجون منصة متوافقة مع احتياجات السوق السعودية.</p>
          </div>
        </div>
        <div class="feature-card" style="margin-top:16px;">
          <p class="feature-title">الفكرة الرئيسية</p>
          <p class="feature-text">منصة واحدة لعرض المزادات المباشرة والقادمة، مراجعة تفاصيل السيارة، والمشاركة في المزاد بشكل واضح وسريع.</p>
        </div>
        <div class="footer-page footer">
          <span>Project Overview</span>
          <span class="page-number">صفحة 2 من 10</span>
        </div>
      </div>
    </section>

    <section class="page">
      <div class="content">
        <div class="section-title">التقدّم الحالي</div>
        <div class="grid-3">
          <div class="stat-card"><div class="stat-label">الرئيسية</div><div class="stat-value">متاحة</div></div>
          <div class="stat-card"><div class="stat-label">المزادات المباشرة</div><div class="stat-value">متاحة</div></div>
          <div class="stat-card"><div class="stat-label">قائمة المزادات</div><div class="stat-value">متاحة</div></div>
          <div class="stat-card"><div class="stat-label">غرفة المزاد</div><div class="stat-value">متاحة</div></div>
          <div class="stat-card"><div class="stat-label">تفاصيل السيارة</div><div class="stat-value">متاحة</div></div>
          <div class="stat-card"><div class="stat-label">محفظة المستخدم</div><div class="stat-value">معاينة</div></div>
        </div>
        <div class="text-block">تم بناء تجربة تعرض السيارات المعروضة في المزادات، تعرض توقيتاتها، تتيح فتح صفحة السيارة، ومتابعة حالة المزايدات. كما توجد صفحات لحساب المستخدم ومراجعة القوائم المفضلة والبحث بالموقع.</div>
        <div class="grid-2">
          <div class="feature-card"><p class="feature-title">بحث وفلاتر</p><p class="feature-text">بحث متقدم ضمن المزادات حسب المدينة، النوع، وحالة المزاد.</p></div>
          <div class="feature-card"><p class="feature-title">قوائم المفضلة والمقارنة</p><p class="feature-text">يمكن حفظ سيارات للمراجعة لاحقاً ومقارنة نطاقها الرئيسي في عرض واحد.</p></div>
        </div>
        <div class="footer-page footer">
          <span>Current Progress</span>
          <span class="page-number">صفحة 3 من 10</span>
        </div>
      </div>
    </section>

    <section class="page">
      <div class="content">
        <div class="section-title">أهم الميزات الحالية</div>
        <div class="grid-2">
          <div class="feature-card"><p class="feature-title">عرض المزادات المباشرة</p><p class="feature-text">صفحة تعرض مزادات السيارة الحالية مع السعر، الوقت المتبقي، والخيار للدخول إلى المزاد.</p></div>
          <div class="feature-card"><p class="feature-title">غرفة مزاد تفاعلية</p><p class="feature-text">عرض حالة المزايدة، السعر الحالي، والبيانات الأساسية للسيارة في صفحة واحدة.</p></div>
          <div class="feature-card"><p class="feature-title">بيانات السيارة التفصيلية</p><p class="feature-text">بطاقات عرض معلومات السيارة، الفحص، والمواصفات الأساسية للمشتري.</p></div>
          <div class="feature-card"><p class="feature-title">محفظة مستخدم مبسطة</p><p class="feature-text">عرض رأس المال المتاح ومراقبة نشاط المستخدم في قسم خاص.</p></div>
        </div>
        <div class="screenshot"><img src="${images.auctions}" alt="صفحة المزادات" /></div>
        <div class="paragraphs">
          <p class="text-block">المنصة تحتوي على لوحة تحكم إدارية لعرض المزادات، السيارات، المستخدمين، والمحفظة، مما يساعد على إدارة المعلومات بدقة.</p>
        </div>
        <div class="footer-page footer">
          <span>Main Features</span>
          <span class="page-number">صفحة 4 من 10</span>
        </div>
      </div>
    </section>

    <section class="page">
      <div class="content">
        <div class="section-title">رحلة المستخدم</div>
        <div class="text-block">تجربة المستخدم في مزاد طار تتبع مساراً واضحاً من بداية الاطّلاع إلى الإضافة إلى المراقبة ثم الدخول في المزاد. الهدف أن يشعر المستخدم بثقة في اتخاذ قرار المزايدة على سيارة ما.</p>
        <ul>
          <li>البدء من صفحة السوق للاطلاع على المزادات المباشرة والقادمة.</li>
          <li>استخدام البحث والفلاتر لتحديد فئة السيارة أو المدينة.</li>
          <li>فتح صفحة السيارة لقراءة المواصفات وتقرير الفحص.</li>
          <li>متابعة حالة المزايدة الحالية والتاريخ المباشر.</li>
          <li>حفظ سيارات في المفضلة أو مقارنة خيارات مختلفة.</li>
        </ul>
        <div class="quote-box">المنصة تمنح المشتري القدرة على الاستعراض بسرعة واتخاذ قرار المدخلات دون الحاجة لتبديل مصادر متعددة للمعلومات.</div>
        <div class="footer-page footer">
          <span>User Journey</span>
          <span class="page-number">صفحة 5 من 10</span>
        </div>
      </div>
    </section>

    <section class="page">
      <div class="content">
        <div class="section-title">رؤية المنصة</div>
        <p class="text-block">مزاد طار مصممة لتصبح نظامًا متكاملاً لأسواق مزادات السيارات في المملكة، بحيث تجمع العرض، التقييم، متابعة المزادات، وإدارة البائعين ضمن تجربة واحدة.</p>
        <div class="grid-2">
          <div class="feature-card"><p class="feature-title">منصة سعرية موثوقة</p><p class="feature-text">تقديم معلومات واضحة عن السيارة وسجل المزاد لدعم قرار المزايد.</p></div>
          <div class="feature-card"><p class="feature-title">تجربة مراقبة متقدمة</p><p class="feature-text">متابعة حالة المزاد بشكل مستمر من خلال شاشة واحدة تناسب المشترين والمشرفين.</p></div>
        </div>
        <div class="text-block">الرؤية طويلة المدى تستهدف أن تجعل مزاد طار الوجهة الأولى لمن يبحث عن السرعة والجودة في سوق سيارات المزاد السعودي.</p>
        <div class="footer-page footer">
          <span>Platform Vision</span>
          <span class="page-number">صفحة 6 من 10</span>
        </div>
      </div>
    </section>

    <section class="page">
      <div class="content">
        <div class="section-title">المرحلة التالية من التطوير</div>
        <div class="pill-list">
          <span class="pill">سوق سيارات جاهزة</span>
          <span class="pill">محفظة رقمية حقيقية</span>
          <span class="pill">خيارات الدفع</span>
          <span class="pill">توثيق البائعين</span>
          <span class="pill">تنبيهات</span>
          <span class="pill">تطبيقات جوال</span>
          <span class="pill">نشر في بيئة الإنتاج</span>
          <span class="pill">تكامل تقارير الفحص</span>
        </div>
        <p class="text-block">هذه العناصر مخططة للمرحلة القادمة من المشروع، بهدف إضافة طبقة أعمق من الثقة والاعتمادية للمستخدمين والبائعين.</p>
        <div class="grid-2">
          <div>
            <p class="small-title">التركيز في المرحلة القادمة</p>
            <ul>
              <li>ربط المدفوعات الرقمية بالمحفظة.</li>
              <li>تمكين البائعين من التحقق الرسمي من هوية السيارة.</li>
              <li>إطلاق تجربة المزايدة على الأجهزة المحمولة.</li>
              <li>إطلاق النظام في بيئة تشغيل فعلية.</li>
            </ul>
          </div>
          <div>
            <p class="small-title">القيمة المتوقعة</p>
            <ul>
              <li>تخفيض الوقت اللازم للقرار التجاري.</li>
              <li>زيادة وضوح التدفقات المالية.</li>
              <li>تحسين ثقة المستخدمين في منصة واحدة.</li>
            </ul>
          </div>
        </div>
        <div class="footer-page footer">
          <span>Next Development Phase</span>
          <span class="page-number">صفحة 7 من 10</span>
        </div>
      </div>
    </section>

    <section class="page">
      <div class="content">
        <div class="section-title">لقطات من المشروع</div>
        <div class="screenshot"><img src="${images.home}" alt="الرئيسية" /></div>
        <div class="screenshot"><img src="${images.auctions}" alt="صفحة المزادات" /></div>
        <div class="screenshot"><img src="${images.vehicle}" alt="تفاصيل السيارة" /></div>
        <div class="screenshot"><img src="${images.auction}" alt="غرفة المزاد" /></div>
        <div class="screenshot"><img src="${images.wallet}" alt="عرض المحفظة" /></div>
        <div class="footer-page footer">
          <span>Screenshots</span>
          <span class="page-number">صفحة 8 من 10</span>
        </div>
      </div>
    </section>

    <section class="page">
      <div class="content">
        <div class="section-title">ملخص المشروع</div>
        <div class="text-block">المنصة حالياً جاهزة جزئياً لاستعراض مزادات السيارات وتقديم تجربة مستخدم متماسكة. الجزء الأكبر من التركيز تم على تجربة العرض والمعلومات والفحص، مع وجود أساس جيد للدخول في المزاد وإدارة الحساب.</p>
        <ul>
          <li>النقاط القوية: واجهة سهلة القراءة، معلومات السيارة واضحة، ومزادات مباشرة محسوبة.</li>
          <li>الاتجاه الحالي: تطوير منصة متكاملة للأخذ بالسيارات من العرض حتى البيع.</li>
          <li>الجاهزية: نسخة استعراضية مع عناصر حقيقية من عرض المزادات وحساب المستخدم.</li>
        </ul>
        <div class="footer-page footer">
          <span>Project Summary</span>
          <span class="page-number">صفحة 9 من 10</span>
        </div>
      </div>
    </section>

    <section class="page">
      <div class="content">
        <div class="section-heading">رسالة ختامية</div>
        <p class="text-block">نشكر صاحب المشروع أبو سلطان على الثقة. هذا العرض مهيأ ليشرح التجربة الحالية ورؤية المنصة قبل التزامنا بالمرحلة التالية من التطوير.</p>
        <div class="feature-card" style="margin-top:20px;">
          <p class="feature-title">الدعوة للعمل</p>
          <p class="feature-text">ندعو إلى قراءة هذه النسخة ثم تبادل الملاحظات قبل بدء المرحلة القادمة، لكي نجعل الخطوة القادمة دقيقة وموجهة للمستخدم السعودي.</p>
        </div>
        <div class="footer-page footer">
          <span>Closing Message</span>
          <span class="page-number">صفحة 10 من 10</span>
        </div>
      </div>
    </section>
  </body>
</html>`;

writeFileSync(htmlPath, html, 'utf8');

async function createPdf() {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });
    await page.pdf({ path: pdfPath, format: 'A4', printBackground: true, margin: { top: '22mm', bottom: '22mm', left: '20mm', right: '20mm' } });
  } finally {
    await browser.close();
  }
}

createPdf().then(() => {
  console.log('PDF generated:', pdfPath);
}).catch((error) => {
  console.error(error);
  process.exit(1);
});
