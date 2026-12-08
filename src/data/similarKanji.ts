/**
 * Curated "Awas Tertukar" (commonly confused look-alike Kanji) groups for Indonesian JLPT learners.
 * Each group shares a concise visual distinction tip in plain Indonesian.
 */

export interface SimilarKanjiMember {
  kanji: string;
  meaningId: string;
  cueId: string;
}

export interface SimilarKanjiGroup {
  tipId: string;
  members: readonly SimilarKanjiMember[];
}

export interface SimilarKanjiLookupResult {
  tipId: string;
  currentCueId: string;
  others: SimilarKanjiMember[];
}

export const SIMILAR_KANJI_GROUPS: readonly SimilarKanjiGroup[] = [
  {
    tipId: 'Perhatikan jumlah garis horizontal di dalam kotak dan garis atasnya.',
    members: [
      { kanji: '日', meaningId: 'hari / matahari', cueId: '1 garis di tengah' },
      { kanji: '目', meaningId: 'mata', cueId: '2 garis di tengah' },
      { kanji: '白', meaningId: 'putih', cueId: 'ada 1 goresan pendek di atas' },
      { kanji: '百', meaningId: 'seratus', cueId: 'garis atap datar di atas 白' },
    ],
  },
  {
    tipId: 'Bedakan arah kaki goresan dan ada tidaknya jarak di puncaknya.',
    members: [
      { kanji: '人', meaningId: 'orang', cueId: 'goresan kiri lebih panjang di atas' },
      { kanji: '入', meaningId: 'masuk', cueId: 'goresan kanan lebih panjang di atas' },
      { kanji: '八', meaningId: 'delapan', cueId: 'kedua garis tidak menyentuh di atas' },
    ],
  },
  {
    tipId: 'Semuanya berdasar bentuk 大 (besar), bedakan posisi titik atau garis atasnya.',
    members: [
      { kanji: '大', meaningId: 'besar', cueId: 'polos tanpa titik' },
      { kanji: '太', meaningId: 'gemuk / tebal', cueId: 'ada titik di bawah' },
      { kanji: '犬', meaningId: 'anjing', cueId: 'ada titik di kanan atas' },
      { kanji: '天', meaningId: 'langit / surga', cueId: 'garis datar tambahan di puncak' },
      { kanji: '夫', meaningId: 'suami', cueId: 'garis tengah menembus ke atas' },
    ],
  },
  {
    tipId: 'Bedakan garis tambahan di bawah pohon (木) dan radikal orang (亻) di kiri.',
    members: [
      { kanji: '木', meaningId: 'pohon / kayu', cueId: 'polos tanpa garis bawah' },
      { kanji: '本', meaningId: 'buku / asal', cueId: 'ada 1 garis potong di bawah (akar)' },
      { kanji: '休', meaningId: 'istirahat', cueId: 'orang (亻) bersandar di pohon (木)' },
      { kanji: '体', meaningId: 'tubuh / badan', cueId: 'orang (亻) + akar/buku (本)' },
    ],
  },
  {
    tipId: 'Cek garis mana yang lebih panjang: bawah atau atas.',
    members: [
      { kanji: '土', meaningId: 'tanah', cueId: 'garis bawah lebih panjang' },
      { kanji: '士', meaningId: 'ksatria / ahli', cueId: 'garis atas lebih panjang' },
      { kanji: '王', meaningId: 'raja', cueId: '3 garis datar tanpa titik' },
      { kanji: '玉', meaningId: 'permata / bola', cueId: 'seperti 王 tapi ada titik di kanan bawah' },
    ],
  },
  {
    tipId: 'Lihat apakah goresan vertikal menembus garis atas atau tidak.',
    members: [
      { kanji: '力', meaningId: 'tenaga / kekuatan', cueId: 'goresan menembus ke atas' },
      { kanji: '刀', meaningId: 'pedang / pisau', cueId: 'tidak menembus ke atas' },
    ],
  },
  {
    tipId: 'Cek isi di bawah lengkungan dan urutan goresan pertamanya.',
    members: [
      { kanji: '右', meaningId: 'kanan', cueId: 'di bawahnya 口 (mulut), garis miring menembus' },
      { kanji: '左', meaningId: 'kiri', cueId: 'di bawahnya エ (alat/kerja)' },
      { kanji: '石', meaningId: 'batu', cueId: 'garis miring tidak menembus garis atas' },
    ],
  },
  {
    tipId: 'Perhatikan goresan puncak: datar, miring, atau menembus ke atas.',
    members: [
      { kanji: '千', meaningId: 'seribu', cueId: 'atas miring ke kiri, 1 garis datar' },
      { kanji: '干', meaningId: 'kering', cueId: 'atas datar, tidak menembus' },
      { kanji: '午', meaningId: 'siang (tengah hari)', cueId: 'ekor pendek di kiri atas, tidak menembus' },
      { kanji: '牛', meaningId: 'sapi', cueId: 'seperti 午 tapi garis tengah menembus ke atas (tanduk)' },
    ],
  },
  {
    tipId: 'Sangat sering tertukar! Cek garis horizontal mana yang lebih panjang.',
    members: [
      { kanji: '未', meaningId: 'belum', cueId: 'garis atas lebih PENDEK (belum penuh)' },
      { kanji: '末', meaningId: 'akhir / ujung', cueId: 'garis atas lebih PANJANG (sudah di ujung)' },
    ],
  },
  {
    tipId: 'Semuanya punya komponen 寺 (kuil) di kanan—lihat radikal sebelah kirinya!',
    members: [
      { kanji: '待', meaningId: 'menunggu', cueId: 'kiri 彳 (melangkah/jalan)' },
      { kanji: '持', meaningId: 'memegang / membawa', cueId: 'kiri 扌 (tangan)' },
      { kanji: '特', meaningId: 'khusus / spesial', cueId: 'kiri 牜 (sapi)' },
      { kanji: '時', meaningId: 'waktu / jam', cueId: 'kiri 日 (matahari)' },
      { kanji: '寺', meaningId: 'kuil Buddha', cueId: 'berdiri sendiri tanpa radikal kiri' },
    ],
  },
  {
    tipId: 'Semuanya memakai gerbang 門—perhatikan isi di dalam gerbangnya.',
    members: [
      { kanji: '間', meaningId: 'antara / waktu', cueId: 'di dalam ada 日 (matahari)' },
      { kanji: '聞', meaningId: 'mendengar / bertanya', cueId: 'di dalam ada 耳 (telinga)' },
      { kanji: '問', meaningId: 'pertanyaan / soal', cueId: 'di dalam ada 口 (mulut)' },
      { kanji: '開', meaningId: 'membuka', cueId: 'di dalam ada 开 (palang dibuka)' },
      { kanji: '閉', meaningId: 'menutup', cueId: 'di dalam ada 才 (palang ditutup)' },
    ],
  },
  {
    tipId: 'Perhatikan kaki di bagian bawah kotak 目.',
    members: [
      { kanji: '見', meaningId: 'melihat', cueId: 'kaki melengkung 儿 (mata di atas kaki)' },
      { kanji: '貝', meaningId: 'kerang / uang', cueId: '2 titik pendek ハ di bawah' },
    ],
  },
  {
    tipId: 'Perhatikan bagian atasnya: jaring 罒 (membeli) vs 士 (menjual).',
    members: [
      { kanji: '買', meaningId: 'membeli', cueId: 'atas 罒 + bawah 貝 (uang)' },
      { kanji: '売', meaningId: 'menjual', cueId: 'atas 士 + bawah 儿' },
    ],
  },
  {
    tipId: 'Semuanya berawal radikal 言 (kata/bicara)—lihat sisi kanannya.',
    members: [
      { kanji: '話', meaningId: 'berbicara / cerita', cueId: 'kanan 舌 (lidah)' },
      { kanji: '語', meaningId: 'bahasa / kata', cueId: 'kanan 吾 (lima + mulut)' },
      { kanji: '読', meaningId: 'membaca', cueId: 'kanan 売 (menjual)' },
      { kanji: '説', meaningId: 'menjelaskan / teori', cueId: 'kanan 兌' },
    ],
  },
  {
    tipId: 'Lihat radikal kiri: orang (亻) untuk membuat, matahari (日) untuk kemarin.',
    members: [
      { kanji: '作', meaningId: 'membuat', cueId: 'kiri 亻 (orang yang membuat)' },
      { kanji: '昨', meaningId: 'kemarin / lalu', cueId: 'kiri 日 (hari yang lalu)' },
    ],
  },
  {
    tipId: 'Semua memakai 青 (biru)—bedakan radikal kirinya untuk menebak arti.',
    members: [
      { kanji: '晴', meaningId: 'cerah', cueId: 'kiri 日 (matahari)' },
      { kanji: '清', meaningId: 'jernih / bersih', cueId: 'kiri 氵 (air)' },
      { kanji: '静', meaningId: 'tenang / sunyi', cueId: 'kanan 争 (tenang di sebelah kiri 青)' },
      { kanji: '精', meaningId: 'semangat / halus', cueId: 'kiri 米 (beras)' },
      { kanji: '請', meaningId: 'memohon / meminta', cueId: 'kiri 言 (ucapan)' },
    ],
  },
  {
    tipId: 'Semuanya memakai radikal jalan ⻌—fokus pada bentuk di dalam lengkungannya.',
    members: [
      { kanji: '運', meaningId: 'membawa / nasib', cueId: 'di dalam 軍 (pasukan/kereta)' },
      { kanji: '遠', meaningId: 'jauh', cueId: 'di dalam 袁 (panjang/jauh)' },
      { kanji: '違', meaningId: 'berbeda / salah', cueId: 'di dalam 韋' },
      { kanji: '連', meaningId: 'mengajak / beruntun', cueId: 'di dalam 車 (mobil)' },
      { kanji: '進', meaningId: 'maju', cueId: 'di dalam 隹 (burung)' },
    ],
  },
  {
    tipId: 'Sama-sama berawal radikal makan 飠—lihat bagian kanannya.',
    members: [
      { kanji: '飲', meaningId: 'minum', cueId: 'kanan 欠 (mulut menganga minum)' },
      { kanji: '飯', meaningId: 'nasi / makan', cueId: 'kanan 反' },
      { kanji: '館', meaningId: 'gedung / balai', cueId: 'kanan 官 (pejabat/bangunan)' },
    ],
  },
  {
    tipId: 'Perhatikan bagian bawah burung (鳥): 4 titik api vs gunung 山 vs mulut 口.',
    members: [
      { kanji: '鳥', meaningId: 'burung', cueId: 'ada 4 titik 灬 di bawah' },
      { kanji: '島', meaningId: 'pulau', cueId: 'di bawahnya 山 (gunung di laut)' },
      { kanji: '鳴', meaningId: 'berkicau / berbunyi', cueId: 'ada 口 (mulut) di sebelah kiri 鳥' },
    ],
  },
  {
    tipId: 'Bentuk atapnya mirip—cek ada tidaknya titik di bawah atap dan radikal es 冫.',
    members: [
      { kanji: '今', meaningId: 'sekarang', cueId: 'garis datar pendek di dalam, bawah ┐' },
      { kanji: '令', meaningId: 'perintah', cueId: 'ada garis datar + マ di bawah' },
      { kanji: '冷', meaningId: 'dingin', cueId: 'ada radikal es 冫 (2 titik) di kiri 令' },
    ],
  },
  {
    tipId: 'Tambahan 1 garis miring panjang mengubah "kecil" menjadi "sedikit".',
    members: [
      { kanji: '小', meaningId: 'kecil', cueId: 'simetris, 3 goresan' },
      { kanji: '少', meaningId: 'sedikit', cueId: 'ada goresan miring panjang di bawah (4 goresan)' },
    ],
  },
  {
    tipId: 'Sama-sama punya 口 (mulut) di bawah—bedakan bagian atasnya.',
    members: [
      { kanji: '名', meaningId: 'nama', cueId: 'atas 夕 (sore, garis pendek tidak menyilang)' },
      { kanji: '各', meaningId: 'masing-masing', cueId: 'atas 夂 (garis menyilang di atas 口)' },
    ],
  },
  {
    tipId: 'Bedakan apakah ada titik puncak di atas garis datar.',
    members: [
      { kanji: '万', meaningId: 'sepuluh ribu', cueId: 'atap datar polos tanpa titik' },
      { kanji: '方', meaningId: 'arah / cara / orang', cueId: 'ada 1 titik pendek di puncak atas' },
    ],
  },
  {
    tipId: 'Semua berdasar kotak 田—lihat garis tengahnya menembus atas, bawah, atau keduanya!',
    members: [
      { kanji: '田', meaningId: 'sawah', cueId: 'garis tengah tidak menembus keluar' },
      { kanji: '由', meaningId: 'alasan / sebab', cueId: 'menembus ke ATAS saja' },
      { kanji: '甲', meaningId: 'cangkang / peringkat A', cueId: 'menembus ke BAWAH saja' },
      { kanji: '申', meaningId: 'menyatakan / melamar', cueId: 'menembus ke ATAS dan BAWAH' },
    ],
  },
  {
    tipId: 'Semuanya punya garis vertikal menembus kotak tengah—cek garis bawahnya.',
    members: [
      { kanji: '東', meaningId: 'timur', cueId: 'bawahnya kaki menyebar seperti 木 (matahari di balik pohon)' },
      { kanji: '車', meaningId: 'mobil / kendaraan', cueId: 'garis datar di atas dan bawah kotak 日' },
      { kanji: '重', meaningId: 'berat / menumpuk', cueId: 'puncak miring (千) + 里 di bawah' },
    ],
  },
  {
    tipId: 'Hanya berbeda radikal rumput 艹 di atas—tapi artinya sangat berbeda!',
    members: [
      { kanji: '楽', meaningId: 'menyenangkan / musik', cueId: 'tanpa radikal rumput di atas' },
      { kanji: '薬', meaningId: 'obat', cueId: 'ada radikal rumput/herbal 艹 di atas 楽' },
    ],
  },
  {
    tipId: 'Semuanya memakai radikal jalan ⻌—cek komponen di dalamnya.',
    members: [
      { kanji: '近', meaningId: 'dekat', cueId: 'di dalam 斤 (kapak)' },
      { kanji: '返', meaningId: 'mengembalikan', cueId: 'di dalam 反 (berbalik)' },
      { kanji: '辺', meaningId: 'sekitar / tepi', cueId: 'di dalam 刀 (pedang)' },
    ],
  },
  {
    tipId: 'Sama-sama berawal radikal jalan ⻌—bedakan bentuk di dalamnya.',
    members: [
      { kanji: '週', meaningId: 'minggu (pekan)', cueId: 'di dalam 周' },
      { kanji: '通', meaningId: 'melewati / pergi rutin', cueId: 'di dalam 甬' },
      { kanji: '道', meaningId: 'jalan / cara', cueId: 'di dalam 首 (kepala/leher)' },
      { kanji: '適', meaningId: 'cocok / sesuai', cueId: 'di dalam 啇' },
    ],
  },
  {
    tipId: 'Semuanya memakai 主 (utama/tuan)—perhatikan radikal sebelah kirinya!',
    members: [
      { kanji: '住', meaningId: 'tinggal', cueId: 'kiri 亻 (orang)' },
      { kanji: '注', meaningId: 'menuang / perhatian', cueId: 'kiri 氵 (air)' },
      { kanji: '柱', meaningId: 'tiang / pilar', cueId: 'kiri 木 (kayu)' },
      { kanji: '駐', meaningId: 'parkir / menetap', cueId: 'kiri 馬 (kuda/kendaraan)' },
    ],
  },
  {
    tipId: 'Semua memakai komponen 艮 di kanan—radikal kiri menentukan maknanya.',
    members: [
      { kanji: '銀', meaningId: 'perak / bank', cueId: 'kiri 金 (logam)' },
      { kanji: '限', meaningId: 'batas', cueId: 'kiri 阝 (bukit/batas)' },
      { kanji: '根', meaningId: 'akar', cueId: 'kiri 木 (pohon)' },
      { kanji: '眼', meaningId: 'mata / kacamata', cueId: 'kiri 目 (mata)' },
    ],
  },
  {
    tipId: 'Bedakan apakah ada 心 (hati) di bawah atau 竹 (bambu) di atas 相.',
    members: [
      { kanji: '相', meaningId: 'saling / lawan bicara', cueId: '木 + 目 saja' },
      { kanji: '想', meaningId: 'membayangkan / pikiran', cueId: 'ada 心 (hati) di bawah 相' },
      { kanji: '箱', meaningId: 'kotak / boks', cueId: 'ada 竹 (bambu) di atas 相' },
    ],
  },
  {
    tipId: 'Perhatikan radikal kiri (sutra 糸 vs logam 金) dan kanan 录/彔.',
    members: [
      { kanji: '緑', meaningId: 'hijau', cueId: 'kiri 糸 (benang) + kanan 录' },
      { kanji: '縁', meaningId: 'jodoh / tepi', cueId: 'kiri 糸 + kanan 彖' },
      { kanji: '録', meaningId: 'merekam / catatan', cueId: 'kiri 金 (logam) + kanan 录' },
    ],
  },
  {
    tipId: 'Semuanya mengandung bentuk 母/毎—cek ada tidaknya atap 𠂉 dan radikal kiri.',
    members: [
      { kanji: '母', meaningId: 'ibu', cueId: 'polos, 2 titik di dalam' },
      { kanji: '毎', meaningId: 'setiap', cueId: 'ada goresan atap 𠂉 di atas 母' },
      { kanji: '海', meaningId: 'laut', cueId: 'kiri 氵 (air) + 毎' },
      { kanji: '梅', meaningId: 'buah plum (ume)', cueId: 'kiri 木 (pohon) + 毎' },
    ],
  },
  {
    tipId: 'Radikal kiri berbeda: perempuan (女) vs mulut (口).',
    members: [
      { kanji: '妹', meaningId: 'adik perempuan', cueId: 'kiri 女 (perempuan) + 未' },
      { kanji: '味', meaningId: 'rasa', cueId: 'kiri 口 (mulut) + 未' },
    ],
  },
  {
    tipId: 'Semua mirip dengan 市 (kota)—bedakan radikal kirinya.',
    members: [
      { kanji: '姉', meaningId: 'kakak perempuan', cueId: 'kiri 女 (perempuan) + 市' },
      { kanji: '市', meaningId: 'kota / pasar', cueId: 'berdiri sendiri' },
      { kanji: '紙', meaningId: 'kertas', cueId: 'kiri 糸 (serat/benang) + 氏' },
    ],
  },
  {
    tipId: 'Tambahan radikal bambu 竹 di atas mengubah "adik laki-laki" jadi "urutan ke-".',
    members: [
      { kanji: '弟', meaningId: 'adik laki-laki', cueId: 'tanpa bambu di atas' },
      { kanji: '第', meaningId: 'ke- (urutan)', cueId: 'ada radikal bambu 竹 di atas' },
    ],
  },
  {
    tipId: 'Semuanya memakai atap 广 (bangunan)—lihat isi di bawah atapnya.',
    members: [
      { kanji: '広', meaningId: 'luas', cueId: 'isi ム sederhana' },
      { kanji: '店', meaningId: 'toko', cueId: 'isi 占' },
      { kanji: '度', meaningId: 'derajat / kali', cueId: 'isi 廿 + 又' },
      { kanji: '席', meaningId: 'kursi / tempat duduk', cueId: 'isi 廿 + 巾 (kain alas duduk)' },
    ],
  },
  {
    tipId: 'Sama-sama memakai radikal sakit 疒—lihat komponen di dalamnya.',
    members: [
      { kanji: '病', meaningId: 'penyakit', cueId: 'isi 丙' },
      { kanji: '痛', meaningId: 'sakit / nyeri', cueId: 'isi 甬' },
    ],
  },
  {
    tipId: 'Semuanya memakai 頁 (kepala/halaman) di kanan—cek bagian kirinya!',
    members: [
      { kanji: '頭', meaningId: 'kepala', cueId: 'kiri 豆 (kacang)' },
      { kanji: '題', meaningId: 'judul / topik / soal', cueId: 'kiri 是 menopang di bawah' },
      { kanji: '顔', meaningId: 'wajah', cueId: 'kiri 彦' },
      { kanji: '願', meaningId: 'berharap / memohon', cueId: 'kiri 原' },
    ],
  },
  {
    tipId: 'Kiri sama (立 + 木), hanya kanan yang beda: kapak 斤 vs melihat 見.',
    members: [
      { kanji: '新', meaningId: 'baru', cueId: 'kanan 斤 (memotong kayu baru)' },
      { kanji: '親', meaningId: 'orang tua / akrab', cueId: 'kanan 見 (mengawasi dari atas pohon)' },
    ],
  },
  {
    tipId: 'Sama-sama berawal 馬 (kuda)—lihat bagian kanannya.',
    members: [
      { kanji: '駅', meaningId: 'stasiun', cueId: 'kanan 尺' },
      { kanji: '験', meaningId: 'ujian / pengalaman', cueId: 'kanan 僉' },
      { kanji: '馬', meaningId: 'kuda', cueId: 'berdiri sendiri' },
    ],
  },
  {
    tipId: 'Bagian atasnya mirip (聿/尺)—lihat dasar paling bawahnya!',
    members: [
      { kanji: '昼', meaningId: 'siang hari', cueId: 'bawah 日 + garis dasar 一' },
      { kanji: '書', meaningId: 'menulis / buku', cueId: 'bawah 日 saja, atas banyak garis datar' },
      { kanji: '画', meaningId: 'gambar / rencana', cueId: '田 dibingkai kotak bawah 凵' },
    ],
  },
  {
    tipId: 'Semuanya mengandung 里 (desa)—cek tambahan di atas atau bawahnya.',
    members: [
      { kanji: '里', meaningId: 'kampung halaman', cueId: 'polos 田 + 土' },
      { kanji: '黒', meaningId: 'hitam', cueId: 'ada 4 titik api 灬 di bawah (jelaga)' },
      { kanji: '量', meaningId: 'jumlah / takaran', cueId: 'ada 旦 di atas 里' },
    ],
  },
  {
    tipId: 'Bentuk bawah sama-sama 早—bedakan ada tidaknya radikal rumput 艹 di atas.',
    members: [
      { kanji: '早', meaningId: 'cepat / pagi', cueId: 'tanpa rumput di atas' },
      { kanji: '草', meaningId: 'rumput', cueId: 'ada radikal rumput 艹 di atas 早' },
    ],
  },
  {
    tipId: 'Atapnya mirip (亠 + 口)—lihat bagian bawahnya.',
    members: [
      { kanji: '高', meaningId: 'tinggi / mahal', cueId: 'bawah 冂 berisi 口 lagi (menara bertingkat)' },
      { kanji: '京', meaningId: 'ibu kota', cueId: 'bawah 小 (kecil)' },
    ],
  },
  {
    tipId: 'Semuanya berawal radikal hujan 雨 di atas—lihat simbol di bawahnya.',
    members: [
      { kanji: '雪', meaningId: 'salju', cueId: 'bawah ヨ (salju bisa disapu)' },
      { kanji: '雲', meaningId: 'awan', cueId: 'bawah 云' },
      { kanji: '電', meaningId: 'listrik', cueId: 'bawah 田 dengan ekor melengkung (kilat)' },
    ],
  },
  {
    tipId: 'Tambahan 3 titik air 氵 di kiri mengubah "lebih dulu" menjadi "mencuci".',
    members: [
      { kanji: '先', meaningId: 'duluan / sebelumnya', cueId: 'tanpa radikal air' },
      { kanji: '洗', meaningId: 'mencuci', cueId: 'ada 氵 (air) di kiri 先' },
    ],
  },
  {
    tipId: 'Tambahan 3 titik air 氵 di kiri mengubah "abadi" menjadi "berenang".',
    members: [
      { kanji: '永', meaningId: 'abadi / lama', cueId: 'tanpa radikal air di kiri' },
      { kanji: '泳', meaningId: 'berenang', cueId: 'ada 氵 (air) di kiri 永' },
    ],
  },
  {
    tipId: 'Kanan sama (夬), radikal kiri membedakan keputusan (air) vs perasaan (hati).',
    members: [
      { kanji: '決', meaningId: 'memutuskan', cueId: 'kiri 氵 (air)' },
      { kanji: '快', meaningId: 'nyaman / menyenangkan', cueId: 'kiri 忄 (hati)' },
    ],
  },
  {
    tipId: 'Bagian atas sama (亦 versi ringkas), bedakan bawahnya: 攵 vs 心 (hati).',
    members: [
      { kanji: '変', meaningId: 'berubah / aneh', cueId: 'bawah 攵' },
      { kanji: '恋', meaningId: 'cinta / asmara', cueId: 'bawah 心 (hati)' },
    ],
  },
  {
    tipId: 'Semua memakai 己 di kanan—lihat radikal sebelah kirinya!',
    members: [
      { kanji: '記', meaningId: 'mencatat / ingatan', cueId: 'kiri 言 (kata/tulisan)' },
      { kanji: '起', meaningId: 'bangun / terjadi', cueId: 'kiri 走 (berlari/bangkit)' },
      { kanji: '配', meaningId: 'membagikan / khawatir', cueId: 'kiri 酉 (botol/wadah)' },
    ],
  },
  {
    tipId: 'Sama-sama memakai radikal orang 亻—cek garis mendatar di atas 口.',
    members: [
      { kanji: '使', meaningId: 'menggunakan', cueId: 'kanan 吏 (1 garis di atas 口)' },
      { kanji: '便', meaningId: 'praktis / surat', cueId: 'kanan 更 (ada 日 di tengah)' },
    ],
  },
  {
    tipId: 'Semuanya mengandung 各—cek radikal atas/kirinya!',
    members: [
      { kanji: '落', meaningId: 'jatuh / gugur', cueId: 'atas 艹 (daun) + kiri 氵 (air)' },
      { kanji: '客', meaningId: 'tamu / pelanggan', cueId: 'atas 宀 (atap rumah)' },
      { kanji: '格', meaningId: 'status / peringkat', cueId: 'kiri 木 (kayu)' },
    ],
  },
  {
    tipId: 'Atas mirip (bentuk tanduk domba), bedakan bagian bawahnya: 目 vs エ.',
    members: [
      { kanji: '着', meaningId: 'memakai baju / tiba', cueId: 'bawah 目 (mata)' },
      { kanji: '差', meaningId: 'perbedaan / selisih', cueId: 'bawah エ (alat kerja)' },
    ],
  },
  {
    tipId: 'Sama-sama berakhiran 攵 di kanan—lihat sisi kirinya.',
    members: [
      { kanji: '教', meaningId: 'mengajar', cueId: 'kiri 孝 (anak 子 belajar)' },
      { kanji: '数', meaningId: 'angka / menghitung', cueId: 'kiri 娄 (米 + 女)' },
    ],
  },
  {
    tipId: 'Perhatikan goresan atas: menyilang (友) vs atap datar miring (反).',
    members: [
      { kanji: '友', meaningId: 'teman', cueId: 'garis atas menyilang 𠂇 + 又' },
      { kanji: '反', meaningId: 'berlawanan / balik', cueId: 'atap 厂 + 又 (tidak menyilang)' },
    ],
  },
  {
    tipId: 'Sangat mirip! Cek apakah garis vertikal menembus garis datar atas.',
    members: [
      { kanji: '矢', meaningId: 'anak panah', cueId: 'tidak menembus garis atas' },
      { kanji: '失', meaningId: 'kehilangan / gagal', cueId: 'garis tengah menembus ke atas' },
    ],
  },
  {
    tipId: 'Semuanya memakai komponen atas 耂 (tua)—bedakan bagian bawahnya.',
    members: [
      { kanji: '考', meaningId: 'berpikir', cueId: 'bawah 丂 (melengkung)' },
      { kanji: '老', meaningId: 'tua', cueId: 'bawah ヒ' },
      { kanji: '者', meaningId: 'orang (pelaku)', cueId: 'bawah 日' },
    ],
  },
  {
    tipId: 'Sama-sama berawal radikal jalan 彳—cek bagian kanannya.',
    members: [
      { kanji: '行', meaningId: 'pergi / baris', cueId: 'kanan 亍 sederhana' },
      { kanji: '後', meaningId: 'belakang / setelah', cueId: 'kanan 幺 + 夂 (lebih padat)' },
    ],
  },
  {
    tipId: 'Sama-sama punya komponen 感/或—bedakan ada tidaknya garis tambahan di atas.',
    members: [
      { kanji: '感', meaningId: 'merasa / emosi', cueId: 'kiri atas ada 厂 (atap miring)' },
      { kanji: '惑', meaningId: 'bingung / ragu', cueId: 'tanpa atap miring di kiri atas' },
    ],
  },
];

const SIMILAR_KANJI_INDEX = new Map<string, SimilarKanjiGroup>();
for (const group of SIMILAR_KANJI_GROUPS) {
  for (const member of group.members) {
    if (!SIMILAR_KANJI_INDEX.has(member.kanji)) {
      SIMILAR_KANJI_INDEX.set(member.kanji, group);
    }
  }
}

export function getSimilarKanjiFor(
  kanjiChar: string,
): SimilarKanjiLookupResult | null {
  const ch = kanjiChar.trim().slice(0, 1);
  if (!ch) return null;
  const group = SIMILAR_KANJI_INDEX.get(ch);
  if (!group) return null;

  const current = group.members.find((m) => m.kanji === ch);
  const others = group.members.filter((m) => m.kanji !== ch);
  if (others.length === 0) return null;

  return {
    tipId: group.tipId,
    currentCueId: current?.cueId ?? '',
    others,
  };
}
