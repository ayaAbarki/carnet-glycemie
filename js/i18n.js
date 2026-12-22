// Les 5 créneaux de mesure de la journée (ordre d'affichage).
export const SLOTS = ['jeun', 'dej', 'ecole', 'din', 'coucher'];

// Causes de déséquilibre (clés stockées). Les causes « repas » demandent le plat.
export const CAUSES = ['meal', 'skipped', 'sport', 'sick', 'insulin', 'stress', 'other'];
export const FOOD_CAUSES = ['meal', 'skipped'];

export const T = {
  fr: {
    appTitle: 'Carnet de glycémie',
    dose: 'Dose (U)', doseLbl: 'Dose', corrShort: 'Corr.', basal: 'Insuline lente du jour (U)', basalShort: 'lente',
    dayTotal: 'Total insuline du jour', insulinCol: 'Insuline (U)',
    growthTitle: 'Poids et taille', weight: 'Poids (kg)', height: 'Taille (cm)', addGrowth: 'Ajouter une mesure',
    growthNone: 'Aucune mesure enregistrée.', badGrowth: 'Valeurs invalides (ex. 27.5 kg, 128 cm).',
    birthDate: 'Date de naissance', age: 'Âge', ageFmt: '{y} ans {m} mois', ageShort: '{y} a {m} m', bmi: 'IMC',
    visitsTitle: 'Croissance et insuline par visite', perDay: 'U/jour', perKg: 'U/kg/jour',
    insulinBox: 'Croissance et insuline', avgDaily: 'Dose totale moyenne', rapidAvg: 'rapide', corrAvg: 'correction', basalAvg: 'lente',
    insulinNote: 'Doses : moyenne des jours renseignés sur les 30 jours précédant chaque visite.',
    swipeHint: 'Glissez pour changer de jour',

    cause_meal: 'Repas ou goûter trop sucré', cause_skipped: 'Repas sauté ou insuffisant',
    cause_sport: 'Activité physique / sport', cause_sick: 'Maladie / fièvre',
    cause_insulin: 'Dose d’insuline oubliée ou inadaptée', cause_stress: 'Stress / émotion', cause_other: 'Autre…',
    causeNone: '— Choisir —', otherPh: 'Précisez la cause',
    food: 'Plat / aliment', foodPh: 'ex. msemen, jus, gâteau…',
    units: 'Unités de correction (insuline)', unitsShort: 'U',
    addFix: '+ Saisir la correction', edit: 'Modifier', done: 'OK',
    updateAvail: 'Nouvelle version disponible', updateNow: 'Mettre à jour',
    seeAll: 'Voir tout ({n})', seeLess: 'Réduire', hbaChart: 'Évolution de l’HbA1c', hbaHistory: 'Historique des résultats',
    pdfMaking: 'Création du PDF…', pdfDone: 'PDF téléchargé', pdfErr: 'Erreur lors de la création du PDF : ',
    version: 'Version', page: 'Page',

    nav_entry: 'Saisie', nav_history: 'Historique', nav_hba: 'Suivi', nav_pdf: 'PDF', nav_settings: 'Réglages',

    slot_jeun: 'À jeun', slot_dej: 'Avant déjeuner', slot_ecole: "Retour de l'école (16h)",
    slot_din: 'Avant dîner', slot_coucher: 'Avant de dormir',
    short_jeun: 'À jeun', short_dej: 'Av. déjeuner', short_ecole: '16h', short_din: 'Av. dîner', short_coucher: 'Coucher',

    today: "Aujourd'hui", goToday: "Revenir à aujourd'hui",
    addCorr: '+ Correction / cause', hideCorr: '− Masquer',
    afterCorr: 'Mesure après correction', cause: 'Cause du déséquilibre', causePh: 'Facultatif',
    hypo: 'Bas', hyper: 'Haut',
    saving: 'Enregistrement…', saved: 'Enregistré ✓',
    savedOffline: 'Enregistré sur l’appareil — synchronisé dès le retour du réseau',
    offline: 'Hors ligne',

    from: 'Du', to: 'Au', date: 'Date', loading: 'Chargement…',
    noData: 'Aucune mesure sur cette période.', tapToEdit: 'Touchez une ligne pour la modifier.',
    st_n: 'Mesures', st_mean: 'Moyenne', st_ok: 'Dans la cible', st_low: 'Hypos (< {low})', st_high: 'Hypers (> {high})',

    hbaTitle: 'Hémoglobine glyquée (HbA1c)', hbaAdd: 'Ajouter un résultat', hbaValue: 'Valeur (%)',
    hbaLast: 'Dernière', hbaPrev: 'Précédente', hbaDiff: 'Évolution', hbaNone: 'Aucun résultat enregistré.',
    add: 'Ajouter', del: 'Supprimer', confirmDel: 'Supprimer ce résultat ?', badHba: 'Valeur invalide (ex. 7.2).',

    pdfTitle: 'Relevé de glycémie', period: 'Période', patient: 'Enfant', targets: 'Cible',
    pdfHelp: 'Choisissez la période puis touchez « Télécharger le PDF ». Le fichier est enregistré dans vos téléchargements.',
    generate: 'Télécharger le PDF', last3m: '3 derniers mois', last1m: 'Dernier mois',
    includeHba: 'Inclure l’HbA1c', includeEmpty: 'Inclure les jours sans mesure',
    legend: 'En rouge : hors cible. « 250 → 140 » : mesure puis valeur après correction. Dose = insuline rapide du repas, Corr. = insuline de correction (unités).',
    generatedOn: 'Généré le', avgRow: 'Moyenne',

    childName: "Prénom de l'enfant", lowT: 'Seuil bas (mg/dL)', highT: 'Seuil haut (mg/dL)',
    thresholdsHelp: 'Les mesures en dessous du seuil bas ou au-dessus du seuil haut s’affichent en rouge.',
    save: 'Enregistrer', settingsSaved: 'Réglages enregistrés', badThresholds: 'Le seuil bas doit être inférieur au seuil haut.',
    language: 'Langue', account: 'Compte', logout: 'Se déconnecter',
    localMode: 'Mode local : les données restent sur cet appareil (Firebase n’est pas configuré).',
    backup: 'Sauvegarde', exportJson: 'Télécharger une sauvegarde', importJson: 'Restaurer une sauvegarde',
    confirmImport: 'Importer cette sauvegarde ? Les jours déjà présents seront remplacés.',
    imported: 'Sauvegarde importée', badFile: 'Fichier invalide',

    loginTitle: 'Connexion', loginHelp: 'Utilisez le même compte sur le téléphone et sur l’ordinateur.',
    email: 'E-mail', password: 'Mot de passe', signIn: 'Se connecter', signUp: 'Créer le compte',
    errLogin: 'E-mail ou mot de passe incorrect.', errWeak: 'Mot de passe trop court (6 caractères minimum).',
    errExists: 'Ce compte existe déjà : connectez-vous.', errNetwork: 'Pas de connexion internet.',
    errGeneric: 'Erreur : ',
    loadErr: 'Impossible de charger Firebase. La première ouverture nécessite une connexion internet.',
    causes: [
      'Repas ou goûter trop sucré', 'Activité physique / sport', 'Maladie / fièvre',
      'Dose d’insuline oubliée ou inadaptée', 'Stress / émotion', 'Repas sauté ou insuffisant'
    ]
  },

  ar: {
    appTitle: 'دفتر قياس السكر',
    dose: 'الجرعة (وحدة)', doseLbl: 'جرعة', corrShort: 'تصحيح', basal: 'الأنسولين البطيء لهذا اليوم (وحدة)', basalShort: 'بطيء',
    dayTotal: 'مجموع الأنسولين اليومي', insulinCol: 'الأنسولين (وحدة)',
    growthTitle: 'الوزن والطول', weight: 'الوزن (كغ)', height: 'الطول (سم)', addGrowth: 'إضافة قياس',
    growthNone: 'لا توجد قياسات مسجلة.', badGrowth: 'قيم غير صالحة (مثال: 27.5 كغ، 128 سم).',
    birthDate: 'تاريخ الازدياد', age: 'العمر', ageFmt: '{y} سنوات و{m} أشهر', ageShort: '{y} س {m} ش', bmi: 'مؤشر كتلة الجسم',
    visitsTitle: 'النمو والأنسولين حسب الزيارة', perDay: 'وحدة/يوم', perKg: 'وحدة/كغ/يوم',
    insulinBox: 'النمو والأنسولين', avgDaily: 'متوسط الجرعة اليومية', rapidAvg: 'سريع', corrAvg: 'تصحيح', basalAvg: 'بطيء',
    insulinNote: 'الجرعات: متوسط الأيام المسجلة خلال 30 يومًا قبل كل زيارة.',
    swipeHint: 'اسحب لتغيير اليوم',

    cause_meal: 'وجبة أو لمجة غنية بالسكر', cause_skipped: 'وجبة متروكة أو غير كافية',
    cause_sport: 'نشاط بدني / رياضة', cause_sick: 'مرض / حمى',
    cause_insulin: 'نسيان جرعة الأنسولين أو جرعة غير مناسبة', cause_stress: 'توتر / انفعال', cause_other: 'سبب آخر…',
    causeNone: '— اختر —', otherPh: 'حدد السبب',
    food: 'الطبق / الأكل', foodPh: 'مثال: مسمن، عصير، حلوى…',
    units: 'وحدات التصحيح (الأنسولين)', unitsShort: 'وحدة',
    addFix: '+ تسجيل التصحيح', edit: 'تعديل', done: 'تم',
    updateAvail: 'يتوفر إصدار جديد', updateNow: 'تحديث',
    seeAll: 'عرض الكل ({n})', seeLess: 'تصغير', hbaChart: 'تطور خزان السكر', hbaHistory: 'سجل النتائج',
    pdfMaking: 'جارٍ إنشاء ملف PDF…', pdfDone: 'تم تنزيل ملف PDF', pdfErr: 'خطأ أثناء إنشاء ملف PDF: ',
    version: 'الإصدار', page: 'صفحة',

    nav_entry: 'التسجيل', nav_history: 'السجل', nav_hba: 'المتابعة', nav_pdf: 'PDF', nav_settings: 'الإعدادات',

    slot_jeun: 'قبل الإفطار', slot_dej: 'قبل الغداء', slot_ecole: 'بعد العودة من المدرسة (16:00)',
    slot_din: 'قبل العشاء', slot_coucher: 'قبل النوم',
    short_jeun: 'قبل الإفطار', short_dej: 'قبل الغداء', short_ecole: '16:00', short_din: 'قبل العشاء', short_coucher: 'قبل النوم',

    today: 'اليوم', goToday: 'العودة إلى اليوم',
    addCorr: '+ تصحيح / سبب', hideCorr: '− إخفاء',
    afterCorr: 'القياس بعد التصحيح', cause: 'سبب الاختلال', causePh: 'اختياري',
    hypo: 'منخفض', hyper: 'مرتفع',
    saving: 'جارٍ الحفظ…', saved: 'تم الحفظ ✓',
    savedOffline: 'تم الحفظ على الجهاز — ستتم المزامنة عند عودة الاتصال',
    offline: 'غير متصل',

    from: 'من', to: 'إلى', date: 'التاريخ', loading: 'جارٍ التحميل…',
    noData: 'لا توجد قياسات في هذه الفترة.', tapToEdit: 'اضغط على سطر لتعديله.',
    st_n: 'عدد القياسات', st_mean: 'المعدل', st_ok: 'ضمن الهدف', st_low: 'انخفاض (< {low})', st_high: 'ارتفاع (> {high})',

    hbaTitle: 'خزان السكر (HbA1c)', hbaAdd: 'إضافة نتيجة', hbaValue: 'القيمة (%)',
    hbaLast: 'الأخيرة', hbaPrev: 'السابقة', hbaDiff: 'التطور', hbaNone: 'لا توجد نتائج مسجلة.',
    add: 'إضافة', del: 'حذف', confirmDel: 'حذف هذه النتيجة؟', badHba: 'قيمة غير صالحة (مثال: 7.2).',

    pdfTitle: 'سجل قياسات السكر في الدم', period: 'الفترة', patient: 'الطفل', targets: 'المجال المستهدف',
    pdfHelp: 'اختر الفترة ثم اضغط «تنزيل ملف PDF». يتم حفظ الملف في التنزيلات.',
    generate: 'تنزيل ملف PDF', last3m: 'آخر 3 أشهر', last1m: 'آخر شهر',
    includeHba: 'تضمين خزان السكر', includeEmpty: 'تضمين الأيام بدون قياس',
    legend: 'باللون الأحمر: خارج المجال المستهدف. «250 ← 140»: القياس ثم القيمة بعد التصحيح. جرعة = الأنسولين السريع للوجبة، تصحيح = أنسولين التصحيح (وحدات).',
    generatedOn: 'أُنشئ بتاريخ', avgRow: 'المعدل',

    childName: 'اسم الطفل', lowT: 'الحد الأدنى (mg/dL)', highT: 'الحد الأعلى (mg/dL)',
    thresholdsHelp: 'القياسات الأقل من الحد الأدنى أو الأعلى من الحد الأعلى تظهر باللون الأحمر.',
    save: 'حفظ', settingsSaved: 'تم حفظ الإعدادات', badThresholds: 'يجب أن يكون الحد الأدنى أقل من الحد الأعلى.',
    language: 'اللغة', account: 'الحساب', logout: 'تسجيل الخروج',
    localMode: 'الوضع المحلي: البيانات تبقى على هذا الجهاز (Firebase غير مُعد).',
    backup: 'نسخة احتياطية', exportJson: 'تنزيل نسخة احتياطية', importJson: 'استرجاع نسخة احتياطية',
    confirmImport: 'استيراد هذه النسخة؟ سيتم استبدال الأيام الموجودة.',
    imported: 'تم استيراد النسخة', badFile: 'ملف غير صالح',

    loginTitle: 'تسجيل الدخول', loginHelp: 'استعمل نفس الحساب على الهاتف وعلى الحاسوب.',
    email: 'البريد الإلكتروني', password: 'كلمة المرور', signIn: 'تسجيل الدخول', signUp: 'إنشاء حساب',
    errLogin: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.', errWeak: 'كلمة المرور قصيرة جدًا (6 أحرف على الأقل).',
    errExists: 'هذا الحساب موجود: سجّل الدخول.', errNetwork: 'لا يوجد اتصال بالإنترنت.',
    errGeneric: 'خطأ: ',
    loadErr: 'تعذر تحميل Firebase. الفتح الأول يتطلب اتصالًا بالإنترنت.',
    causes: [
      'وجبة أو لمجة غنية بالسكر', 'نشاط بدني / رياضة', 'مرض / حمى',
      'نسيان جرعة الأنسولين أو جرعة غير مناسبة', 'توتر / انفعال', 'وجبة متروكة أو غير كافية'
    ]
  }
};
