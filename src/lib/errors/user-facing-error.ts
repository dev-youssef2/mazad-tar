/**
 * Converts infrastructure/database errors into safe Arabic copy for customers.
 * Raw Supabase/PostgreSQL messages must never be rendered in customer UI.
 */
export function userFacingError(
  error: unknown,
  fallback = "تعذر إتمام العملية الآن. راجع البيانات وحاول مرة ثانية.",
): string {
  const value =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String(error.message)
        : typeof error === "string"
          ? error
          : "";
  const message = value.trim();

  if (!message) return fallback;

  const codedErrors: Array<[string, string]> = [
    ["not_authenticated", "سجّل الدخول أولًا لإتمام العملية."],
    ["forbidden", "ما عندك صلاحية لإتمام هذه العملية."],
    ["profile_privilege_change_forbidden", "لا يمكن تغيير صلاحيات الحساب من هذه الصفحة."],
    ["auction_not_found", "المزاد المطلوب غير موجود."],
    ["auction_not_live", "المزاد غير مفتوح الآن."],
    ["auction_not_started", "المزاد ما بدأ حتى الآن."],
    ["auction_ended", "انتهى وقت المزاد."],
    ["auction_expired", "انتهت صلاحية هذا المزاد."],
    ["auction_rules_locked", "لا يمكن تعديل شروط المزاد بعد بدايته."],
    ["bidder_not_eligible", "حسابك غير مؤهل للمزايدة حاليًا."],
    ["seller_cannot_bid", "ما تقدر تزايد على سيارتك."],
    ["seller_cannot_join", "ما تقدر تشارك في مزاد سيارتك."],
    ["deposit_not_reserved", "احجز العربون أولًا قبل المزايدة."],
    ["deposit_below_required", "العربون المحجوز أقل من المبلغ المطلوب."],
    ["insufficient_available", "رصيدك المتاح غير كافٍ لإتمام العملية."],
    ["insufficient_reserved", "الرصيد المحجوز غير كافٍ لإتمام العملية."],
    ["already_joined", "أنت مشارك بالفعل في هذا المزاد."],
    ["participation_exists", "لديك مشاركة قائمة بالفعل."],
    ["participation_not_found", "المشاركة المطلوبة غير موجودة."],
    ["session_not_joinable", "لا يمكن الانضمام إلى هذا المزاد الآن."],
    ["session_not_found", "جلسة المزاد غير موجودة."],
    ["vehicle_not_found", "السيارة المطلوبة غير موجودة."],
    ["vehicle_not_schedulable", "السيارة غير جاهزة لجدولة المزاد."],
    ["open_session_exists", "يوجد مزاد قائم لهذه السيارة بالفعل."],
    ["no_valid_bids", "لا توجد مزايدات صالحة لإتمام العملية."],
    ["winner_not_participating", "تعذر اعتماد الفائز لعدم وجود عربون محجوز."],
    ["refund_not_available", "الاسترداد غير متاح لهذه المشاركة."],
    ["refund_already_requested", "طلب الاسترداد مسجل وقيد المعالجة بالفعل."],
    ["refund_not_found", "طلب الاسترداد غير موجود."],
    ["payment_not_found", "سجل الدفع المطلوب غير موجود."],
    ["initial_not_paid", "الدفعة الأولى غير مسددة حتى الآن."],
    ["remaining_not_paid", "المبلغ المتبقي غير مسدد حتى الآن."],
    ["ownership_not_transferred", "لم يتم تسجيل نقل الملكية حتى الآن."],
    ["price_not_approved", "السعر لم يُعتمد من الإدارة حتى الآن."],
    ["reject_reason_required", "اكتب سبب الرفض قبل المتابعة."],
    ["not_pending", "الطلب لم يعد في حالة انتظار المراجعة."],
    ["not_waiting_seller", "المزاد لا ينتظر قرار البائع حاليًا."],
    ["idempotency_key_required", "تعذر تأكيد العملية بأمان. حدّث الصفحة وحاول مرة ثانية."],
    ["invalid_bid_amount", "قيمة المزايدة غير صحيحة."],
    ["invalid_bid", "بيانات المزايدة غير صحيحة."],
    ["invalid_amount", "المبلغ المدخل غير صحيح."],
    ["invalid_deposit_amount", "قيمة العربون غير صحيحة."],
    ["reserve_below_starting_bid", "السعر الاحتياطي يجب ألا يقل عن سعر بداية المزاد."],
    ["invalid_extension_rules", "إعدادات تمديد المزاد غير صحيحة."],
    ["illegal_transition", "لا يمكن تنفيذ هذه الخطوة في الحالة الحالية."],
    ["internal_rpc_only", "تعذر تنفيذ العملية من هذه الصفحة."],
  ];
  const coded = codedErrors.find(([code]) => message.toLowerCase().includes(code));
  if (coded) return coded[1];

  if (/row-level security|permission denied|42501|forbidden|not authorized/i.test(message)) {
    return "ما عندك صلاحية لإتمام هذه العملية، أو أن حالة الطلب تغيّرت.";
  }
  if (/out of range|22003|integer.*overflow|numeric field overflow/i.test(message)) {
    return "الرقم المدخل أكبر من الحد المسموح. اكتب رقمًا أصغر وتأكد من الخانة المحددة.";
  }
  if (/invalid input syntax.*(integer|numeric|date)|22P02|invalid_text_representation/i.test(message)) {
    return "إحدى القيم المدخلة غير صحيحة. استخدم أرقامًا صحيحة في خانات الأرقام.";
  }
  if (/check constraint|23514/i.test(message)) {
    return "إحدى القيم خارج النطاق المسموح. راجع الخانات الموضحة ثم حاول مرة ثانية.";
  }
  if (/duplicate key|unique constraint|23505/i.test(message)) {
    return "هذه البيانات مسجلة من قبل. راجع البيانات المدخلة ثم حاول مرة ثانية.";
  }
  if (/foreign key|23503/i.test(message)) {
    return "تعذر ربط البيانات المطلوبة. حدّث الصفحة ثم حاول مرة ثانية.";
  }
  if (/payload too large|file size|maximum.*size|413/i.test(message)) {
    return "حجم الملف أكبر من الحد المسموح. اختر ملفًا أصغر وحاول مرة ثانية.";
  }
  if (/mime|content.?type|unsupported.*(file|type)/i.test(message)) {
    return "صيغة الملف غير مدعومة. اختر إحدى الصيغ الموضحة بجانب زر الرفع.";
  }
  if (/failed to fetch|network|load failed|fetch failed|timeout/i.test(message)) {
    return "تعذر الاتصال بالخدمة. تحقق من الإنترنت ثم حاول مرة ثانية.";
  }
  if (/schema cache|PGRST/i.test(message)) {
    return "الخدمة تُحدّث بياناتها الآن. حدّث الصفحة ثم حاول مرة ثانية.";
  }

  // Messages deliberately raised by our validation/services are already Arabic.
  if (/\p{Script=Arabic}/u.test(message)) return message;

  return fallback;
}
