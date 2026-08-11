export const DEFAULT_CATEGORIES = [
  'Pekerjaan Demolisi & Persiapan Site',
  'Pekerjaan Tanah & Struktur Beton Bertulang',
  'Pekerjaan Dinding, Pasangan & Fasad',
  'Pekerjaan Plafon',
  'Pekerjaan Lantai & Dinding Keramik/Granit',
  'Pekerjaan Kusen, Pintu, Jendela & Kaca',
  'Pekerjaan Plumbing, Saniter & Drainase',
  'Pekerjaan Mekanikal, Elektrikal & AC',
  'Pekerjaan Atap & Pengecatan',
  'Pekerjaan Custom Furniture, Fit-Out & Fasilitas Kost',
  'Jasa',
  'Material',
  'Material & Jasa'
];

export const MASTER_LOCATIONS = [
  'Kamar Tidur Lt. 1',
  'Kamar Mandi Lt. 1',
  'Kamar Penjaga Lt. 1',
  'Dak Kamar Penjaga Depan',
  'Kamar Tidur Lt. 2',
  'Kamar Mandi Lt. 2',
  'Kamar Tidur Lt. 3',
  'Kamar Mandi Lt. 3',
  'Kamar Tidur Lt. 4',
  'Kamar Mandi Lt. 4',
  'Area Cor Dak Lt. 4 (Ekstensi)',
  'Koridor / Lorong Lt. 1',
  'Koridor / Lorong Lt. 2',
  'Koridor / Lorong Lt. 3',
  'Koridor / Lorong Lt. 4',
  'Area Tangga & Bordes',
  'Ruang Tamu',
  'Dapur & Mini Bar',
  'Parkiran & Atap Parkiran',
  'Fasad Utama (Depan)',
  'Atap Utama Bangunan',
  'Poit / Void Belakang',
  'Dak Toren Air'
];

export const MASTER_ITEM_SUGGESTIONS: Record<string, string[]> = {
  'Pekerjaan Demolisi & Persiapan Site': [
    'Pembongkaran lantai (keramik/granit lama)',
    'Pembongkaran plafon',
    'Pembongkaran pintu, jendela, & tralis',
    'Pembongkaran dinding (dinding samping tangga, dinding KM, dinding tengah Lt. 1)',
    'Pembongkaran meja dapur & closet',
    'Pembongkaran atap lama (bangunan utama & parkiran)',
    'Pembongkaran coran area parkiran'
  ],
  'Pekerjaan Tanah & Struktur Beton Bertulang': [
    'Galian & pembuatan jangkar struktur (+ angkut puing ke depan)',
    'Pemasangan & pengecoran jangkar',
    'Galian sloof (arah panjang & lebar)',
    'Perakitan besi & pengecoran tiang/kolom praktis',
    'Bekesting, perakitan besi, & pengecoran sloof (termasuk sloof bentangan)',
    'Pemasangan steger penopang',
    'Bekesting dak, perakitan besi/wiremesh, & pengecoran dak beton (Lt. 4, Belakang, Poit Tengah, Dak Toren, Dak Kamar Penjaga)',
    'Pengecoran kanopi fasad'
  ],
  'Pekerjaan Dinding, Pasangan & Fasad': [
    'Pemasangan dinding bata ringan (Hebel)',
    'Pekerjaan plesteran dinding (area interior & eksterior)',
    'Pekerjaan aci dinding (area interior & eksterior)',
    'Pemasangan & pengecatan Roster (bagian depan & belakang Lt. 1)',
    'Pemasangan Glassblock Lt. 1',
    'Pemasangan & pengecatan GRC Lt. 1',
    'Pemasangan & pengecatan kisi-kisi fasad'
  ],
  'Pekerjaan Plafon': [
    'Pemasangan rangka hollow plafon',
    'Pemasangan penutup plafon Gypsum',
    'Pemasangan penutup plafon PVC',
    'Pembuatan lubang / coakan LED strip',
    'Pemasangan rangka & penutup Drop Ceiling (Gypsum / PVC)',
    'Pengecatan plafon & drop ceiling'
  ],
  'Pekerjaan Lantai & Dinding Keramik/Granit': [
    'Pemasangan granit lantai & plint granit',
    'Pemasangan keramik lantai & keramik dinding (Kamar Mandi)',
    'Pemasangan granit meja dapur & granit dinding / lengkungan',
    'Pemasangan step nosing granit/keramik anak tangga',
    'Pekerjaan pengisian nat / grouting (seluruh area lantai)',
    'Coakan granit jalur rel (bawah dipan)'
  ],
  'Pekerjaan Kusen, Pintu, Jendela & Kaca': [
    'Pembuatan openingan pintu & jendela',
    'Pemasangan kusen, pintu kamar, pintu KM, & jendela (depan/belakang)',
    'Pemasangan door stopper',
    'Pekerjaan sealant (pintu kamar, pintu KM, jendela kamar & lorong)',
    'Pemasangan cermin / kaca kamar mandi & kaca kamar'
  ],
  'Pekerjaan Plumbing, Saniter & Drainase': [
    'Bobokan dinding/lantai untuk jalur pipa air',
    'Pemasangan instalasi pipa air bersih (closet, kran mixer, wastafel, water heater)',
    'Pemasangan instalasi pipa air panas',
    'Pemasangan pipa air kotor & pipa closet (per kamar, riser tegak Lt. 1–4)',
    'Pemasangan sistem pipa looping (Looping 1, 2, 3, 4, & Looping 1–5)',
    'Galian, penanaman Biotank, & pipa buangan Biotank',
    'Pemasangan Grease Trap dapur',
    'Fitting Saniter: Kloset duduk, Wastafel, Water Heater, Exhaust Fan, Floor Drain',
    'Pemasangan Toren Air, Pompa Booster, & Turbin Ventilator Roof',
    'Pekerjaan melur, aci, & waterproofing / Aquaproof (lantai KM Lt. 2–4 & Dak Toren)'
  ],
  'Pekerjaan Mekanikal, Elektrikal & AC': [
    'Bobokan jalur pipa AC (indoor drain & outdoor refrigeran)',
    'Pemasangan pipa air AC di dinding & jalur outdoor',
    'Bobokan jalur kabel (stop kontak, saklar, LAN, box MCB)',
    'Pemasangan Box MCB & penataan group MCB per lantai',
    'Pemasangan Stop Kontak & Saklar',
    'Pemasangan perangkat Bardi Smarthome',
    'Pemasangan Armatur Lampu: Lampu kamar, lampu KM, LED strip, lampu gantung/dinding dekoratif, lampu outdoor'
  ],
  'Pekerjaan Atap & Pengecatan': [
    'Pemasangan rangka atap baja ringan',
    'Pemasangan penutup atap Alderon (atap utama & parkiran)',
    'Pengecatan dinding interior & eksterior',
    'Pengecatan besi, tralis, & rangka atap',
    'Pengecatan kap lampu gantung'
  ],
  'Pekerjaan Custom Furniture, Fit-Out & Fasilitas Kost': [
    'Pembuatan lengkungan dekoratif (ruang tamu, meja dapur, kulkas)',
    'Pengecoran tempat duduk semen (ruang tamu) + pelapisan kayu',
    'Pemasangan Wall Panel (kamar, ruang tamu, dapur, bawah dipan)',
    'Pembuatan ventilasi dinding bawah dipan',
    'Pembuatan rak sepatu custom & meja mini bar',
    'Pemasangan cermin dekoratif ruang tamu',
    'Pemasangan Meja + lukisan bunga & ambalan tanggul kamar',
    'Pemasangan Peralatan Gym (barbel, sepeda statis, matras yoga, treadmill)',
    'Pemasangan Aksesoris & Fasilitas Kost: TV + bracket TV, gorden, kipas angin, door protector, kotak paket, nomor kamar, papan sticker/peraturan kost, APAR.'
  ]
};

export const ALL_MASTER_ITEMS = Object.values(MASTER_ITEM_SUGGESTIONS).flat();
