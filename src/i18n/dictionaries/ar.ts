export const ar = {
  brand: "مزاد طار",
  tagline: "مزادات سيارات",
  nav: {
    home: "الرئيسية",
    auctions: "المزادات",
    live: "مزادات حية",
    submit: "أضف سيارتك",
    wallet: "المحفظة",
    how: "كيف يعمل",
    services: "الخدمات",
    about: "من نحن",
    contact: "تواصل",
    login: "دخول",
    register: "تسجيل",
    profile: "حسابي",
    myBids: "مزايداتي",
    myVehicles: "سياراتي",
    favorites: "المفضلة",
    notifications: "الإشعارات",
    dashboard: "لوحة المورد",
    admin: "الإدارة",
    help: "المساعدة",
    mainNav: "التنقل الرئيسي",
    openMenu: "فتح القائمة",
    closeMenu: "إغلاق القائمة",
  },
  common: {
    loading: "جاري التحميل…",
    comingSoon: "قريبًا",
    mockOnly: "بيانات تجريبية",
    viewAll: "الكل",
    back: "رجوع",
    sar: "ر.س",
    bids: "مزايدات",
    viewers: "مشاهد",
    start: "يبدأ",
    ends: "ينتهي",
    deposit: "عربون",
    currentBid: "المزايدة",
    startingBid: "البداية",
    placeBid: "زايد",
    details: "التفاصيل",
    time: {
      d: "ي",
      h: "س",
      m: "د",
      ended: "انتهى",
    },
    status: {
      live: "مباشر",
      upcoming: "قادم",
      ended: "منتهي",
      draft: "مسودة",
    },
    condition: {
      excellent: "ممتازة",
      good: "جيدة",
      fair: "مقبولة",
      salvage: "تشليح",
    },
  },
  home: {
    heroTitle: "مزادات سيارات حية",
    heroSub: "ادخل المزاد أو أضف سيارتك.",
    heroLiveCount: "مباشر الآن",
    ctaBrowse: "المزادات الحية",
    ctaSubmit: "أضف سيارة",
    liveSection: "مزادات حية",
    upcomingSection: "مزادات قادمة",
    featuredSection: "سيارات معروضة",
    servicesTitle: "اختصارات",
    svcAuctions: "المزادات",
    svcSubmit: "أضف سيارة",
    svcWallet: "المحفظة",
    svcHow: "كيف يعمل",
    svcHelp: "المساعدة",
    svcMyBids: "مزايداتي",
    whyTitle: "لماذا مزاد طار",
    why1: "سيارات فقط",
    why2: "أفراد ومعارض وشركات",
    why3: "مزايدة واضحة وسهلة",
  },
  footer: {
    rights: "جميع الحقوق محفوظة",
    privacy: "الخصوصية",
    terms: "الشروط",
    note: "بيانات تجريبية",
    colExplore: "استكشف",
    colAccount: "حسابك",
    colSupport: "الدعم",
    bandTitle: "أضف سيارتك للمزاد",
    bandSub: "ابدأ من هنا",
    bandCta: "أضف سيارة",
    scopeNote: "",
  },
  pages: {
    auctionsTitle: "المزادات",
    auctionsSub: "حية · قادمة · منتهية",
    auctionDetail: "تفاصيل المزاد",
    submitTitle: "أضف سيارتك",
    submitSub: "النموذج لاحقًا",
    walletTitle: "المحفظة",
    walletSub: "رصيد وعربون",
    howTitle: "كيف يعمل",
    aboutTitle: "من نحن",
    contactTitle: "تواصل",
    loginTitle: "تسجيل الدخول",
    registerTitle: "إنشاء حساب",
    profileTitle: "الملف الشخصي",
    myBidsTitle: "مزايداتي",
    myVehiclesTitle: "سياراتي",
    favoritesTitle: "المفضلة",
    notificationsTitle: "الإشعارات",
    servicesTitle: "الخدمات",
    helpTitle: "المساعدة",
    termsTitle: "الشروط",
    privacyTitle: "الخصوصية",
    dashboardTitle: "لوحة المورد",
    adminTitle: "الإدارة",
  },
  auth: {
    email: "البريد الإلكتروني",
    password: "كلمة المرور",
    newPassword: "كلمة المرور الجديدة",
    fullName: "الاسم الكامل",
    passwordHint: "6 أحرف على الأقل",
    loginSub: "ادخل بحسابك للمتابعة",
    registerSub: "أنشئ حسابًا بالبريد الإلكتروني",
    loginSubmit: "دخول",
    registerSubmit: "إنشاء حساب",
    forgotPassword: "نسيت كلمة المرور؟",
    noAccount: "ليس لديك حساب؟",
    hasAccount: "لديك حساب؟",
    registerLink: "سجّل الآن",
    loginLink: "تسجيل الدخول",
    resetTitle: "إعادة تعيين كلمة المرور",
    resetSub: "سنرسل رابطًا إلى بريدك",
    resetSubmit: "إرسال الرابط",
    resetSent: "تم إرسال الرابط إن وُجد الحساب",
    backToLogin: "العودة لتسجيل الدخول",
    updatePasswordTitle: "كلمة مرور جديدة",
    updatePasswordSub: "اختر كلمة مرور قوية",
    updatePasswordSubmit: "حفظ",
    passwordUpdated: "تم تحديث كلمة المرور",
    logout: "خروج",
    notConfigured: "Supabase غير مُعدّ بعد. أضف مفاتيح البيئة.",
    genericError: "حدث خطأ. حاول مرة أخرى.",
  },
};

export type Dictionary = {
  brand: string;
  tagline: string;
  nav: Record<keyof typeof ar.nav, string>;
  common: {
    loading: string;
    comingSoon: string;
    mockOnly: string;
    viewAll: string;
    back: string;
    sar: string;
    bids: string;
    viewers: string;
    start: string;
    ends: string;
    deposit: string;
    currentBid: string;
    startingBid: string;
    placeBid: string;
    details: string;
    time: Record<keyof typeof ar.common.time, string>;
    status: Record<keyof typeof ar.common.status, string>;
    condition: Record<keyof typeof ar.common.condition, string>;
  };
  home: Record<keyof typeof ar.home, string>;
  footer: Record<keyof typeof ar.footer, string>;
  pages: Record<keyof typeof ar.pages, string>;
  auth: Record<keyof typeof ar.auth, string>;
};
