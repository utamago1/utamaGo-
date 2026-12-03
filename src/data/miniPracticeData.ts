import type { JlptLevel } from './utamagoContent';

export interface MiniQuestion {
  id: string;
  questionJa: string;
  questionId: string;
  options: string[];
  correctIndex: number;
  explanationId: string;
}

export interface MiniDokkaiPassage {
  id: string;
  level: JlptLevel;
  titleJa: string;
  titleId: string;
  readTimeMin: number;
  bodyJa: string;
  translationId: string;
  keyVocab: Array<{ ja: string; reading: string; id: string }>;
  questions: MiniQuestion[];
}

export interface MiniChoukaiLine {
  speaker: string;
  ja: string;
  id: string;
}

export interface MiniChoukaiDialogue {
  id: string;
  level: JlptLevel;
  titleJa: string;
  titleId: string;
  situationId: string;
  lines: MiniChoukaiLine[];
  questions: MiniQuestion[];
}

export const MINI_DOKKAI_PASSAGES: MiniDokkaiPassage[] = [
  // N5
  {
    id: 'dokkai-n5-1',
    level: 'N5',
    titleJa: '週末の予定',
    titleId: 'Rencana Akhir Pekan',
    readTimeMin: 2,
    bodyJa:
      '今週の日曜日、わたしは友達のアンディさんと東京の図書館へ行きます。午前は一緒に日本語を勉強します。昼ごはんは図書館の近くのラーメン屋で食べます。午後は公園を散歩してから、五時ごろ家に帰ります。',
    translationId:
      'Hari Minggu pekan ini, saya pergi ke perpustakaan Tokyo bersama teman saya, Andi. Pagi hari kami belajar bahasa Jepang bersama. Makan siang di kedai ramen dekat perpustakaan. Sore harinya setelah jalan-jalan di taman, sekitar jam 5 pulang ke rumah.',
    keyVocab: [
      { ja: '週末', reading: 'しゅうまつ', id: 'akhir pekan' },
      { ja: '図書館', reading: 'としょかん', id: 'perpustakaan' },
      { ja: '散歩する', reading: 'さんぽする', id: 'jalan-jalan' },
    ],
    questions: [
      {
        id: 'dn5-1-q1',
        questionJa: '二人は昼ごはんをどこで食べますか。',
        questionId: 'Di mana mereka berdua makan siang?',
        options: ['図書館の中', '図書館の近くのラーメン屋', '公園の中', 'アンディさんの家'],
        correctIndex: 1,
        explanationId:
          'Tertulis jelas: 「昼ごはんは図書館の近くのラーメン屋で食べます」(makan siang di kedai ramen dekat perpustakaan).',
      },
      {
        id: 'dn5-1-q2',
        questionJa: '午後は何をしますか。',
        questionId: 'Apa yang dilakukan pada sore hari?',
        options: ['日本語を勉強します', '映画を見ます', '公園を散歩します', '買い物をします'],
        correctIndex: 2,
        explanationId:
          'Pada sore hari (午後), mereka jalan-jalan di taman (公園を散歩して) lalu pulang sekitar jam 5.',
      },
    ],
  },
  {
    id: 'dokkai-n5-2',
    level: 'N5',
    titleJa: '図書館のお知らせ',
    titleId: 'Pengumuman Perpustakaan',
    readTimeMin: 2,
    bodyJa:
      'さくら図書館は毎日朝九時から夜八時まで開いています。しかし、月曜日は休みです。本は一人五冊まで、二週間借りることができます。館内では飲み物を飲まないでください。',
    translationId:
      'Perpustakaan Sakura buka setiap hari dari jam 9 pagi sampai jam 8 malam. Namun, hari Senin libur. Buku dapat dipinjam maksimal 5 buku per orang selama 2 minggu. Di dalam gedung dilarang minum minuman.',
    keyVocab: [
      { ja: '開く', reading: 'あく / ひらく', id: 'buka' },
      { ja: '借りる', reading: 'かりる', id: 'meminjam' },
      { ja: '館内', reading: 'かんない', id: 'di dalam gedung' },
    ],
    questions: [
      {
        id: 'dn5-2-q1',
        questionJa: '一人が借りられる本は何冊までですか。',
        questionId: 'Maksimal berapa buku yang bisa dipinjam satu orang?',
        options: ['二冊まで', '五冊まで', '八冊まで', '九冊まで'],
        correctIndex: 1,
        explanationId:
          'Tertulis 「本は一人五冊まで」(maksimal 5 buku per orang). 二週間 adalah durasi 2 minggu.',
      },
      {
        id: 'dn5-2-q2',
        questionJa: 'この図書館について正しいものはどれですか。',
        questionId: 'Manakah pernyataan yang benar tentang perpustakaan ini?',
        options: [
          '月曜日も開いています。',
          '夜九時まで開いています。',
          '館内で水を飲んでもいいです。',
          '本は二週間借りられます。',
        ],
        correctIndex: 3,
        explanationId:
          'Senin libur, tutup jam 8 malam, dilarang minum di dalam gedung. Yang benar adalah buku bisa dipinjam 2 minggu.',
      },
    ],
  },

  // N4
  {
    id: 'dokkai-n4-1',
    level: 'N4',
    titleJa: 'ゴミの出し方',
    titleId: 'Aturan Membuang Sampah',
    readTimeMin: 3,
    bodyJa:
      'このアパートでは、燃えるゴミは火曜日と金曜日の朝八時までに出すことになっています。ペットボトルと缶は水曜日です。夜のうちに出すと猫やカラスに荒らされることがあるので、必ず当日の朝に出してください。',
    translationId:
      'Di apartemen ini, sampah yang bisa dibakar ditetapkan dibuang paling lambat jam 8 pagi hari Selasa dan Jumat. Botol plastik dan kaleng pada hari Rabu. Karena jika ditaruh sejak malam bisa diobrak-abrik kucing atau gagak, pastikan membuangnya pada pagi hari H.',
    keyVocab: [
      { ja: '燃えるゴミ', reading: 'もえるゴミ', id: 'sampah yang bisa dibakar' },
      { ja: '当日', reading: 'とうじつ', id: 'hari H / hari tersebut' },
      { ja: '必ず', reading: 'かならず', id: 'pastikan / wajib' },
    ],
    questions: [
      {
        id: 'dn4-1-q1',
        questionJa: 'ペットボトルはいつ出しますか。',
        questionId: 'Kapan botol plastik dibuang?',
        options: ['火曜日の夜', '水曜日の朝', '金曜日の朝', '毎日'],
        correctIndex: 1,
        explanationId:
          'Botol plastik dan kaleng hari Rabu (水曜日), dan semua sampah wajib ditaruh pada pagi hari H (当日の朝).',
      },
      {
        id: 'dn4-1-q2',
        questionJa: 'どうして夜のうちにゴミを出してはいけませんか。',
        questionId: 'Mengapa tidak boleh menaruh sampah sejak malam sebelumnya?',
        options: [
          'においが強いから',
          '管理人が寝ているから',
          '猫やカラスに荒らされることがあるから',
          '朝八時に車が見えないから',
        ],
        correctIndex: 2,
        explanationId:
          'Alasannya tertulis tepat sebelum ので: 「猫やカラスに荒らされることがあるので」.',
      },
    ],
  },
  {
    id: 'dokkai-n4-2',
    level: 'N4',
    titleJa: 'アルバイトの面接',
    titleId: 'Wawancara Kerja Paruh Waktu',
    readTimeMin: 3,
    bodyJa:
      '昨日、コンビニのアルバイトの面接を受けました。最初はとても緊張しましたが、店長さんが優しく話してくれたので、だんだん落ち着きました。シフトは週三日、夕方五時から九時まで働けそうです。結果は明後日までに電話で連絡してくれるそうです。',
    translationId:
      'Kemarin saya mengikuti wawancara kerja paruh waktu di minimarket. Awalnya saya sangat gugup, tetapi karena manajer toko berbicara dengan ramah, saya perlahan menjadi tenang. Shift-nya sepertinya bisa kerja 3 hari seminggu, dari jam 5 sore sampai jam 9 malam. Katanya hasilnya akan dikabari lewat telepon paling lambat lusa.',
    keyVocab: [
      { ja: '面接', reading: 'めんせつ', id: 'wawancara' },
      { ja: '落ち着く', reading: 'おちつく', id: 'menjadi tenang' },
      { ja: '明後日', reading: 'あさって', id: 'lusa' },
    ],
    questions: [
      {
        id: 'dn4-2-q1',
        questionJa: '面接の結果はいつわかりますか。',
        questionId: 'Kapan hasil wawancara akan diketahui?',
        options: ['昨日', '今日', '明後日までに', '来週の月曜日'],
        correctIndex: 2,
        explanationId:
          'Tertulis: 「結果は明後日までに電話で連絡してくれるそうです」(paling lambat lusa).',
      },
    ],
  },

  // N3
  {
    id: 'dokkai-n3-1',
    level: 'N3',
    titleJa: 'メモを取る習慣',
    titleId: 'Kebiasaan Mencatat',
    readTimeMin: 3,
    bodyJa:
      '仕事でミスを減らすために、聞いたことをすぐメモする習慣は大切だ。頭の中だけで覚えておこうとしても、忙しいときにはうっかり忘れてしまうことが多い。さらに、メモを見返すことで自分の理解があいまいな点にも気づける。ただし、書くこと自体が目的になって話を聞き逃さないよう、キーワードだけ簡潔にまとめる工夫が必要である。',
    translationId:
      'Untuk mengurangi kesalahan kerja, kebiasaan segera mencatat hal yang didengar sangat penting. Meski berusaha mengingat di kepala saja, saat sibuk sering kali tidak sengaja lupa. Selain itu, dengan meninjau ulang catatan, kita juga bisa menyadari bagian yang pemahamannya masih samar. Namun, agar kegiatan menulis itu sendiri tidak menjadi tujuan hingga melewatkan pembicaraan, perlu siasat meringkas kata kuncinya saja secara singkat.',
    keyVocab: [
      { ja: 'うっかり', reading: 'うっかり', id: 'tidak sengaja / lengah' },
      { ja: '見返す', reading: 'みかえす', id: 'meninjau kembali' },
      { ja: '簡潔に', reading: 'かんけつに', id: 'secara ringkas' },
    ],
    questions: [
      {
        id: 'dn3-1-q1',
        questionJa: '筆者がメモを取るときに注意すべきだと言っていることは何か。',
        questionId: 'Apa yang menurut penulis perlu diperhatikan saat mencatat?',
        options: [
          '聞いた言葉をすべて一字一句書くこと',
          'メモを取らずに頭で覚えること',
          '話を聞き逃さないようキーワードだけ簡潔に書くこと',
          '仕事が終わってからまとめて思い出すこと',
        ],
        correctIndex: 2,
        explanationId:
          'Di kalimat terakhir (ただし〜), penulis menekankan menulis kata kunci secara ringkas (キーワードだけ簡潔にまとめる) agar tidak ketinggalan mendengar penjelasan.',
      },
    ],
  },
  {
    id: 'dokkai-n3-2',
    level: 'N3',
    titleJa: '短時間学習の効果',
    titleId: 'Efektivitas Belajar Singkat',
    readTimeMin: 3,
    bodyJa:
      '語学の勉強では、週末にまとめて三時間行うよりも、毎日十五分ずつ続けるほうが記憶に残りやすいと言われている。脳は繰り返し出会う情報を「重要だ」と判断する性質があるからだ。通学や通勤の合間など、すでに習慣になっている行動と組み合わせると、無理なく続けられる。',
    translationId:
      'Dalam belajar bahasa, dikatakan bahwa melakukannya 15 menit setiap hari lebih mudah melekat di ingatan dibandingkan sekaligus 3 jam di akhir pekan. Sebab otak memiliki sifat menilai informasi yang ditemui berulang kali sebagai hal "penting". Jika digabungkan dengan rutinitas yang sudah ada seperti sela perjalanan ke sekolah/kantor, kita dapat melanjutkannya tanpa terasa berat.',
    keyVocab: [
      { ja: '性質', reading: 'せいしつ', id: 'sifat / karakteristik' },
      { ja: '合間', reading: 'あいま', id: 'sela waktu' },
      { ja: '無理なく', reading: 'むりなく', id: 'tanpa memaksakan diri' },
    ],
    questions: [
      {
        id: 'dn3-2-q1',
        questionJa: '毎日少しずつ勉強するほうが良い理由は何か。',
        questionId: 'Mengapa belajar sedikit demi sedikit setiap hari lebih baik?',
        options: [
          '週末は忙しい人が多いから',
          '脳は繰り返し触れる情報を重要だと判断するから',
          '三時間勉強すると疲れて眠くなるから',
          '通勤電車の中が一番静かだから',
        ],
        correctIndex: 1,
        explanationId:
          'Dijelaskan dengan pola 〜からだ di kalimat kedua: otak menilai informasi yang ditemui berulang sebagai hal penting.',
      },
    ],
  },

  // N2
  {
    id: 'dokkai-n2-1',
    level: 'N2',
    titleJa: '「便利さ」と考える力',
    titleId: 'Kemudahan dan Daya Berpikir',
    readTimeMin: 4,
    bodyJa:
      '近年、検索ツールや翻訳アプリの精度が飛躍的に高まり、調べたい答えに数秒でたどり着けるようになった。それ自体は大きな恩恵だが、すぐに正解を得られる環境に慣れすぎると、「なぜそうなるのか」を立ち止まって考える機会が減りかねない。道具に頼るべき場面と、自力で思考を巡らせる場面を意識的に使い分ける姿勢が、これからの学びには不可欠である。',
    translationId:
      'Belakangan ini, akurasi alat pencarian dan aplikasi terjemahan meningkat pesat sehingga kita bisa mencapai jawaban yang dicari dalam hitungan detik. Hal itu sendiri merupakan manfaat besar, namun jika terlalu terbiasa dengan lingkungan yang langsung memberi jawaban benar, kesempatan untuk berhenti sejenak memikirkan "mengapa bisa begitu" berisiko berkurang. Sikap memilah secara sadar kapan harus mengandalkan alat dan kapan berpikir mandiri sangat penting bagi pembelajaran ke depan.',
    keyVocab: [
      { ja: '飛躍的に', reading: 'ひやくてきに', id: 'secara drastis / pesat' },
      { ja: '〜かねない', reading: 'かねない', id: 'berisiko / bisa saja (buruk)' },
      { ja: '使い分ける', reading: 'つかいわける', id: 'menggunakan secara tepat sesuai situasi' },
    ],
    questions: [
      {
        id: 'dn2-1-q1',
        questionJa: '筆者が最も主張したいことはどれか。',
        questionId: 'Apa gagasan utama yang paling ingin disampaikan penulis?',
        options: [
          '検索ツールや翻訳アプリは使わないほうがよい。',
          '道具に頼る場面と自分で考える場面を意識的に使い分けるべきだ。',
          '数秒で答えを探す力こそが今後の学びに最も重要だ。',
          '翻訳アプリの精度はまだ十分ではない。',
        ],
        correctIndex: 1,
        explanationId:
          'Kalimat penutup merangkum tesis utama dengan pola 〜不可欠である: memilah secara sadar kapan memakai alat dan kapan berpikir sendiri.',
      },
    ],
  },
  {
    id: 'dokkai-n2-2',
    level: 'N2',
    titleJa: '会議時間の見直し',
    titleId: 'Meninjau Ulang Durasi Rapat',
    readTimeMin: 4,
    bodyJa:
      '定例会議は慣例で「一時間」と設定されることが多いが、議題を事前に共有し、決定事項だけを絞って話し合えば、三十分で十分に結論が出るケースも少なくない。時間を短く区切ることで参加者の集中力が高まり、かえって建設的な意見が出やすくなるという報告もある。',
    translationId:
      'Rapat rutin sering kali ditetapkan "satu jam" karena kebiasaan, padahal jika agenda dibagikan sebelumnya dan pembahasan difokuskan hanya pada hal yang perlu diputuskan, tidak sedikit kasus di mana kesimpulan cukup tercapai dalam 30 menit. Ada pula laporan bahwa membatasi waktu lebih singkat meningkatkan fokus peserta dan justru mempermudah munculnya pendapat konstruktif.',
    keyVocab: [
      { ja: '慣例', reading: 'かんれい', id: 'kebiasaan / kelaziman' },
      { ja: 'かえって', reading: 'かえって', id: 'justru / malah' },
      { ja: '建設的', reading: 'けんせつてき', id: 'konstruktif' },
    ],
    questions: [
      {
        id: 'dn2-2-q1',
        questionJa: '会議時間を短くすることの利点として述べられているのはどれか。',
        questionId: 'Keuntungan apa yang disebutkan dari mempersingkat waktu rapat?',
        options: [
          '議題を共有する手間が省ける。',
          '参加人数を減らすことができる。',
          '集中力が高まり、建設的な意見が出やすくなる。',
          '定例会議を完全になくすことができる。',
        ],
        correctIndex: 2,
        explanationId:
          'Kalimat kedua menyatakan secara eksplisit: 「集中力が高まり、かえって建設的な意見が出やすくなる」.',
      },
    ],
  },

  // N1
  {
    id: 'dokkai-n1-1',
    level: 'N1',
    titleJa: '「余白」の役割',
    titleId: 'Peran Ruang Kosong (Yohaku)',
    readTimeMin: 4,
    bodyJa:
      '情報を余すところなく詰め込んだ設計は、一見すると親切に映る。しかし受け手の認知負荷という観点から見れば、すべてを語り尽くすことは必ずしも理解を深めることにはつながらない。あえて語らない「余白」を設けることで、読み手は自らの経験と照らし合わせて意味を補完する余地を得る。言い換えれば、優れた伝達とは情報量の多寡ではなく、受け手の思考をいかに誘発するかによって決まるのである。',
    translationId:
      'Desain yang memadatkan informasi tanpa sisa sekilas tampak ramah. Namun dilihat dari sudut pandang beban kognitif penerima, memaparkan segalanya belum tentu memperdalam pemahaman. Dengan sengaja menyediakan "ruang kosong (yohaku)" yang tidak diucapkan, pembaca memperoleh ruang untuk melengkapi makna dengan membandingkannya pada pengalamannya sendiri. Dengan kata lain, penyampaian yang unggul tidak ditentukan oleh banyak-sedikitnya informasi, melainkan sejauh mana ia memantik pemikiran penerima.',
    keyVocab: [
      { ja: '余すところなく', reading: 'あますところなく', id: 'tanpa menyisakan sedikit pun' },
      { ja: '補完する', reading: 'ほかんする', id: 'melengkapi / menyempurnakan' },
      { ja: '多寡', reading: 'たか', id: 'banyak-sedikitnya' },
    ],
    questions: [
      {
        id: 'dn1-1-q1',
        questionJa: '筆者の考えに最も近いものはどれか。',
        questionId: 'Manakah yang paling sesuai dengan pemikiran penulis?',
        options: [
          '読み手の誤解を防ぐため、情報は多いほど望ましい。',
          'あえて余白を残すことで、受け手が自ら考えて理解を深められる。',
          '認知負荷を減らすには、専門用語を一切使わないことが必要だ。',
          '読み手の経験に頼る伝達方法は、正確さに欠ける。',
        ],
        correctIndex: 1,
        explanationId:
          'Penulis menegaskan bahwa menyediakan 余白 memberi ruang pembaca melengkapi makna dan memantik pemikiran (思考を誘発する).',
      },
    ],
  },
  {
    id: 'dokkai-n1-2',
    level: 'N1',
    titleJa: '伝統の継承と刷新',
    titleId: 'Pewarisan dan Pembaruan Tradisi',
    readTimeMin: 4,
    bodyJa:
      '伝統とは過去の型を寸分違わず保存することだと思われがちだが、歴史を紐解けば、長く生き残ってきた文化ほど時代の要請に応じて柔軟に姿を変えてきたことがわかる。本質を見極めたうえで表現を刷新し続けてこそ、伝統は博物館の標本ではなく、現代に息づく営みとして次世代へ手渡されるのである。',
    translationId:
      'Tradisi sering dianggap sebagai pelestarian bentuk masa lalu tanpa bergeser sedikit pun, namun jika menelaah sejarah, tampak bahwa budaya yang bertahan lama justru secara lentur mengubah wujudnya mengikuti tuntutan zaman. Hanya dengan memahami esensinya lalu terus memperbarui ekspresinya, tradisi diwariskan ke generasi berikutnya sebagai praktik yang hidup di masa kini, bukan sekadar spesimen museum.',
    keyVocab: [
      { ja: '寸分違わず', reading: 'すんぶんたがわず', id: 'sama persis tanpa beda sedikit pun' },
      { ja: '紐解く', reading: 'ひもとく', id: 'menelaah / membuka catatan' },
      { ja: '刷新する', reading: 'さっしんする', id: 'memperbarui secara mendasar' },
    ],
    questions: [
      {
        id: 'dn1-2-q1',
        questionJa: '伝統が次世代へ受け継がれるために必要なことは何か。',
        questionId: 'Apa yang diperlukan agar tradisi dapat diwariskan ke generasi berikutnya?',
        options: [
          '過去の形式を一切変えずに厳格に守ること',
          '博物館に展示して誰でも見られるようにすること',
          '本質を見極めつつ時代に合わせて表現を刷新し続けること',
          '古い習慣をすべて廃止し、新しい文化を作ること',
        ],
        correctIndex: 2,
        explanationId:
          'Ditegaskan lewat pola 〜てこそ: memahami esensi (本質を見極めたうえで) dan terus memperbarui ekspresi (表現を刷新し続けてこそ).',
      },
    ],
  },
];

export const MINI_CHOUKAI_DIALOGUES: MiniChoukaiDialogue[] = [
  // N5
  {
    id: 'choukai-n5-1',
    level: 'N5',
    titleJa: 'カフェで注文する',
    titleId: 'Memesan di Kafe',
    situationId: 'Seorang pelanggan memesan minuman dan roti di kafe.',
    lines: [
      { speaker: '店員', ja: 'いらっしゃいませ。ご注文はお決まりですか。', id: 'Selamat datang. Sudah menentukan pesanan?' },
      { speaker: '客', ja: 'ホットコーヒーを一つと、サンドイッチをください。', id: 'Tolong satu kopi panas dan satu sandwich.' },
      { speaker: '店員', ja: '店内でお召し上がりですか。', id: 'Dimakan di tempat?' },
      { speaker: '客', ja: 'いいえ、持ち帰りでお願いします。', id: 'Tidak, dibungkus (takeaway) ya.' },
    ],
    questions: [
      {
        id: 'cn5-1-q1',
        questionJa: 'お客さんはどこで食べますか。',
        questionId: 'Di mana pelanggan akan makan/minum pesanannya?',
        options: ['店の中で食べます', '持ち帰ります', 'まだ決めていません', 'コーヒーだけ飲みます'],
        correctIndex: 1,
        explanationId:
          'Pelanggan menjawab 「いいえ、持ち帰りでお願いします」(dibawa pulang / takeaway).',
      },
    ],
  },
  {
    id: 'choukai-n5-2',
    level: 'N5',
    titleJa: '待ち合わせの時間',
    titleId: 'Waktu Janji Bertemu',
    situationId: 'Dua teman mengatur waktu bertemu di stasiun.',
    lines: [
      { speaker: '男', ja: '明日の映画は十時からだよね。何時に駅で会う？', id: 'Film besok mulai jam 10 kan. Jam berapa ketemu di stasiun?' },
      { speaker: '女', ja: '映画館まで歩いて十五分かかるから、九時半はどう？', id: 'Jalan ke bioskop makan waktu 15 menit, gimana kalau jam 9:30?' },
      { speaker: '男', ja: 'チケットも買いたいから、九時十五分にしよう。', id: 'Karena mau beli tiket juga, yuk jam 9:15 saja.' },
      { speaker: '女', ja: 'わかった。じゃあ、南口で待ってるね。', id: 'Oke. Kalau begitu aku tunggu di pintu selatan ya.' },
    ],
    questions: [
      {
        id: 'cn5-2-q1',
        questionJa: '二人は何時に会いますか。',
        questionId: 'Jam berapa mereka akhirnya sepakat bertemu?',
        options: ['9:00', '9:15', '9:30', '10:00'],
        correctIndex: 1,
        explanationId:
          'Awalnya diusulkan 9:30, namun akhirnya disepakati 9:15 (九時十五分) karena mau membeli tiket dulu.',
      },
    ],
  },

  // N4
  {
    id: 'choukai-n4-1',
    level: 'N4',
    titleJa: '病院の予約変更',
    titleId: 'Mengubah Jadwal Klinik',
    situationId: 'Pasien menelepon klinik untuk mengubah jadwal pemeriksaan.',
    lines: [
      { speaker: '受付', ja: 'はい、みどりクリニックです。', id: 'Halo, Klinik Midori.' },
      { speaker: '男', ja: 'あのう、木曜日の午後二時に予約している佐藤ですが、時間を変えられますか。', id: 'Permisi, saya Sato yang reservasi Kamis jam 2 siang, apakah bisa ubah jam?' },
      { speaker: '受付', ja: '木曜日は午後四時が空いていますが、いかがですか。', id: 'Hari Kamis ada slot kosong jam 4 sore, bagaimana?' },
      { speaker: '男', ja: '木曜日は用事ができたので、金曜日の午前中にお願いできますか。', id: 'Kamis saya ada urusan, bisa Jumat pagi?' },
      { speaker: '受付', ja: 'かしこまりました。金曜日の十時でお取りしました。', id: 'Baik. Sudah saya jadwalkan Jumat jam 10.' },
    ],
    questions: [
      {
        id: 'cn4-1-q1',
        questionJa: '佐藤さんの新しい予約はいつですか。',
        questionId: 'Kapan jadwal reservasi baru Bapak Sato?',
        options: ['木曜日の午後二時', '木曜日の午後四時', '金曜日の午前十時', '金曜日の午後二時'],
        correctIndex: 2,
        explanationId:
          'Slot Kamis jam 4 ditolak karena ada urusan, sehingga jadwal baru ditetapkan Jumat jam 10 pagi (金曜日の十時).',
      },
    ],
  },

  // N3
  {
    id: 'choukai-n3-1',
    level: 'N3',
    titleJa: 'プレゼンの準備',
    titleId: 'Persiapan Presentasi',
    situationId: 'Dua rekan kerja membagi tugas sebelum presentasi dimulai.',
    lines: [
      { speaker: '女', ja: '鈴木さん、今日のプレゼンの資料、印刷は終わった？', id: 'Suzuki, sudah selesai cetak materi presentasi hari ini?' },
      { speaker: '男', ja: 'うん、三十部用意して会議室に置いてきたよ。プロジェクターの確認はまだだけど。', id: 'Ya, sudah siap 30 rangkap dan kutaruh di ruang rapat. Cek proyektor sih belum.' },
      { speaker: '女', ja: 'じゃあ、プロジェクターはわたしが確認しておくね。鈴木さんは受付でお客さんを案内してもらえる？', id: 'Kalau begitu proyektor biar aku yang cek ya. Suzuki bisa bantu mengarahkan tamu di resepsionis?' },
      { speaker: '男', ja: '了解。すぐ向かうよ。', id: 'Siap. Aku langsung ke sana.' },
    ],
    questions: [
      {
        id: 'cn3-1-q1',
        questionJa: '男の人はこれからまず何をしますか。',
        questionId: 'Apa yang akan dilakukan pria itu selanjutnya?',
        options: [
          '資料を三十部印刷する',
          'プロジェクターを確認する',
          '受付でお客さんを案内する',
          '会議室を掃除する',
        ],
        correctIndex: 2,
        explanationId:
          'Materi sudah dicetak, proyektor dicek oleh rekan wanita, dan pria diminta mengarahkan tamu di resepsionis (受付でお客さんを案内する).',
      },
    ],
  },

  // N2
  {
    id: 'choukai-n2-1',
    level: 'N2',
    titleJa: '新商品のアンケート結果',
    titleId: 'Hasil Survei Produk Baru',
    situationId: 'Atasan dan staf membahas evaluasi produk minuman baru.',
    lines: [
      { speaker: '上司', ja: '先月発売したお茶、売れ行きはどう？', id: 'Teh yang rilis bulan lalu, bagaimana penjualannya?' },
      { speaker: '部下', ja: '味については「さっぱりしていて飲みやすい」と好評なんですが、リピート率が伸び悩んでいます。', id: 'Rasanya dipuji "segar dan mudah diminum", tapi tingkat pembelian ulang masih tersendat.' },
      { speaker: '上司', ja: '原因は何だろう。価格かな。', id: 'Kira-kira penyebabnya apa ya? Harga?' },
      { speaker: '部下', ja: 'アンケートでは価格より「量が少し物足りない」という声が一番多かったです。', id: 'Di survei, dibanding harga, suara terbanyak justru "ukurannya terasa kurang banyak".' },
      { speaker: '上司', ja: 'なるほど。では内容量を増やしたサイズを検討しよう。', id: 'Begitu ya. Kalau begitu mari pertimbangkan ukuran dengan isi lebih banyak.' },
    ],
    questions: [
      {
        id: 'cn2-1-q1',
        questionJa: 'リピート率が伸び悩んでいる一番の原因は何ですか。',
        questionId: 'Apa penyebab utama rendahnya pembelian ulang menurut survei?',
        options: ['味が濃すぎること', '価格が高すぎること', '量が少し物足りないこと', 'パッケージが目立たないこと'],
        correctIndex: 2,
        explanationId:
          'Staf menyebutkan suara terbanyak adalah 「量が少し物足りない」(isinya terasa kurang memuaskan).',
      },
    ],
  },

  // N1
  {
    id: 'choukai-n1-1',
    level: 'N1',
    titleJa: 'リモートワークの方針見直し',
    titleId: 'Evaluasi Kebijakan Kerja Jarak Jauh',
    situationId: 'Dua manajer membahas keseimbangan kerja remote dan tatap muka.',
    lines: [
      { speaker: '女', ja: '全社的に出社日数を増やす案が出ていますが、どう思われますか。', id: 'Ada usulan menambah hari masuk kantor secara menyeluruh, bagaimana pendapat Anda?' },
      { speaker: '男', ja: '対面での偶発的な相談が減っているのは事実ですが、一律に義務化すると優秀な人材の離職につながりかねません。', id: 'Memang benar diskusi spontan tatap muka berkurang, tapi mewajibkan secara seragam berisiko memicu keluarnya talenta unggul.' },
      { speaker: '女', ja: 'なるほど。業務内容に応じて部署ごとに裁量を持たせるほうが現実的ですね。', id: 'Begitu. Memberi keleluasaan per divisi sesuai jenis pekerjaan lebih realistis ya.' },
      { speaker: '男', ja: 'ええ、一律の規制ではなく、目的に沿った柔軟な運用を提案しましょう。', id: 'Ya, bukan aturan seragam, mari usulkan penerapan fleksibel sesuai tujuan.' },
    ],
    questions: [
      {
        id: 'cn1-1-q1',
        questionJa: '男の人が懸念していることは何か。',
        questionId: 'Apa yang dikhawatirkan oleh pria tersebut?',
        options: [
          'オフィスの家賃が増えること',
          '一律の出社義務化によって人材が流出すること',
          'オンライン会議の通信費が高くなること',
          '部署ごとのルールが分かりにくくなること',
        ],
        correctIndex: 1,
        explanationId:
          'Pria menyatakan 「一律に義務化すると優秀な人材の離職につながりかねません」(kewajiban seragam berisiko membuat talenta unggul mengundurkan diri).',
      },
    ],
  },
];
