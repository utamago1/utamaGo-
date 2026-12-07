export interface JikoshoukaiStep {
  id: string;
  stepNumber: number;
  label: string;
  japanese: string;
  reading: string;
  romaji: string;
  indonesian: string;
  tip: string;
}

export interface MensetsuQuestion {
  id: string;
  category: 'motivasi' | 'kepribadian' | 'kerja';
  questionJp: string;
  questionReading: string;
  questionRomaji: string;
  questionId: string;
  answerJp: string;
  answerReading: string;
  answerRomaji: string;
  answerId: string;
  tip: string;
}

export interface WorkplacePhrase {
  id: string;
  group: 'salam' | 'horenso' | 'bidang';
  tag: string;
  japanese: string;
  reading: string;
  romaji: string;
  indonesian: string;
  whenToUse: string;
}

export const JIKOSHOUKAI_STEPS: readonly JikoshoukaiStep[] = [
  {
    id: 'jiko-1',
    stepNumber: 1,
    label: 'Salam Pembuka',
    japanese: 'はじめまして。',
    reading: 'はじめまして。',
    romaji: 'Hajimemashite.',
    indonesian: 'Perkenalkan (senang bertemu Anda).',
    tip: 'Ucapkan sambil tersenyum dan membungkuk ringan (ojigi).',
  },
  {
    id: 'jiko-2',
    stepNumber: 2,
    label: 'Nama Lengkap',
    japanese: 'わたしの なまえは [Nama] と もうします。',
    reading: 'わたしの なまえは [Nama] と もうします。',
    romaji: 'Watashi no namae wa [Nama] to moushimasu.',
    indonesian: 'Nama saya [Nama]. (bentuk sangat sopan untuk wawancara)',
    tip: 'Lebih sopan daripada "...desu". Ganti [Nama] dengan nama kamu.',
  },
  {
    id: 'jiko-3',
    stepNumber: 3,
    label: 'Asal & Usia',
    japanese: 'インドネシアから きました。ことし [Usia]さい です。',
    reading: 'インドネシアから きました。ことし [Usia]さい です。',
    romaji: 'Indoneshia kara kimashita. Kotoshi [Usia]-sai desu.',
    indonesian: 'Saya berasal dari Indonesia. Tahun ini saya berusia [Usia] tahun.',
    tip: 'Contoh usia: 20 = hatachi, 21 = nijuu-issai, 22 = nijuu-nisai, 25 = nijuu-gosai.',
  },
  {
    id: 'jiko-4',
    stepNumber: 4,
    label: 'Kelebihan Singkat',
    japanese: 'わたしの ちょうしょは まじめで、げんきな ところです。',
    reading: 'わたしの ちょうしょは まじめで、げんきな ところです。',
    romaji: 'Watashi no chousho wa majime de, genki na tokoro desu.',
    indonesian: 'Kelebihan saya adalah tekun/serius dan penuh semangat.',
    tip: 'Perusahaan Jepang sangat menyukai kandidat yang sehat, tekun (majime), dan ramah.',
  },
  {
    id: 'jiko-5',
    stepNumber: 5,
    label: 'Semangat Kerja & Penutup',
    japanese: 'にほんの かいしゃで いっしょうけんめい はたらきたい です。どうぞ よろしく おねがいいたします。',
    reading: 'にほんの かいしゃで いっしょうけんめい はたらきたい です。どうぞ よろしく おねがいいたします。',
    romaji: 'Nihon no kaisha de isshoukenmei hatarakitai desu. Douzo yoroshiku onegai itashimasu.',
    indonesian: 'Saya ingin bekerja sungguh-sungguh di perusahaan Jepang. Mohon bimbingannya.',
    tip: 'Akhiri dengan membungkuk sopan dan tunggu pewawancara mempersilakan duduk/lanjut.',
  },
];

export const MENSETSU_QUESTIONS: readonly MensetsuQuestion[] = [
  {
    id: 'mq-1',
    category: 'motivasi',
    questionJp: 'どうして にほんで はたらきたい ですか。',
    questionReading: 'どうして にほんで はたらきたい ですか。',
    questionRomaji: 'Doushite Nihon de hatarakitai desu ka.',
    questionId: 'Mengapa Anda ingin bekerja di Jepang?',
    answerJp: 'にほんの ぎじゅつと はたらきかたを まなびたい です。そして、かぞくを せいかつで ささえたい です。',
    answerReading: 'にほんの ぎじゅつと はたらきかたを まなびたい です。そして、かぞくを せいかつで ささえたい です。',
    answerRomaji: 'Nihon no gijutsu to hatarakikata wo manabitai desu. Soshite, kazoku wo seikatsu de sasaetai desu.',
    answerId: 'Saya ingin mempelajari teknologi dan etos kerja Jepang. Selain itu, saya ingin membantu ekonomi keluarga.',
    tip: 'Hindari menjawab "cuma mau uang banyak". Gabungkan semangat belajar + tanggung jawab keluarga.',
  },
  {
    id: 'mq-2',
    category: 'kepribadian',
    questionJp: 'あなたの ちょうしょと たんしょは なんですか。',
    questionReading: 'あなたの ちょうしょと たんしょは なんですか。',
    questionRomaji: 'Anata no chousho to tansho wa nan desu ka.',
    questionId: 'Apa kelebihan dan kekurangan Anda?',
    answerJp: 'ちょうしょは じかんを まもること です。たんしょは すこし きんちょう しやすい ところ ですが、メモを とって 気をつけて います。',
    answerReading: 'ちょうしょは じかんを まもること です。たんしょは すこし きんちょう しやすい ところ ですが、メモを とって きをつけて います。',
    answerRomaji: 'Chousho wa jikan wo mamoru koto desu. Tansho wa sukoshi kinchou shiyasui tokoro desu ga, memo wo totte ki wo tsukete imasu.',
    answerId: 'Kelebihan saya adalah selalu tepat waktu. Kekurangan saya agak mudah gugup, namun saya mengatasinya dengan rajin mencatat.',
    tip: 'Saat menyebut kekurangan, selalu tambahkan cara kamu memperbaikinya agar tetap positif.',
  },
  {
    id: 'mq-3',
    category: 'motivasi',
    questionJp: 'どのくらい にほんごを べんきょう しましたか。',
    questionReading: 'どのくらい にほんごを べんきょう しましたか。',
    questionRomaji: 'Dono kurai Nihongo wo benkyou shimashita ka.',
    questionId: 'Sudah berapa lama Anda belajar bahasa Jepang?',
    answerJp: 'ろっかげつぐらい べんきょう しました。まいにち ことばと かいわを れんしゅう して います。',
    answerReading: 'ろっかげつぐらい べんきょう しました。まいにち ことばと かいわを れんしゅう して います。',
    answerRomaji: 'Rokkagetsu gurai benkyou shimashita. Mainichi kotoba to kaiwa wo renshuu shite imasu.',
    answerId: 'Saya sudah belajar sekitar 6 bulan. Setiap hari saya rutin berlatih kosakata dan percakapan.',
    tip: 'Ganti "rokkagetsu" (6 bulan) sesuai lama belajarmu: 3 bln = sankagetsu, 1 thn = ichinen.',
  },
  {
    id: 'mq-4',
    category: 'kerja',
    questionJp: 'ざんぎょうや シフトきんむは だいじょうぶ ですか。',
    questionReading: 'ざんぎょうや シフトきんむは だいじょうぶ ですか。',
    questionRomaji: 'Zangyou ya shifuto kinmu wa daijoubu desu ka.',
    questionId: 'Apakah Anda sanggup lembur atau kerja shift?',
    answerJp: 'はい、だいじょうぶ です。たいりょくには じしんが あります。',
    answerReading: 'はい、だいじょうぶ です。たいりょくには じしんが あります。',
    answerRomaji: 'Hai, daijoubu desu. Tairyoku ni wa jishin ga arimasu.',
    answerId: 'Ya, sanggup. Saya percaya diri dengan stamina/fisik saya.',
    tip: 'Jawab tegas dan jelas dengan "Hai, daijoubu desu" jika memang sanggup.',
  },
  {
    id: 'mq-5',
    category: 'kerja',
    questionJp: 'しごとで わからない ことが あったら どう しますか。',
    questionReading: 'しごとで わからない ことが あったら どう しますか。',
    questionRomaji: 'Shigoto de wakaranai koto ga attara dou shimasu ka.',
    questionId: 'Kalau ada hal yang tidak dipahami saat bekerja, apa yang Anda lakukan?',
    answerJp: 'じぶんで かってに はんだん せず、すぐ せんぱいや じょうしに ほうこく・そうだん します。',
    answerReading: 'じぶんで かってに はんだん せず、すぐ せんぱいや じょうしに ほうこく・そうだん します。',
    answerRomaji: 'Jibun de katte ni handan sezu, sugu senpai ya joushi ni houkoku・soudan shimasu.',
    answerId: 'Saya tidak mengambil keputusan sendiri, melainkan segera melapor dan berkonsultasi kepada senior atau atasan.',
    tip: 'Ini jawaban emas di budaya kerja Jepang (prinsip Ho-Ren-So).',
  },
  {
    id: 'mq-6',
    category: 'motivasi',
    questionJp: 'なんねんぐらい にほんで はたらきたい ですか。',
    questionReading: 'なんねんぐらい にほんで はたらきたい ですか。',
    questionRomaji: 'Nannen gurai Nihon de hatarakitai desu ka.',
    questionId: 'Berapa tahun Anda ingin bekerja di Jepang?',
    answerJp: 'できれば ごねんいじょう ながく はたらいて、かいしゃに こうけん したい です。',
    answerReading: 'できれば ごねんいじょう ながく はたらいて、かいしゃに こうけん したい です。',
    answerRomaji: 'Dekireba gonen ijou nagaku hataraite, kaisha ni kouken shitai desu.',
    answerId: 'Jika memungkinkan, saya ingin bekerja jangka panjang 5 tahun atau lebih dan berkontribusi untuk perusahaan.',
    tip: 'Perusahaan menyukai pekerja yang niat bertahan lama, tidak cepat pindah.',
  },
  {
    id: 'mq-7',
    category: 'kepribadian',
    questionJp: 'しゅみは なんですか。やすみの ひは なにを しますか。',
    questionReading: 'しゅみは なんですか。やすみの ひは なにを しますか。',
    questionRomaji: 'Shumi wa nan desu ka. Yasumi no hi wa nani wo shimasu ka.',
    questionId: 'Apa hobi Anda? Apa yang dilakukan di hari libur?',
    answerJp: 'しゅみは りょうりと うんどう です。やすみの ひは じぶんで ごはんを つくったり、にほんごを べんきょう したり します。',
    answerReading: 'しゅみは りょうりと うんどう です。やすみの ひは じぶんで ごはんを つくったり、にほんごを べんきょう したり します。',
    answerRomaji: 'Shumi wa ryouri to undou desu. Yasumi no hi wa jibun de gohan wo tsukuttari, Nihongo wo benkyou shitari shimasu.',
    answerId: 'Hobi saya memasak dan olahraga. Di hari libur saya memasak sendiri dan belajar bahasa Jepang.',
    tip: 'Menyebut "masak sendiri" dan "olahraga" memberi kesan mandiri dan bisa menjaga kesehatan di Jepang.',
  },
  {
    id: 'mq-8',
    category: 'kerja',
    questionJp: 'なにか しつもんは ありますか。',
    questionReading: 'なにか しつもんは ありますか。',
    questionRomaji: 'Nani ka shitsumon wa arimasu ka.',
    questionId: 'Apakah ada pertanyaan untuk kami?',
    answerJp: 'はい。にゅうしゃ する まえに、いまから べんきょう して おいた ほうが いい ことばは ありますか。',
    answerReading: 'はい。にゅうしゃ する まえに、いまから べんきょう して おいた ほうが いい ことばは ありますか。',
    answerRomaji: 'Hai. Nyuusha suru mae ni, ima kara benkyou shite oita hou ga ii kotoba wa arimasu ka.',
    answerId: 'Ya. Sebelum mulai bekerja, apakah ada kosakata kerja yang sebaiknya saya pelajari dari sekarang?',
    tip: 'Jangan menjawab "tidak ada". Pertanyaan seperti ini menunjukkan kamu benar-benar niat bekerja.',
  },
];

export const WORKPLACE_PHRASES: readonly WorkplacePhrase[] = [
  {
    id: 'wp-1',
    group: 'salam',
    tag: 'Datang Kerja',
    japanese: 'おはようございます。きょうも よろしく おねがいします。',
    reading: 'おはようございます。きょうも よろしく おねがいします。',
    romaji: 'Ohayou gozaimasu. Kyou mo yoroshiku onegaishimasu.',
    indonesian: 'Selamat pagi. Mohon kerja samanya hari ini.',
    whenToUse: 'Diucapkan dengan suara lantang saat tiba di tempat kerja (bahkan untuk shift malam).',
  },
  {
    id: 'wp-2',
    group: 'salam',
    tag: 'Pulang Kerja',
    japanese: 'おさきに しつれいします。おつかれさまでした。',
    reading: 'おさきに しつれいします。おつかれさまでした。',
    romaji: 'Osaki ni shitsurei shimasu. Otsukaresama deshita.',
    indonesian: 'Permisi saya pulang duluan. Terima kasih atas kerja kerasnya.',
    whenToUse: 'Diucapkan kepada rekan/atasan saat selesai shift dan hendak pulang.',
  },
  {
    id: 'wp-3',
    group: 'salam',
    tag: 'Minta Diulang',
    japanese: 'すみません、もう いちど ゆっくり おねがいします。',
    reading: 'すみません、もう いちど ゆっくり おねがいします。',
    romaji: 'Sumimasen, mou ichido yukkuri onegaishimasu.',
    indonesian: 'Maaf, tolong ulangi sekali lagi dengan perlahan.',
    whenToUse: 'Sangat berguna saat pewawancara atau atasan berbicara terlalu cepat — jauh lebih baik minta diulang daripada pura-pura paham.',
  },
  {
    id: 'wp-4',
    group: 'horenso',
    tag: 'Houkoku (Lapor)',
    japanese: 'おわりました。ごかくにん おねがいします。',
    reading: 'おわりました。ごかくにん おねがいします。',
    romaji: 'Owarimashita. Gokakunin onegaishimasu.',
    indonesian: 'Sudah selesai. Mohon diperiksa.',
    whenToUse: 'Wajib lapor segera setiap kali menyelesaikan satu tugas.',
  },
  {
    id: 'wp-5',
    group: 'horenso',
    tag: 'Renraku (Info)',
    japanese: 'すみません、きかいの ちょうしが おかしい です。',
    reading: 'すみません、きかいの ちょうしが おかしい です。',
    romaji: 'Sumimasen, kikai no choushi ga okashii desu.',
    indonesian: 'Permisi, kondisi mesinnya tidak beres / ada keanehan.',
    whenToUse: 'Segera beri tahu atasan jika ada mesin bermasalah atau bahan habis.',
  },
  {
    id: 'wp-6',
    group: 'horenso',
    tag: 'Soudan (Konsultasi)',
    japanese: 'いま よろしい ですか。すこし そうだん したい ことが あります。',
    reading: 'いま よろしい ですか。すこし そうだん したい ことが あります。',
    romaji: 'Ima yoroshii desu ka. Sukoshi soudan shitai koto ga arimasu.',
    indonesian: 'Apakah sedang ada waktu sebentar? Ada yang ingin saya konsultasikan.',
    whenToUse: 'Cara sopan membuka pembicaraan sebelum bertanya atau meminta arahan atasan.',
  },
  {
    id: 'wp-7',
    group: 'bidang',
    tag: 'Pabrik / Genba',
    japanese: 'あんぜん だいいち・ふりょうひん・せいり せいとん',
    reading: 'あんぜん だいいち・ふりょうひん・せいり せいとん',
    romaji: 'Anzen daiichi · Furyouhin · Seiri seiton',
    indonesian: 'Keselamatan nomor satu · Produk cacat · Ringkas & rapi (5S)',
    whenToUse: 'Istilah paling sering muncul di pabrik manufaktur & pengolahan makanan.',
  },
  {
    id: 'wp-8',
    group: 'bidang',
    tag: 'Kaigo (Perawat Lansia)',
    japanese: 'たいちょうは いかが ですか。ゆっくり たちましょう。',
    reading: 'たいちょうは いかが ですか。ゆっくり たちましょう。',
    romaji: 'Taichou wa ikaga desu ka. Yukkuri tachimashou.',
    indonesian: 'Bagaimana kondisi badan Anda hari ini? Mari berdiri pelan-pelan.',
    whenToUse: 'Kalimat ramah saat menyapa dan membantu lansia (riyosha).',
  },
  {
    id: 'wp-9',
    group: 'bidang',
    tag: 'Restoran / Layanan',
    japanese: 'いらっしゃいませ！しょうしょう おまち ください。',
    reading: 'いらっしゃいませ！しょうしょう おまち ください。',
    romaji: 'Irasshaimase! Shoushou omachi kudasai.',
    indonesian: 'Selamat datang! Mohon tunggu sebentar.',
    whenToUse: 'Ucapan wajib penyambutan tamu di restoran, hotel, maupun minimarket.',
  },
];
