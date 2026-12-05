/**
 * COCINA DE IRINA — Datos del menú, ofertas de temporada, reseñas y códigos postales de Valencia
 */
window.SITE_DATA = {
  // Platos principales del menú
  dishes: [
    {
      id: "baked-fish-veg",
      category: "main",
      image: "photo_2026-12-06_00-10-25.jpg",
      gallery: ["photo_2026-12-06_00-10-25.jpg", "photo_2026-12-06_00-12-35.jpg"],
      oldPrice: 22.00,
      price: 17.50,
      discountBadge: "-20%",
      weight: "750 g · 1–2 pers.",
      available: "today", // "today" | "preorder"
      popular: true,
      allergens: ["fish"],
      i18nKey: "dish_baked"
    },
    {
      id: "stuffed-fish-veg",
      category: "main",
      image: "photo_2026-12-06_00-10-59.jpg",
      gallery: ["photo_2026-12-06_00-10-59.jpg", "photo_2026-12-06_00-11-14.jpg"],
      oldPrice: 28.00,
      price: 23.50,
      discountBadge: "-16%",
      weight: "1.1 kg · 2–3 pers.",
      available: "preorder",
      popular: true,
      allergens: ["fish", "celery"],
      i18nKey: "dish_stuffed"
    },
    {
      id: "fried-fish",
      category: "main",
      image: "photo_2026-12-06_00-12-45.jpg",
      gallery: ["photo_2026-12-06_00-12-45.jpg", "photo_2026-12-06_00-12-30.jpg"],
      oldPrice: 19.50,
      price: 15.90,
      discountBadge: "-18%",
      weight: "650 g · 1–2 pers.",
      available: "today",
      popular: true,
      allergens: ["fish", "gluten_optional"],
      i18nKey: "dish_fried"
    },
    {
      id: "custom-dish-card",
      category: "custom",
      image: "photo_2026-12-06_00-12-07.jpg",
      gallery: ["photo_2026-12-06_00-12-07.jpg"],
      oldPrice: null,
      price: null,
      discountBadge: "A medida",
      weight: "1 – 10+ pers.",
      available: "preorder",
      popular: false,
      allergens: ["custom_allergens"],
      i18nKey: "dish_custom"
    }
  ],

  // Ofertas de temporada (Navidad, Pascua, Fiestas Familiares)
  seasonal: [
    {
      id: "seasonal-valencia-dorada",
      image: "photo_2026-12-06_00-11-27.jpg",
      oldPrice: 29.00,
      price: 24.00,
      discountBadge: "-17%",
      weight: "1.1 kg · 2–3 pers.",
      allergens: ["fish"],
      seasonTagKey: "season_weekend",
      i18nKey: "seasonal_dorada"
    },
    {
      id: "seasonal-festive-stuffed",
      image: "photo_2026-12-06_00-11-20.jpg",
      oldPrice: 48.00,
      price: 39.50,
      discountBadge: "-18%",
      weight: "1.8 kg · 4–6 pers.",
      allergens: ["fish", "egg", "celery"],
      seasonTagKey: "season_holidays",
      i18nKey: "seasonal_festive"
    },
    {
      id: "seasonal-family-table",
      image: "photo_2026-12-06_00-12-07.jpg",
      oldPrice: 65.00,
      price: 54.00,
      discountBadge: "-17%",
      weight: "3.2 kg · 5–7 pers.",
      allergens: ["fish", "nuts_optional"],
      seasonTagKey: "season_easter",
      i18nKey: "seasonal_table"
    }
  ],

  // Reseñas verificadas de clientes (con fotos reales de pedidos con permiso)
  reviews: [
    {
      id: "rev-1",
      name: "Carmen Martínez",
      neighborhood: "Ruzafa, Valencia",
      date: "2026-11-24",
      rating: 5,
      photo: "photo_2026-12-06_00-12-40.jpg",
      consent: true,
      i18nKey: "rev_1"
    },
    {
      id: "rev-2",
      name: "Oleksandr Kovalenko",
      neighborhood: "Benimaclet, Valencia",
      date: "2026-11-18",
      rating: 5,
      photo: "photo_2026-12-06_00-11-50.jpg",
      consent: true,
      i18nKey: "rev_2"
    },
    {
      id: "rev-3",
      name: "Laura & Marc Gómez",
      neighborhood: "Paterna, Valencia",
      date: "2026-11-11",
      rating: 5,
      photo: "photo_2026-12-06_00-12-13.jpg",
      consent: true,
      i18nKey: "rev_3"
    },
    {
      id: "rev-4",
      name: "Sophie Laurent",
      neighborhood: "El Carmen, Valencia",
      date: "2026-11-02",
      rating: 5,
      photo: "photo_2026-12-06_00-10-59.jpg",
      consent: true,
      i18nKey: "rev_4"
    },
    {
      id: "rev-5",
      name: "David Navarro",
      neighborhood: "Torrent, Valencia",
      date: "2026-10-27",
      rating: 5,
      photo: null,
      consent: true,
      i18nKey: "rev_5"
    }
  ],

  // Reglas de entrega por código postal (Valencia y Provincia)
  deliveryZones: [
    {
      zone: "capital",
      prefixes: ["460"],
      fee: 3.50,
      freeFrom: 45,
      minOrder: 18
    },
    {
      zone: "metropolitan",
      prefixes: ["461", "462", "469"],
      fee: 5.50,
      freeFrom: 65,
      minOrder: 25
    },
    {
      zone: "province",
      prefixes: ["463", "464", "465", "466", "467", "468"],
      fee: 8.50,
      freeFrom: 90,
      minOrder: 35
    }
  ]
};
