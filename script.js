/* ==========================================================================
   Mazhar Mehmood Wood Works (مظہر محمود ووڈ ورکس)
   Interactive Bilingual (Urdu RTL / English LTR), Gallery, Estimate & WhatsApp JS
   ========================================================================== */

const WHATSAPP_NUMBER = "923451530536";
const SUPABASE_URL = "https://nhltyxriumvhxgyrbqea.supabase.co";
const SUPABASE_KEY = "sb_publishable_i0xwOwquilUaX2HH41upeg_dBj_eXV0";

const supabaseClient =
  typeof window !== "undefined" && window.supabase
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

async function ensureCustomerSession() {
  if (!supabaseClient) return null;
  try {
    const { data: sessionData } = await supabaseClient.auth.getSession();
    if (sessionData?.session?.user) {
      return sessionData.session.user;
    }
    const { data: anonData, error } = await supabaseClient.auth.signInAnonymously();
    if (error) {
      console.warn("Supabase anonymous auth:", error.message);
      return null;
    }
    return anonData?.user || null;
  } catch (err) {
    console.warn("Supabase auth error:", err);
    return null;
  }
}

async function loadCatalogFromSupabase() {
  if (!supabaseClient) return;
  try {
    const [catRes, prodRes] = await Promise.all([
      supabaseClient
        .from("categories")
        .select("id, slug, name_en, name_ur, display_order")
        .order("display_order", { ascending: true }),
      supabaseClient
        .from("products")
        .select("id, category_id, slug, title_en, title_ur, description_en, description_ur, image_url, specs_en, specs_ur, is_available, categories(slug, name_en, name_ur)")
        .eq("is_available", true)
        .order("id", { ascending: true })
    ]);

    if (catRes.error) {
      console.warn("Supabase categories fetch:", catRes.error.message);
    }
    if (prodRes.error) {
      console.warn("Supabase products fetch:", prodRes.error.message);
      return;
    }

    if (Array.isArray(prodRes.data) && prodRes.data.length > 0) {
      const mapped = prodRes.data.map((row) => ({
        id: String(row.id),
        category: row.categories?.slug || "interior",
        image: row.image_url || "images/complete-interior.jpg",
        title: {
          ur: row.title_ur || row.title_en || "ووڈ ڈیزائن",
          en: row.title_en || "Wood Design"
        },
        catLabel: {
          ur: row.categories?.name_ur || row.categories?.name_en || "ڈیزائن",
          en: row.categories?.name_en || "Design"
        },
        desc: {
          ur: row.description_ur || row.description_en || "",
          en: row.description_en || ""
        },
        specs: {
          ur: Array.isArray(row.specs_ur) ? row.specs_ur : [],
          en: Array.isArray(row.specs_en) ? row.specs_en : []
        }
      }));
      galleryItems.splice(0, galleryItems.length, ...mapped);
      renderGallery(currentFilter);
    }
  } catch (err) {
    console.warn("Supabase catalog error:", err);
  }
}

async function submitOrderToSupabase(d) {
  if (!supabaseClient) return { ok: false, error: "Supabase client unavailable" };
  try {
    const user = await ensureCustomerSession();
    if (!user) {
      return { ok: false, error: "Customer auth session unavailable (enable Anonymous Sign-Ins or login)" };
    }

    const { data: orderRow, error: orderErr } = await supabaseClient
      .from("orders")
      .insert([
        {
          user_id: user.id,
          customer_name: d.name,
          customer_phone: d.phone,
          area: d.area,
          status: "pending",
          notes: d.notes,
          language: currentLang
        }
      ])
      .select("id")
      .single();

    if (orderErr) {
      console.warn("Supabase orders insert:", orderErr.message);
      return { ok: false, error: orderErr.message };
    }

    const orderItems = [];
    if (d.doors && !d.doors.includes("0")) {
      orderItems.push({ order_id: orderRow.id, item_title: "Wooden Doors", dimensions: d.doors, quantity: 1 });
    }
    if (d.kitchen && !d.kitchen.toLowerCase().includes("not needed") && !d.kitchen.includes("ضرورت نہیں")) {
      orderItems.push({ order_id: orderRow.id, item_title: "Kitchen Design", dimensions: d.kitchen, quantity: 1 });
    }
    if (d.wardrobe && d.wardrobe !== "-") {
      orderItems.push({ order_id: orderRow.id, item_title: "Wardrobe Design", dimensions: d.wardrobe, quantity: 1 });
    }
    if (d.media && d.media !== "-") {
      orderItems.push({ order_id: orderRow.id, item_title: "Media Wall", dimensions: d.media, quantity: 1 });
    }
    d.checkedTypes.forEach((workType) => {
      orderItems.push({ order_id: orderRow.id, item_title: workType, dimensions: "Custom", quantity: 1 });
    });

    if (orderItems.length === 0) {
      orderItems.push({ order_id: orderRow.id, item_title: "General Woodwork Estimate", dimensions: "Custom", quantity: 1, notes: d.notes });
    }

    const { error: itemsErr } = await supabaseClient.from("order_items").insert(orderItems);
    if (itemsErr) {
      console.warn("Supabase order_items insert:", itemsErr.message);
      return { ok: false, error: itemsErr.message };
    }

    return { ok: true, orderId: orderRow.id };
  } catch (err) {
    console.warn("Supabase order error:", err);
    return { ok: false, error: String(err) };
  }
}
async function saveToSupabase(table, payload) {
  if (!supabaseClient) return { ok: false, error: "Supabase client unavailable" };
  try {
    const { error } = await supabaseClient.from(table).insert([payload]);
    if (error) {
      console.warn(`Supabase insert (${table}):`, error.message);
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    console.warn(`Supabase error (${table}):`, err);
    return { ok: false, error: String(err) };
  }
}

const translations = {
  ur: {
    topLocation: "مین سنگھوئی، جہلم، پنجاب، پاکستان",
    brandName: "مظہر محمود ووڈ ورکس",
    brandSub: "Mazhar Mehmood Wood Works",
    navHome: "ہوم",
    navDoors: "دروازے",
    navKitchens: "کچن",
    navWardrobes: "وارڈروب",
    navMedia: "میڈیا والز",
    navWalls: "وال ڈیزائن",
    navInterior: "مکمل انٹیریئر",
    navGallery: "گیلری",
    navEstimate: "آن لائن تخمینہ",
    navContact: "رابطہ",
    btnGetEstimate: "تخمینہ حاصل کریں",

    heroBadge: "مین سنگھوئی، جہلم — پریمیم ووڈ کرافٹ اور لگژری انٹیریئر",
    heroTitle: "مظہر محمود ووڈ ورکس",
    heroTitleSub: "Mazhar Mehmood Wood Works",
    heroTagline: "لکڑی کے خوبصورت ڈیزائن، آپ کے خوابوں کا گھر",
    heroDesc:
      "مضبوط و پائیدار لکڑی کے دروازے، ماڈرن کچن، لگژری وارڈروب، میڈیا والز، وال پینلنگ اور مکمل گھر کا انٹیریئر — ماہر کاریگری اور نفیس فنشنگ کے ساتھ۔",
    btnExplore: "ڈیزائن دیکھیں",
    btnWhatsapp: "واٹس ایپ پر رابطہ کریں",
    hl1Title: "معیاری لکڑی اور کاریگری",
    hl1Sub: "دیودار، شیشم، اخروٹ اور پریمیم بورڈ",
    hl2Title: "مفت سائٹ وزٹ اور پیمائش",
    hl2Sub: "سنگھوئی، جہلم، دینہ، نتھوالہ اور چتالہ",
    hl3Title: "کسٹم ڈیزائن اور فنشنگ",
    hl3Sub: "آپ کے گھر کی مناسبت سے مکمل تیاری",

    doorsTag: "خالص لکڑی اور سی این سی",
    doorsEyebrow: "کیٹیگری 01",
    doorsTitle: "لکڑی کے دروازے",
    doorsDesc:
      "گھر کی شان اور مضبوطی کا آغاز خوبصورت دروازوں سے ہوتا ہے۔ ہم ہر قسم کے کلاسک، جدید اور سی این سی تراشیدہ دروازے مکمل چوکھٹ سمیت تیار کرتے ہیں۔",
    btnViewDoorsGallery: "دروازوں کی گیلری دیکھیں",
    btnOrderEstimate: "تخمینہ لگوائیں",

    kitchensTag: "ماڈیولر اور لگژری کچن",
    kitchensEyebrow: "کیٹیگری 02",
    kitchensTitle: "کچن ڈیزائن",
    kitchensDesc:
      "خوبصورتی، صفائی اور جدید اسٹوریج کا بہترین امتزاج۔ ہم آپ کے کچن کی جگہ کے مطابق پائیدار اور واٹر ریسسٹنٹ ماڈیولر کچن ڈیزائن کرتے ہیں۔",
    btnViewKitchensGallery: "کچن گیلری دیکھیں",

    wardrobesTag: "جدید اسٹوریج اور فنشنگ",
    wardrobesEyebrow: "کیٹیگری 03",
    wardrobesTitle: "وارڈروب ڈیزائن",
    wardrobesDesc:
      "بیڈروم کی خوبصورتی میں چار چاند لگانے والی جدید الماریاں۔ نرم کلوزنگ قبضے، ایل ای ڈی لائٹنگ اور کشادہ اسٹوریج کے ساتھ کسٹم وارڈروبس۔",
    btnViewWardrobesGallery: "وارڈروب گیلری دیکھیں",

    mediaTag: "ایل ای ڈی اور فلوٹنگ یونٹس",
    mediaEyebrow: "کیٹیگری 04",
    mediaTitle: "میڈیا والز",
    mediaDesc:
      "لاؤنج اور لیونگ روم کا مرکزِ نگاہ۔ پوشیدہ وائرنگ، وارم ایل ای ڈی بیک لائٹنگ اور خوبصورت ووڈن پینلز کے ساتھ جدید ٹی وی میڈیا والز۔",
    btnViewMediaGallery: "میڈیا وال گیلری دیکھیں",

    wallsTag: "وال کلیڈنگ اور سیلنگ",
    wallsEyebrow: "کیٹیگری 05",
    wallsTitle: "لکڑی کی دیواروں کے ڈیزائن",
    wallsDesc:
      "سادہ دیواروں کو شاہکار میں بدلیں۔ بیڈروم کی فیچر وال، لیونگ روم کی آرائشی وال کلیڈنگ اور لکڑی کی خوبصورت سیلنگ کے جدید ڈیزائن۔",
    btnViewWallsGallery: "وال ڈیزائن گیلری دیکھیں",

    interiorTag: "مکمل ٹرن کی ووڈ ورک",
    interiorEyebrow: "کیٹیگری 06",
    interiorTitle: "مکمل انٹیریئر اور ووڈ ورک",
    interiorDesc:
      "نئے گھر کی تعمیر ہو یا تزئین و آرائش، ہم پورے گھر کا لکڑی کا کام یکساں تھیم، بہترین رنگ و روغن اور پائیدار معیار کے ساتھ مکمل کرتے ہیں۔",
    btnViewInteriorGallery: "انٹیریئر گیلری دیکھیں",

    galleryEyebrow: "ہمارے منتخب شاہکار",
    galleryTitle: "ڈیزائن گیلری",
    gallerySubtitle:
      "ہر کیٹیگری کے بہترین ڈیزائن دیکھیں، تصویر پر کلک کر کے بڑا منظر دیکھیں یا تفصیلات حاصل کریں۔",
    filterAll: "تمام ڈیزائن",
    filterDoors: "لکڑی کے دروازے",
    filterKitchens: "کچن ڈیزائن",
    filterWardrobes: "وارڈروب ڈیزائن",
    filterMedia: "میڈیا والز",
    filterWalls: "وال ڈیزائن",
    filterInterior: "مکمل انٹیریئر",
    btnViewDetails: "تفصیل دیکھیں",
    btnPreview: "بڑا منظر",
    btnInquireDesign: "اس ڈیزائن کے بارے میں پوچھیں",

    estEyebrow: "مفت تخمینہ حاصل کریں",
    estTitle: "آن لائن تخمینہ سسٹم",
    estSubtitle:
      "اپنی ضرورت کے مطابق تفصیلات منتخب کریں اور براہِ راست واٹس ایپ پر تخمینہ کی درخواست بھیجیں۔",
    estNameLabel: "آپ کا نام *",
    estNamePh: "مثال: احمد علی",
    estPhoneLabel: "فون / واٹس ایپ نمبر *",
    estAreaLabel: "علاقہ / شہر *",
    areaSanghoi: "سنگھوئی (Sanghoi)",
    areaJhelum: "جہلم (Jhelum)",
    areaDina: "دینہ (Dina)",
    areaNathwala: "نتھوالہ (Nathwala)",
    areaChatala: "چتالہ (Chatala)",
    areaOther: "گردونواح / دیگر علاقہ",
    estDoorsLabel: "دروازوں کی تعداد (Door Quantity)",
    optNone: "ضرورت نہیں (0)",
    doors1_3: "1 سے 3 دروازے",
    doors4_7: "4 سے 7 دروازے",
    doors8_12: "8 سے 12 دروازے",
    doors13Plus: "13 یا زائد (مکمل گھر)",
    estKitchenLabel: "کچن کا سائز (Kitchen Size)",
    kitchenSmall: "چھوٹا (تقریباً 8x10 فٹ)",
    kitchenMedium: "درمیانہ (10x12 فٹ - L یا U شیپ)",
    kitchenLarge: "بڑا / آئی لینڈ کچن (12x16+ فٹ)",
    optCustom: "کسٹم پیمائش درکار ہے",
    estWardrobeLabel: "وارڈروب کی پیمائش (Wardrobe Dimensions)",
    estWardrobePh: "مثال: 8x9 فٹ یا 2 کمرے",
    estMediaLabel: "میڈیا وال کی پیمائش (Media Wall Dimensions)",
    estMediaPh: "مثال: 10x8 فٹ ایل ای ڈی وال",
    estInteriorLabel: "انٹیریئر ورک کی نوعیت (Interior Work Type)",
    chkDoors: "لکڑی کے دروازے اور چوکھٹیں",
    chkKitchen: "ماڈیولر کچن",
    chkWardrobe: "وارڈروب / الماریاں",
    chkMedia: "میڈیا وال / ٹی وی یونٹ",
    chkWallPanel: "وال پینلنگ اور ووڈن سیلنگ",
    chkComplete: "مکمل گھر کا انٹیریئر",
    estNotesLabel: "اضافی تفصیلات یا لکڑی کی پسند (Additional Requirements)",
    estNotesPh: "لکڑی کی قسم (دیودار، شیشم، اخروٹ، یو وی شیٹ) یا کوئی خاص ڈیزائن نوٹ لکھیں...",
    priceDisclaimer:
      "اہم نوٹ: حتمی قیمتیں موقع پر پیمائش، منتخب کردہ لکڑی/میٹریل اور ڈیزائن کی باریکیوں پر منحصر ہوتی ہیں۔",
    priceDisclaimerShort: "حتمی قیمت پیمائش، میٹریل اور ڈیزائن پر منحصر ہے۔",
    btnSendEstimate: "واٹس ایپ پر تخمینہ کی درخواست بھیجیں",
    summaryTitle: "آپ کی منتخب کردہ تفصیلات",
    summaryHint: "فارم پُر کرتے ہی یہاں خلاصہ نظر آئے گا:",
    summaryDirectCall: "فوری مشورے کے لیے کال کریں:",

    contactEyebrow: "ہم سے جڑیں",
    contactTitle: "رابطہ اور لوکیشن",
    contactSubtitle:
      "اپنے گھر یا دفتر کے ووڈ ورک کے لیے آج ہی رابطہ کریں یا ہماری ورکشاپ تشریف لائیں۔",
    contactCardTitle: "مظہر محمود ووڈ ورکس",
    locLabel: "مرکزی پتہ:",
    locValue: "مین سنگھوئی، جہلم، پنجاب، پاکستان",
    serviceAreasLabel: "سروس کے علاقے:",
    serviceAreasValue: "سنگھوئی، جہلم، دینہ، نتھوالہ، چتالہ اور گردونواح کے تمام علاقے",
    waLabel: "واٹس ایپ:",
    phoneLabel: "فون نمبر:",
    btnWhatsappDirect: "واٹس ایپ چیٹ",
    btnCallDirect: "ابھی کال کریں",
    inquiryTitle: "پیغام یا استفسار بھیجیں",
    cNameLabel: "نام *",
    cNamePh: "آپ کا پورا نام",
    cPhoneLabel: "فون نمبر *",
    cMsgLabel: "آپ کا پیغام *",
    cMsgPh: "اپنے مطلوبہ کام یا ڈیزائن کے بارے میں لکھیں...",
    btnSendInquiry: "واٹس ایپ پر پیغام بھیجیں",
    mapTitle: "گوگل میپس لوکیشن — مین سنگھوئی، جہلم",
    mapSub: "Sanghoi, Jhelum, Punjab, Pakistan",
    btnOpenMap: "گوگل میپس میں کھولیں",

    footerNavTitle: "ویب سائٹ لنکس",
    footerAreasTitle: "سروس کے علاقے",
    footerContactTitle: "براہِ راست رابطہ",
    footerCopy: "© 2026 مظہر محمود ووڈ ورکس (Mazhar Mehmood Wood Works)۔ جملہ حقوق محفوظ ہیں۔"
  },

  en: {
    topLocation: "Main Sanghoi, Jhelum, Punjab, Pakistan",
    brandName: "Mazhar Mehmood Wood Works",
    brandSub: "مظہر محمود ووڈ ورکس",
    navHome: "Home",
    navDoors: "Doors",
    navKitchens: "Kitchens",
    navWardrobes: "Wardrobes",
    navMedia: "Media Walls",
    navWalls: "Wall Designs",
    navInterior: "Complete Interior",
    navGallery: "Gallery",
    navEstimate: "Online Estimate",
    navContact: "Contact",
    btnGetEstimate: "Get Estimate",

    heroBadge: "Main Sanghoi, Jhelum — Premium Woodcraft & Luxury Interiors",
    heroTitle: "Mazhar Mehmood Wood Works",
    heroTitleSub: "مظہر محمود ووڈ ورکس",
    heroTagline: "Exquisite Wood Designs, The Home of Your Dreams",
    heroDesc:
      "Durable solid wooden doors, modern modular kitchens, luxury wardrobes, LED media walls, decorative wall paneling, and complete home interiors crafted with master precision.",
    btnExplore: "Explore Designs",
    btnWhatsapp: "Contact on WhatsApp",
    hl1Title: "Premium Timber & Craft",
    hl1Sub: "Deodar, Sheesham, Walnut & High-Grade Boards",
    hl2Title: "Free Site Visit & Measurement",
    hl2Sub: "Sanghoi, Jhelum, Dina, Nathwala & Chatala",
    hl3Title: "Custom Design & Finishing",
    hl3Sub: "Tailored craftsmanship for your home",

    doorsTag: "Solid Wood & CNC Craft",
    doorsEyebrow: "Category 01",
    doorsTitle: "Wooden Doors",
    doorsDesc:
      "The grandeur and security of your home begins with finely crafted doors. We build classic, modern, carved, and CNC wooden doors complete with seasoned door frames.",
    btnViewDoorsGallery: "View Doors Gallery",
    btnOrderEstimate: "Request Estimate",

    kitchensTag: "Modular & Luxury Kitchens",
    kitchensEyebrow: "Category 02",
    kitchensTitle: "Kitchen Designs",
    kitchensDesc:
      "A refined blend of elegance, hygiene, and smart storage. We design moisture-resistant modular kitchens tailored precisely to your kitchen layout.",
    btnViewKitchensGallery: "View Kitchens Gallery",

    wardrobesTag: "Smart Storage & Finishing",
    wardrobesEyebrow: "Category 03",
    wardrobesTitle: "Wardrobe Designs",
    wardrobesDesc:
      "Elevate your bedroom with custom-built wardrobes featuring soft-close hardware, integrated LED lighting, and spacious organized compartments.",
    btnViewWardrobesGallery: "View Wardrobes Gallery",

    mediaTag: "LED & Floating Units",
    mediaEyebrow: "Category 04",
    mediaTitle: "Media Walls",
    mediaDesc:
      "The centerpiece of your lounge and living area. Sleek TV media walls with concealed wiring, warm LED backlighting, and custom wood slats.",
    btnViewMediaGallery: "View Media Walls Gallery",

    wallsTag: "Cladding & Wooden Ceilings",
    wallsEyebrow: "Category 05",
    wallsTitle: "Wooden Wall Designs",
    wallsDesc:
      "Transform plain walls into architectural statements with bedroom feature walls, decorative wood cladding, and custom wooden ceiling designs.",
    btnViewWallsGallery: "View Wall Designs Gallery",

    interiorTag: "Complete Turnkey Woodwork",
    interiorEyebrow: "Category 06",
    interiorTitle: "Complete Interior & Woodwork",
    interiorDesc:
      "Whether building a new residence or renovating, we deliver unified whole-home woodwork with consistent themes, luxury polish, and lasting durability.",
    btnViewInteriorGallery: "View Interior Gallery",

    galleryEyebrow: "Our Curated Portfolio",
    galleryTitle: "Design Gallery",
    gallerySubtitle:
      "Browse designs across every category. Click any photograph for a larger preview or view full specifications.",
    filterAll: "All Designs",
    filterDoors: "Wooden Doors",
    filterKitchens: "Kitchen Designs",
    filterWardrobes: "Wardrobe Designs",
    filterMedia: "Media Walls",
    filterWalls: "Wall Designs",
    filterInterior: "Complete Interior",
    btnViewDetails: "View Details",
    btnPreview: "Preview",
    btnInquireDesign: "Inquire About This Design",

    estEyebrow: "Free Consultation",
    estTitle: "Online Estimate System",
    estSubtitle:
      "Select your project requirements below and send your estimate request directly via WhatsApp.",
    estNameLabel: "Your Name *",
    estNamePh: "e.g. Ahmed Ali",
    estPhoneLabel: "Phone / WhatsApp Number *",
    estAreaLabel: "Area / City *",
    areaSanghoi: "Sanghoi",
    areaJhelum: "Jhelum",
    areaDina: "Dina",
    areaNathwala: "Nathwala",
    areaChatala: "Chatala",
    areaOther: "Surrounding Area",
    estDoorsLabel: "Door Quantity",
    optNone: "Not Needed (0)",
    doors1_3: "1 to 3 Doors",
    doors4_7: "4 to 7 Doors",
    doors8_12: "8 to 12 Doors",
    doors13Plus: "13+ Doors (Full House)",
    estKitchenLabel: "Kitchen Size",
    kitchenSmall: "Small (approx. 8x10 ft)",
    kitchenMedium: "Medium (10x12 ft - L or U Shape)",
    kitchenLarge: "Large / Island Kitchen (12x16+ ft)",
    optCustom: "Custom Measurement Needed",
    estWardrobeLabel: "Wardrobe Dimensions",
    estWardrobePh: "e.g. 8x9 ft or 2 Bedrooms",
    estMediaLabel: "Media Wall Dimensions",
    estMediaPh: "e.g. 10x8 ft LED Wall",
    estInteriorLabel: "Interior Work Type",
    chkDoors: "Wooden Doors & Frames",
    chkKitchen: "Modular Kitchen",
    chkWardrobe: "Wardrobes / Closets",
    chkMedia: "Media Wall / TV Unit",
    chkWallPanel: "Wall Paneling & Wooden Ceiling",
    chkComplete: "Complete Home Interior",
    estNotesLabel: "Additional Requirements & Wood Preference",
    estNotesPh: "Specify wood preference (Deodar, Sheesham, Walnut, UV Sheet) or design notes...",
    priceDisclaimer:
      "Important Note: Final prices depend on exact on-site measurements, selected wood/materials, and design complexity.",
    priceDisclaimerShort: "Final prices depend on measurements, materials, and design.",
    btnSendEstimate: "Send Estimate Request on WhatsApp",
    summaryTitle: "Your Selected Details",
    summaryHint: "Live summary updates as you fill out the form:",
    summaryDirectCall: "Call for immediate consultation:",

    contactEyebrow: "Get In Touch",
    contactTitle: "Contact & Location",
    contactSubtitle:
      "Reach out today for your home or office woodwork project, or visit our workshop in Sanghoi, Jhelum.",
    contactCardTitle: "Mazhar Mehmood Wood Works",
    locLabel: "Main Location:",
    locValue: "Main Sanghoi, Jhelum, Punjab, Pakistan",
    serviceAreasLabel: "Service Areas:",
    serviceAreasValue: "Sanghoi, Jhelum, Dina, Nathwala, Chatala and surrounding areas",
    waLabel: "WhatsApp:",
    phoneLabel: "Phone:",
    btnWhatsappDirect: "WhatsApp Chat",
    btnCallDirect: "Call Now",
    inquiryTitle: "Send a Message / Inquiry",
    cNameLabel: "Name *",
    cNamePh: "Your full name",
    cPhoneLabel: "Phone Number *",
    cMsgLabel: "Your Message *",
    cMsgPh: "Describe the woodwork or design you are looking for...",
    btnSendInquiry: "Send Message via WhatsApp",
    mapTitle: "Google Maps Location — Main Sanghoi, Jhelum",
    mapSub: "Sanghoi, Jhelum, Punjab, Pakistan",
    btnOpenMap: "Open in Google Maps",

    footerNavTitle: "Navigation Links",
    footerAreasTitle: "Service Areas",
    footerContactTitle: "Direct Contact",
    footerCopy: "© 2026 Mazhar Mehmood Wood Works. All rights reserved."
  }
};

const listTranslations = {
  ur: {
    doorsList: [
      "مین انٹرنس دروازے (Main Entrance Doors)",
      "بیڈروم کے دروازے (Bedroom Doors)",
      "ڈبل دروازے (Double Doors)",
      "تراشیدہ / کاروڈ دروازے (Carved Doors)",
      "سی این سی دروازے (CNC Doors)",
      "ماڈرن دروازے (Modern Doors)",
      "کلاسک دروازے (Classic Doors)",
      "شیشے اور لکڑی کے کمبینیشن دروازے (Glass Combination Doors)",
      "مضبوط چوکھٹیں اور مکمل ڈور سیٹس (Door Frames & Complete Sets)"
    ],
    kitchensList: [
      "ماڈرن کچن (Modern Kitchens)",
      "ماڈیولر کچن (Modular Kitchens)",
      "ایل شیپ کچن (L-Shaped Kitchens)",
      "یو شیپ کچن (U-Shaped Kitchens)",
      "آئی لینڈ کچن (Island Kitchens)",
      "لکڑی کی خوبصورت کیبنٹس (Wooden Cabinets)",
      "اسمارٹ کچن اسٹوریج اور دراز (Kitchen Storage & Drawers)"
    ],
    wardrobesList: [
      "سلائیڈنگ وارڈروب (Sliding Wardrobes)",
      "ہنجڈ / پٹوں والی وارڈروب (Hinged Wardrobes)",
      "ماڈرن بیڈروم وارڈروب (Modern Bedroom Wardrobes)",
      "مکمل دیوار والی وارڈروب (Full-Wall Wardrobes)",
      "واک ان کلوزٹ (Walk-in Closets)",
      "لگژری اسٹوریج کیبنٹس (Luxury Storage Cabinets)"
    ],
    mediaList: [
      "ماڈرن ٹی وی والز (Modern TV Walls)",
      "لکڑی کے ٹی وی پینلز (Wooden TV Panels)",
      "لگژری ٹی وی یونٹس (Luxury TV Units)",
      "ایل ای ڈی میڈیا والز (LED Media Walls)",
      "فلوٹنگ کیبنٹس (Floating Cabinets)"
    ],
    wallsList: [
      "لکڑی کے وال پینلز (Wooden Wall Panels)",
      "آرائشی وال کلیڈنگ (Decorative Wall Cladding)",
      "بیڈروم فیچر والز (Bedroom Feature Walls)",
      "لکڑی کی سیلنگ ڈیزائن (Wooden Ceiling Designs)",
      "لیونگ روم وال ڈیزائن (Living Room Wall Designs)"
    ],
    interiorList: [
      "بیڈروم انٹیریئر (Bedroom Interiors)",
      "لیونگ روم انٹیریئر (Living Room Interiors)",
      "ڈرائنگ روم ڈیزائن (Drawing Room Designs)",
      "آفس انٹیریئر (Office Interiors)",
      "مکمل گھر کا ووڈ ورک (Complete Home Woodwork)"
    ],
    footerAreasList: [
      "سنگھوئی (Sanghoi)",
      "جہلم (Jhelum)",
      "دینہ (Dina)",
      "نتھوالہ (Nathwala)",
      "چتالہ (Chatala)",
      "اور گردونواح کے علاقے"
    ]
  },
  en: {
    doorsList: [
      "Main Entrance Doors",
      "Bedroom Doors",
      "Double Doors",
      "Carved Doors",
      "CNC Doors",
      "Modern Doors",
      "Classic Doors",
      "Glass Combination Doors",
      "Door Frames & Complete Door Sets"
    ],
    kitchensList: [
      "Modern Kitchens",
      "Modular Kitchens",
      "L-Shaped Kitchens",
      "U-Shaped Kitchens",
      "Island Kitchens",
      "Wooden Cabinets",
      "Kitchen Storage & Drawers"
    ],
    wardrobesList: [
      "Sliding Wardrobes",
      "Hinged Wardrobes",
      "Modern Bedroom Wardrobes",
      "Full-Wall Wardrobes",
      "Walk-in Closets",
      "Luxury Storage Cabinets"
    ],
    mediaList: [
      "Modern TV Walls",
      "Wooden TV Panels",
      "Luxury TV Units",
      "LED Media Walls",
      "Floating Cabinets"
    ],
    wallsList: [
      "Wooden Wall Panels",
      "Decorative Wall Cladding",
      "Bedroom Feature Walls",
      "Wooden Ceiling Designs",
      "Living Room Wall Designs"
    ],
    interiorList: [
      "Bedroom Interiors",
      "Living Room Interiors",
      "Drawing Room Designs",
      "Office Interiors",
      "Complete Home Woodwork"
    ],
    footerAreasList: [
      "Sanghoi",
      "Jhelum",
      "Dina",
      "Nathwala",
      "Chatala",
      "& Surrounding Areas"
    ]
  }
};

const galleryItems = [
  {
    id: "door-royal-double",
    category: "doors",
    image: "images/wooden-doors.jpg",
    title: { ur: "شاہی سالڈ ووڈ ڈبل مین ڈور", en: "Royal Solid Wood Double Entrance Door" },
    catLabel: { ur: "لکڑی کے دروازے", en: "Wooden Doors" },
    desc: {
      ur: "خالص اخروٹ اور شیشم کی لکڑی میں سی این سی اور کلاسک کارونگ کے ساتھ شاندار مین انٹرنس ڈبل دروازہ۔",
      en: "Grand main entrance double door crafted in seasoned walnut and sheesham with CNC and classic relief carving."
    },
    specs: {
      ur: ["میٹریل: دیودار / شیشم / اخروٹ", "فنشنگ: میٹ یا گلوسی لیکر پالش", "شامل: مضبوط چوکھٹ اور پیتل کے ہینڈلز"],
      en: ["Material: Deodar / Sheesham / Walnut", "Finish: Matte or Glossy Lacquer Polish", "Includes: Seasoned Frame & Brass Handles"]
    }
  },
  {
    id: "door-modern-cnc",
    category: "doors",
    image: "images/hero-interior.jpg",
    title: { ur: "ماڈرن بیڈروم اور گلاس کمبینیشن ڈور", en: "Modern Bedroom & Glass Combination Door" },
    catLabel: { ur: "لکڑی کے دروازے", en: "Wooden Doors" },
    desc: {
      ur: "جدید کمروں کے لیے نفیس لائننگ، شیشے کے امتزاج اور پائیدار چوکھٹ کے ساتھ تیار کردہ دروازہ۔",
      en: "Sleek modern room door featuring architectural lines, tempered glass accents, and a complete door frame set."
    },
    specs: {
      ur: ["قسم: بیڈروم / سی این سی / گلاس ڈور", "سائز: کسٹم پیمائش کے مطابق", "پائیداری: دیمک سے محفوظ لکڑی"],
      en: ["Type: Bedroom / CNC / Glass Door", "Size: Custom Built to Measurement", "Durability: Termite-Treated Timber"]
    }
  },
  {
    id: "kitchen-modular-island",
    category: "kitchens",
    image: "images/kitchen-design.jpg",
    title: { ur: "لگژری ماڈیولر آئی لینڈ و ایل شیپ کچن", en: "Luxury Modular Island & L-Shaped Kitchen" },
    catLabel: { ur: "کچن ڈیزائن", en: "Kitchen Designs" },
    desc: {
      ur: "وارم ایل ای ڈی لائٹنگ، نرم کلوزنگ دراز اور واٹر پروف ووڈن کیبنٹس کے ساتھ جدید ماڈیولر کچن۔",
      en: "Contemporary modular kitchen with warm under-cabinet LED lighting, soft-close drawers, and moisture-resistant wood cabinetry."
    },
    specs: {
      ur: ["لے آؤٹ: L-Shape / U-Shape / Island", "ہاردویئر: سوفٹ کلوز چینلز اور قبضے", "شیٹ: ہائی گلاس یو وی / وینیر / سالڈ ووڈ"],
      en: ["Layout: L-Shape / U-Shape / Island", "Hardware: Soft-Close Channels & Hinges", "Finish: UV High-Gloss / Veneer / Solid Wood"]
    }
  },
  {
    id: "wardrobe-full-wall",
    category: "wardrobes",
    image: "images/wardrobe-design.jpg",
    title: { ur: "فل وال سلائیڈنگ و ماڈرن وارڈروب", en: "Full-Wall Sliding & Modern Wardrobe" },
    catLabel: { ur: "وارڈروب ڈیزائن", en: "Wardrobe Designs" },
    desc: {
      ur: "بیڈروم کی پوری دیوار پر مشتمل کشادہ سلائیڈنگ اور ہنجڈ وارڈروب، اندرونی درازوں اور ایل ای ڈی لائٹنگ کے ساتھ۔",
      en: "Floor-to-ceiling sliding and hinged bedroom wardrobe with organized shelving, jewelry drawers, and warm interior lighting."
    },
    specs: {
      ur: ["انداز: سلائیڈنگ / ہنجڈ / واک ان کلوزٹ", "اندرونی حصہ: ہینگر راڈ، دراز اور شوز ریک", "فنشنگ: میٹ وینیر اور گولڈ ٹرم"],
      en: ["Style: Sliding / Hinged / Walk-in Closet", "Interior: Hanging Rods, Drawers & Organizers", "Finish: Matte Veneer & Gold Accents"]
    }
  },
  {
    id: "media-wall-led",
    category: "media",
    image: "images/media-wall.jpg",
    title: { ur: "ووڈن سلیٹس ایل ای ڈی میڈیا وال", en: "Wooden Slats LED Media Wall" },
    catLabel: { ur: "میڈیا والز", en: "Media Walls" },
    desc: {
      ur: "فلوٹنگ ٹی وی کنسول، پوشیدہ کیبل روٹنگ اور وارم بیک لائٹنگ کے ساتھ جدید لگژری میڈیا وال۔",
      en: "Modern living room TV unit with vertical wood slats, floating storage cabinets, concealed wiring, and recessed LED glow."
    },
    specs: {
      ur: ["یونٹ: فلوٹنگ کیبنٹس اور شیلفنگ", "لائٹنگ: وارم ایل ای ڈی بیک لائٹ", "موزوں جگہ: ٹی وی لاؤنج اور لیونگ روم"],
      en: ["Unit: Floating Cabinets & Shelving", "Lighting: Warm Recessed LED Backlight", "Ideal For: TV Lounge & Living Room"]
    }
  },
  {
    id: "wall-panel-bedroom",
    category: "walls",
    image: "images/wall-paneling.jpg",
    title: { ur: "بیڈروم فیچر وال اور ووڈن کلیڈنگ", en: "Bedroom Feature Wall & Wood Cladding" },
    catLabel: { ur: "وال ڈیزائن", en: "Wall Designs" },
    desc: {
      ur: "آرائشی لکڑی کے وال پینلز اور ہم آہنگ ووڈن سیلنگ ڈیزائن جو کمرے کو شاہانہ ماحول فراہم کرتے ہیں۔",
      en: "Decorative wood wall paneling and coordinated wooden ceiling accents designed to bring warmth and depth to master bedrooms."
    },
    specs: {
      ur: ["کام: وال پینلز، کلیڈنگ اور ووڈن سیلنگ", "تھیم: ماڈرن جیومیٹرک اور کلاسک", "لائٹنگ: کوو ایل ای ڈی اسٹرپ سپورٹ"],
      en: ["Scope: Wall Panels, Cladding & Ceiling", "Style: Modern Geometric & Classic", "Lighting: Cove LED Strip Integration"]
    }
  },
  {
    id: "interior-complete-home",
    category: "interior",
    image: "images/complete-interior.jpg",
    title: { ur: "مکمل گھر اور ڈرائنگ روم انٹیریئر", en: "Complete Home & Drawing Room Interior" },
    catLabel: { ur: "مکمل انٹیریئر", en: "Complete Interior" },
    desc: {
      ur: "ڈرائنگ روم، بیڈروم، لیونگ روم اور آفس کے لیے یکساں تھیم پر مبنی مکمل لکڑی کا کام اور انٹیریئر فنشنگ۔",
      en: "End-to-end residential and office woodwork covering drawing rooms, bedrooms, living spaces, doors, and ceilings."
    },
    specs: {
      ur: ["پیکیج: مکمل گھر یا کمرہ وار انٹیریئر", "شامل: دروازے، کچن، الماریاں اور وال پینلنگ", "سروس: سنگھوئی، جہلم اور گردونواح"],
      en: ["Package: Full Home or Room-by-Room", "Includes: Doors, Kitchen, Wardrobes & Panels", "Service: Sanghoi, Jhelum & Nearby Areas"]
    }
  }
];

let currentLang = "en";
let currentFilter = "all";

/* Language Switcher */
function applyLanguage(lang) {
  currentLang = lang;
  const html = document.documentElement;
  html.lang = lang;
  html.dir = lang === "ur" ? "rtl" : "ltr";

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    const isActive = btn.dataset.lang === lang;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });

  const dict = translations[lang];
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (dict[key]) {
      el.textContent = dict[key];
    }
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.dataset.i18nPlaceholder;
    if (dict[key]) {
      el.placeholder = dict[key];
    }
  });

  const lists = listTranslations[lang];
  document.querySelectorAll("[data-i18n-list]").forEach((ul) => {
    const key = ul.dataset.i18nList;
    if (lists[key]) {
      ul.innerHTML = lists[key].map((item) => `<li>${item}</li>`).join("");
    }
  });

  renderGallery(currentFilter);
  updateEstimateSummary();

  try {
    localStorage.setItem("mmww_lang_v2", lang);
  } catch (_) {}
}

/* Gallery Rendering */
function renderGallery(filter = "all") {
  currentFilter = filter;
  const grid = document.getElementById("galleryGrid");
  if (!grid) return;

  const filtered =
    filter === "all"
      ? galleryItems
      : galleryItems.filter((item) => item.category === filter);

  const dict = translations[currentLang];

  grid.innerHTML = filtered
    .map(
      (item) => `
      <article class="gallery-card">
        <div class="gallery-thumb" data-open-modal="${item.id}">
          <img src="${item.image}" alt="${item.title[currentLang]}" loading="lazy" />
          <span class="gallery-cat-badge">${item.catLabel[currentLang]}</span>
        </div>
        <div class="gallery-body">
          <h3>${item.title[currentLang]}</h3>
          <p>${item.desc[currentLang]}</p>
          <div class="gallery-card-actions">
            <button type="button" class="btn btn-dark btn-sm" data-open-modal="${item.id}">
              ${dict.btnViewDetails}
            </button>
            <button type="button" class="btn btn-outline-gold btn-sm" data-open-modal="${item.id}">
              ${dict.btnPreview}
            </button>
          </div>
        </div>
      </article>
    `
    )
    .join("");

  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.filter === filter);
  });
}

/* Modal Preview & Details */
function openDesignModal(id) {
  const item = galleryItems.find((g) => g.id === id);
  if (!item) return;

  const modal = document.getElementById("designModal");
  document.getElementById("modalImg").src = item.image;
  document.getElementById("modalImg").alt = item.title[currentLang];
  document.getElementById("modalCategory").textContent = item.catLabel[currentLang];
  document.getElementById("modalTitle").textContent = item.title[currentLang];
  document.getElementById("modalDesc").textContent = item.desc[currentLang];

  const specsWrap = document.getElementById("modalSpecs");
  specsWrap.innerHTML = item.specs[currentLang]
    .map((s) => `<div>• ${s}</div>`)
    .join("");

  const waText =
    currentLang === "ur"
      ? `السلام علیکم مظہر محمود ووڈ ورکس! مجھے اس ڈیزائن کے بارے میں معلومات درکار ہیں: ${item.title.ur} (${item.title.en})`
      : `Assalam-o-Alaikum Mazhar Mehmood Wood Works! I would like details about this design: ${item.title.en}`;

  document.getElementById("modalWaBtn").href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`;
  modal.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeDesignModal() {
  const modal = document.getElementById("designModal");
  modal.hidden = true;
  document.body.style.overflow = "";
}

/* Online Estimate System */
function getEstimateData() {
  const name = document.getElementById("estName")?.value.trim() || "";
  const phone = document.getElementById("estPhone")?.value.trim() || "";
  const areaEl = document.getElementById("estArea");
  const area = areaEl ? areaEl.options[areaEl.selectedIndex]?.text : "";
  const doorsEl = document.getElementById("estDoors");
  const doors = doorsEl ? doorsEl.options[doorsEl.selectedIndex]?.text : "";
  const kitchenEl = document.getElementById("estKitchen");
  const kitchen = kitchenEl ? kitchenEl.options[kitchenEl.selectedIndex]?.text : "";
  const wardrobe = document.getElementById("estWardrobe")?.value.trim() || "-";
  const media = document.getElementById("estMedia")?.value.trim() || "-";
  const notes = document.getElementById("estNotes")?.value.trim() || "-";

  const checkedTypes = Array.from(
    document.querySelectorAll('input[name="interiorType"]:checked')
  ).map((cb) => cb.parentElement.querySelector("span").textContent.trim());

  return { name, phone, area, doors, kitchen, wardrobe, media, checkedTypes, notes };
}

function updateEstimateSummary() {
  const box = document.getElementById("estimateLiveSummary");
  if (!box) return;
  const d = getEstimateData();

  const labels =
    currentLang === "ur"
      ? {
          name: "نام",
          area: "علاقہ",
          doors: "دروازے",
          kitchen: "کچن",
          wardrobe: "وارڈروب",
          media: "میڈیا وال",
          types: "کام کی نوعیت"
        }
      : {
          name: "Name",
          area: "Area",
          doors: "Doors",
          kitchen: "Kitchen",
          wardrobe: "Wardrobe",
          media: "Media Wall",
          types: "Work Type"
        };

  box.innerHTML = `
    <div class="summary-row"><span>${labels.name}</span><strong>${d.name || "-"}</strong></div>
    <div class="summary-row"><span>${labels.area}</span><strong>${d.area}</strong></div>
    <div class="summary-row"><span>${labels.doors}</span><strong>${d.doors}</strong></div>
    <div class="summary-row"><span>${labels.kitchen}</span><strong>${d.kitchen}</strong></div>
    <div class="summary-row"><span>${labels.wardrobe}</span><strong>${d.wardrobe}</strong></div>
    <div class="summary-row"><span>${labels.media}</span><strong>${d.media}</strong></div>
    <div class="summary-row"><span>${labels.types}</span><strong>${d.checkedTypes.length ? d.checkedTypes.join("، ") : "-"}</strong></div>
  `;
}

/* Initialization */
document.addEventListener("DOMContentLoaded", () => {
  // Language switcher buttons
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => applyLanguage(btn.dataset.lang));
  });

  // Restore saved language or default to English
  let initialLang = "en";
  try {
    const saved = localStorage.getItem("mmww_lang_v2");
    if (saved === "en" || saved === "ur") initialLang = saved;
  } catch (_) {}
  applyLanguage(initialLang);
  loadCatalogFromSupabase();

  // Mobile Menu
  const menuToggle = document.getElementById("menuToggle");
  const mainNav = document.getElementById("mainNav");
  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      const isOpen = mainNav.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });
    mainNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        mainNav.classList.remove("open");
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  // Gallery filters
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => renderGallery(btn.dataset.filter));
  });

  // Category showcase buttons jumping to gallery filter
  document.querySelectorAll(".filter-jump").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetFilter = btn.dataset.filter;
      if (targetFilter) renderGallery(targetFilter);
    });
  });

  // Gallery modal delegation
  document.getElementById("galleryGrid")?.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-open-modal]");
    if (trigger) openDesignModal(trigger.dataset.openModal);
  });

  document.getElementById("modalClose")?.addEventListener("click", closeDesignModal);
  document.getElementById("modalBackdrop")?.addEventListener("click", closeDesignModal);
  document.getElementById("modalEstBtn")?.addEventListener("click", closeDesignModal);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeDesignModal();
  });

  // Estimate form live updates & WhatsApp submission
  const estForm = document.getElementById("estimateForm");
  if (estForm) {
    estForm.addEventListener("input", updateEstimateSummary);
    estForm.addEventListener("change", updateEstimateSummary);
    estForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const d = getEstimateData();
      const estStatus = document.getElementById("estimateStatus");

      const msg =
        currentLang === "ur"
          ? `*آن لائن تخمینہ کی درخواست — مظہر محمود ووڈ ورکس*\n\n` +
            `• *نام:* ${d.name}\n` +
            `• *فون:* ${d.phone}\n` +
            `• *علاقہ:* ${d.area}\n` +
            `• *دروازوں کی تعداد:* ${d.doors}\n` +
            `• *کچن کا سائز:* ${d.kitchen}\n` +
            `• *وارڈروب پیمائش:* ${d.wardrobe}\n` +
            `• *میڈیا وال پیمائش:* ${d.media}\n` +
            `• *انٹیریئر ورک:* ${d.checkedTypes.length ? d.checkedTypes.join("، ") : "منتخب نہیں"}\n` +
            `• *اضافی تفصیلات:* ${d.notes}\n\n` +
            `_نوٹ: حتمی قیمت پیمائش، میٹریل اور ڈیزائن پر منحصر ہے۔_`
          : `*Online Estimate Request — Mazhar Mehmood Wood Works*\n\n` +
            `• *Name:* ${d.name}\n` +
            `• *Phone:* ${d.phone}\n` +
            `• *Area:* ${d.area}\n` +
            `• *Door Quantity:* ${d.doors}\n` +
            `• *Kitchen Size:* ${d.kitchen}\n` +
            `• *Wardrobe Dimensions:* ${d.wardrobe}\n` +
            `• *Media Wall Dimensions:* ${d.media}\n` +
            `• *Interior Work Type:* ${d.checkedTypes.length ? d.checkedTypes.join(", ") : "Not specified"}\n` +
            `• *Additional Requirements:* ${d.notes}\n\n` +
            `_Note: Final prices depend on measurements, materials, and design._`;

      const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
      // Open WhatsApp synchronously inside user gesture so mobile/desktop popup blockers do not block it
      window.open(waUrl, "_blank", "noopener,noreferrer");

      if (estStatus) {
        estStatus.textContent =
          currentLang === "ur"
            ? "درخواست محفوظ کی جا رہی ہے..."
            : "Saving your estimate request...";
      }

      const orderRes = await submitOrderToSupabase(d);
      if (estStatus) {
        const linkText = currentLang === "ur" ? "واٹس ایپ کھولیں" : "Open WhatsApp";
        const statusMsg = orderRes.ok
          ? currentLang === "ur"
            ? `آرڈر #${orderRes.orderId} محفوظ ہو گیا ہے!`
            : `Order #${orderRes.orderId} saved successfully!`
          : currentLang === "ur"
            ? "آپ کی درخواست واٹس ایپ کے لیے تیار ہے۔"
            : "Your estimate request is ready for WhatsApp.";
        estStatus.innerHTML = `${statusMsg} <a href="${waUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">${linkText}</a>`;
      }
    });
  }

  // Contact inquiry form -> WhatsApp
  const contactForm = document.getElementById("contactForm");
  if (contactForm) {
    contactForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("cName").value.trim();
      const phone = document.getElementById("cPhone").value.trim();
      const message = document.getElementById("cMessage").value.trim();
      const status = document.getElementById("contactStatus");

      const waMsg =
        currentLang === "ur"
          ? `*کسٹمر پیغام — مظہر محمود ووڈ ورکس*\n• نام: ${name}\n• فون: ${phone}\n• پیغام: ${message}`
          : `*Customer Inquiry — Mazhar Mehmood Wood Works*\n• Name: ${name}\n• Phone: ${phone}\n• Message: ${message}`;

      const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waMsg)}`;
      window.open(waUrl, "_blank", "noopener,noreferrer");

      const dbRes = await saveToSupabase("inquiries", {
        name,
        phone,
        message,
        language: currentLang
      });

      status.textContent = dbRes.ok
        ? currentLang === "ur"
          ? "آپ کا پیغام محفوظ ہو گیا ہے اور واٹس ایپ کے لیے تیار ہے!"
          : "Your inquiry has been saved and is ready to send on WhatsApp!"
        : currentLang === "ur"
          ? "آپ کا پیغام واٹس ایپ کے لیے تیار ہے!"
          : "Your inquiry is ready to send on WhatsApp!";
      contactForm.reset();
    });
  }

  // Scroll Reveal Observer
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    reveals.forEach((el) => observer.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("visible"));
  }
});
