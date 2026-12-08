import {
  MINI_DOKKAI_PASSAGES,
  type MiniQuestion,
} from './miniPracticeData';
import type { JlptLevel } from './utamagoContent';

export interface DokkaiRubySegment {
  text: string;
  reading?: string;
}

export interface GradedDokkaiPassage {
  id: string;
  level: JlptLevel;
  categoryId: string;
  titleJa: string;
  titleRuby: string;
  titleId: string;
  readTimeMin: number;
  bodyRuby: string;
  bodyJa: string;
  translationId: string;
  keyVocab: Array<{ ja: string; reading: string; id: string }>;
  questions: MiniQuestion[];
}

/**
 * Parses compact inline furigana markup like `週末[しゅうまつ]の予定[よてい]`
 * into structured segments for accessible `<ruby>` rendering.
 */
export function parseRubyMarkup(markup: string): DokkaiRubySegment[] {
  const segments: DokkaiRubySegment[] = [];
  const regex = /([^\s\[\]、。「」『』（）・，．！？\n]+?)\[([^\]]+)\]/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(markup)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: markup.slice(lastIndex, match.index) });
    }
    const baseText = match[1];
    const reading = match[2].trim();
    // Separate leading hiragana/katakana/punctuation that shouldn't receive kanji furigana
    const prefixMatch = baseText.match(
      /^([ぁ-んァ-ヶー・、。「」『』（）0-9０-９a-zA-Z]+)(.+)$/,
    );
    if (prefixMatch) {
      segments.push({ text: prefixMatch[1] });
      segments.push({ text: prefixMatch[2], reading });
    } else {
      segments.push({ text: baseText, reading });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < markup.length) {
    segments.push({ text: markup.slice(lastIndex) });
  }

  return segments;
}

export function stripRubyMarkup(markup: string): string {
  return markup.replace(/\[([^\]]+)\]/g, '');
}

const EXISTING_RUBY_OVERRIDES: Record<
  string,
  { categoryId: string; titleRuby: string; bodyRuby: string }
> = {
  'dokkai-n5-1': {
    categoryId: 'Keseharian',
    titleRuby: '週末[しゅうまつ]の予定[よてい]',
    bodyRuby:
      '今週[こんしゅう]の日曜日[にちようび]、わたしは友達[ともだち]のアンディさんと東京[とうきょう]の図書館[としょかん]へ行[い]きます。午前[ごぜん]は一緒[いっしょ]に日本語[にほんご]を勉強[べんきょう]します。昼[ひる]ごはんは図書館[としょかん]の近[ちか]くのラーメン屋[や]で食[た]べます。午後[ごご]は公園[こうえん]を散歩[さんぽ]してから、五時[ごじ]ごろ家[いえ]に帰[かえ]ります。',
  },
  'dokkai-n5-2': {
    categoryId: 'Pengumuman',
    titleRuby: '図書館[としょかん]のお知[し]らせ',
    bodyRuby:
      'さくら図書館[としょかん]は毎日[まいにち]朝九時[あさくじ]から夜八時[よるはちじ]まで開[あ]いています。しかし、月曜日[げつようび]は休[やす]みです。本[ほん]は一人五冊[ひとりごさつ]まで、二週間[にしゅうかん]借[か]りることができます。館内[かんない]では飲[の]み物[もの]を飲[の]まないでください。',
  },
  'dokkai-n4-1': {
    categoryId: 'Kehidupan Jepang',
    titleRuby: 'ゴミの出[だ]し方[かた]',
    bodyRuby:
      'このアパートでは、燃[も]えるゴミは火曜日[かようび]と金曜日[きんようび]の朝八時[あさはちじ]までに出[だ]すことになっています。ペットボトルと缶[かん]は水曜日[すいようび]です。夜[よる]のうちに出[だ]すと猫[ねこ]やカラスに荒[あ]らされることがあるので、必[かなら]ず当日[とうじつ]の朝[あさ]に出[だ]してください。',
  },
  'dokkai-n4-2': {
    categoryId: 'Kerja Paruh Waktu',
    titleRuby: 'アルバイトの面接[めんせつ]',
    bodyRuby:
      '昨日[きのう]、コンビニのアルバイトの面接[めんせつ]を受[う]けました。最初[さいしょ]はとても緊張[きんちょう]しましたが、店長[てんちょう]さんが優[やさ]しく話[はな]してくれたので、だんだん落[お]ち着[つ]きました。シフトは週三日[しゅうみっか]、夕方五時[ゆうがたごじ]から九時[くじ]まで働[はたら]けそうです。結果[けっか]は明後日[あさって]までに電話[でんわ]で連絡[れんらく]してくれるそうです。',
  },
  'dokkai-n3-1': {
    categoryId: 'Kebiasaan Kerja',
    titleRuby: 'メモを取[と]る習慣[しゅうかん]',
    bodyRuby:
      '仕事[しごと]でミスを減[へ]らすために、聞[き]いたことをすぐメモする習慣[しゅうかん]は大切[たいせつ]だ。頭[あたま]の中[なか]だけで覚[おぼ]えておこうとしても、忙[いそが]しいときにはうっかり忘[わす]れてしまうことが多[おお]い。さらに、メモを見返[みかえ]すことで自分[じぶん]の理解[りかい]があいまいな点[てん]にも気[き]づける。ただし、書[か]くこと自体[じたい]が目的[もくてき]になって話[はなし]を聞[き]き逃[のが]さないよう、キーワードだけ簡潔[かんけつ]にまとめる工夫[くふう]が必要[ひつよう]である。',
  },
  'dokkai-n3-2': {
    categoryId: 'Belajar Bahasa',
    titleRuby: '短時間学習[たんじかんがくしゅう]の効果[こうか]',
    bodyRuby:
      '語学[ごがく]の勉強[べんきょう]では、週末[しゅうまつ]にまとめて三時間[さんじかん]行[おこな]うよりも、毎日十五分[まいにちじゅうごふん]ずつ続[つづ]けるほうが記憶[きおく]に残[のこ]りやすいと言[い]われている。脳[のう]は繰[く]り返[かえ]し出会[であ]う情報[じょうほう]を「重要[じゅうよう]だ」と判断[はんだん]する性質[せいしつ]があるからだ。通学[つうがく]や通勤[つうきん]の合間[あいま]など、すでに習慣[しゅうかん]になっている行動[こうどう]と組[く]み合[あ]わせると、無理[むり]なく続[つづ]けられる。',
  },
  'dokkai-n2-1': {
    categoryId: 'Opini',
    titleRuby: '「便利[べんり]さ」と考[かんが]える力[ちから]',
    bodyRuby:
      '近年[きんねん]、検索[けんさく]ツールや翻訳[ほんやく]アプリの精度[せいど]が飛躍的[ひやくてき]に高[たか]まり、調[しら]べたい答[こた]えに数秒[すうびょう]でたどり着[つ]けるようになった。それ自体[じたい]は大[おお]きな恩恵[おんけい]だが、すぐに正解[せいかい]を得[え]られる環境[かんきょう]に慣[な]れすぎると、「なぜそうなるのか」を立[た]ち止[ど]まって考[かんが]える機会[きかい]が減[へ]りかねない。道具[どうぐ]に頼[たよ]るべき場面[ばめん]と、自力[じりき]で思考[しこう]を巡[めぐ]らせる場面[ばめん]を意識的[いしきてき]に使[つか]い分[わ]ける姿勢[しせい]が、これからの学[まな]びには不可欠[ふかけつ]である。',
  },
  'dokkai-n2-2': {
    categoryId: 'Lingkungan Kerja',
    titleRuby: '会議時間[かいぎじかん]の見直[みなお]し',
    bodyRuby:
      '定例会議[ていれいかいぎ]は慣例[かんれい]で「一時間[いちじかん]」と設定[せってい]されることが多[おお]いが、議題[ぎだい]を事前[じぜん]に共有[きょうゆう]し、決定事項[けっていじこう]だけを絞[しぼ]って話[はな]し合[あ]えば、三十分[さんじゅっぷん]で十分[じゅうぶん]に結論[けつろん]が出[で]るケースも少[すく]なくない。時間[じかん]を短[みじか]く区切[くぎ]ることで参加者[さんかしゃ]の集中力[しゅうちゅうりょく]が高[たか]まり、かえって建設的[けんせつてき]な意見[いけん]が出[で]やすくなるという報告[ほうこく]もある。',
  },
  'dokkai-n1-1': {
    categoryId: 'Esai',
    titleRuby: '「余白[よはく]」の役割[やくわり]',
    bodyRuby:
      '情報[じょうほう]を余[あま]すところなく詰[つ]め込[こ]んだ設計[せっけい]は、一見[いっけん]すると親切[しんせつ]に映[うつ]る。しかし受[う]け手[て]の認知負荷[にんちふか]という観点[かんてん]から見[み]れば、すべてを語[かた]り尽[つ]くすことは必[かなら]ずしも理解[りかい]を深[ふか]めることにはつながらない。あえて語[かた]らない「余白[よはく]」を設[もう]けることで、読[よ]み手[て]は自[みずか]らの経験[けいけん]と照[て]らし合[あ]わせて意味[いみ]を補完[ほかん]する余地[よち]を得[え]る。言[い]い換[か]えれば、優[すぐ]れた伝達[でんたつ]とは情報量[じょうほうりょう]の多寡[たか]ではなく、受[う]け手[て]の思考[しこう]をいかに誘発[ゆうはつ]するかによって決[き]まるのである。',
  },
  'dokkai-n1-2': {
    categoryId: 'Budaya & Esai',
    titleRuby: '伝統[でんとう]の継承[けいしょう]と刷新[さっしん]',
    bodyRuby:
      '伝統[でんとう]とは過去[かこ]の型[かた]を寸分違[すんぶんたが]わず保存[ほぞん]することだと思[おも]われがちだが、歴史[れきし]を紐解[ひもと]けば、長[なが]く生[い]き残[のこ]ってきた文化[ぶんか]ほど時代[じだい]の要請[ようせい]に応[おう]じて柔軟[じゅうなん]に姿[すがた]を変[か]えてきたことがわかる。本質[ほんしつ]を見極[みきわ]めたうえで表現[ひょうげん]を刷新[さっしん]し続[つづ]けてこそ、伝統[でんとう]は博物館[はくぶつかん]の標本[ひょうほん]ではなく、現代[げんだい]に息[いき]づく営[いとな]みとして次世代[じせだい]へ手渡[てわた]されるのである。',
  },
};

const ADDITIONAL_GRADED_PASSAGES: Array<Omit<GradedDokkaiPassage, 'bodyJa'>> = [
  // N5 (+2 -> total 4)
  {
    id: 'dokkai-n5-3',
    level: 'N5',
    categoryId: 'Pesan Singkat',
    titleJa: '友達へのメッセージ',
    titleRuby: '友達[ともだち]へのメッセージ',
    titleId: 'Pesan untuk Teman',
    readTimeMin: 2,
    bodyRuby:
      'リナさん、こんにちは。あしたのパーティーですが、雨[あめ]が降[ふ]るので、公園[こうえん]ではなくてわたしの家[いえ]でしましょう。時間[じかん]は午後二時[ごごにじ]からです。飲[の]み物[もの]はわたしが買[か]っておきますから、何[なに]も持[も]ってこなくていいですよ。',
    translationId:
      'Halo Rina. Tentang pesta besok, karena akan turun hujan, yuk adakan di rumahku saja, bukan di taman. Waktunya mulai jam 2 siang. Minuman sudah kubelikan, jadi tidak perlu membawa apa-apa ya.',
    keyVocab: [
      { ja: '降る', reading: 'ふる', id: 'turun (hujan/salju)' },
      { ja: '買っておく', reading: 'かっておく', id: 'membelikan terlebih dahulu' },
      { ja: '持ってこない', reading: 'もってこない', id: 'tidak membawa datang' },
    ],
    questions: [
      {
        id: 'dn5-3-q1',
        questionJa: 'あしたのパーティーはどこでしますか。',
        questionId: 'Di mana pesta besok akan diadakan?',
        options: ['公園', 'リナさんの家', 'メッセージを書いた人の家', 'レストラン'],
        correctIndex: 2,
        explanationId:
          'Pengirim menulis 「公園ではなくてわたしの家でしましょう」(bukan di taman, tapi di rumahku).',
      },
      {
        id: 'dn5-3-q2',
        questionJa: 'リナさんは何を持っていきますか。',
        questionId: 'Apa yang perlu dibawa oleh Rina?',
        options: ['飲み物', '傘とお菓子', '昼ごはん', '何も持っていかなくていい'],
        correctIndex: 3,
        explanationId:
          'Tertulis jelas: 「何も持ってこなくていいですよ」(tidak perlu membawa apa-apa).',
      },
    ],
  },
  {
    id: 'dokkai-n5-4',
    level: 'N5',
    categoryId: 'Keseharian',
    titleJa: 'わたしの朝ごはん',
    titleRuby: 'わたしの朝[あさ]ごはん',
    titleId: 'Sarapan Pagiku',
    readTimeMin: 2,
    bodyRuby:
      'わたしは毎朝六時半[まいあさろくじはん]に起[お]きます。いつもパンと卵[たまご]を食[た]べて、コーヒーを飲[の]みます。でも、日曜日[にちようび]は時間[じかん]がたくさんあるので、ときどき日本[にほん]の朝[あさ]ごはんを作[つく]ります。ごはん、みそ汁[しる]、焼[や]き魚[ざかな]はとてもおいしいです。',
    translationId:
      'Saya bangun setiap pagi pukul 6:30. Biasanya saya makan roti dan telur, lalu minum kopi. Tetapi, pada hari Minggu karena punya banyak waktu, kadang-kadang saya membuat sarapan ala Jepang. Nasi, sup miso, dan ikan bakar sangat enak.',
    keyVocab: [
      { ja: '卵', reading: 'たまご', id: 'telur' },
      { ja: 'みそ汁', reading: 'みそしる', id: 'sup miso' },
      { ja: '焼き魚', reading: 'やきざかな', id: 'ikan bakar' },
    ],
    questions: [
      {
        id: 'dn5-4-q1',
        questionJa: 'この人はふつうの朝、何を食べますか。',
        questionId: 'Biasanya pada pagi biasa, orang ini makan apa?',
        options: ['パンと卵', 'ごはんとみそ汁', 'ラーメン', '何も食べない'],
        correctIndex: 0,
        explanationId:
          'Kalimat kedua menyatakan: 「いつもパンと卵を食べて、コーヒーを飲みます」.',
      },
      {
        id: 'dn5-4-q2',
        questionJa: 'どうして日曜日に日本の朝ごはんを作りますか。',
        questionId: 'Mengapa membuat sarapan ala Jepang di hari Minggu?',
        options: [
          'パンがないから',
          '時間がたくさんあるから',
          '友達が来るから',
          'スーパーが安いから',
        ],
        correctIndex: 1,
        explanationId:
          'Alasannya ditulis tepat sebelum ので: 「日曜日は時間がたくさんあるので」.',
      },
    ],
  },

  // N4 (+2 -> total 4)
  {
    id: 'dokkai-n4-3',
    level: 'N4',
    categoryId: 'Pengumuman',
    titleJa: '日本語教室の案内',
    titleRuby: '日本語教室[にほんごきょうしつ]の案内[あんない]',
    titleId: 'Info Kelas Bahasa Jepang',
    readTimeMin: 3,
    bodyRuby:
      '市役所[しやくしょ]の隣[となり]のセンターで、外国人[がいこくじん]のための日本語教室[にほんごきょうしつ]を開[ひら]いています。毎週土曜日[まいしゅうどようび]の午前十時[ごぜんじゅうじ]から十一時半[じゅういちじはん]までです。参加費[さんかひ]は無料[むりょう]ですが、テキスト代[だい]だけ千円[せんえん]かかります。初[はじ]めて参加[さんか]する人[ひと]は、水曜日[すいようび]までにメールで申[もう]し込[こ]んでください。',
    translationId:
      'Di gedung pusat sebelah balai kota diadakan kelas bahasa Jepang untuk warga asing. Setiap Sabtu pukul 10:00 sampai 11:30 pagi. Biaya partisipasi gratis, namun hanya biaya buku teks yang dikenakan 1.000 yen. Bagi yang ikut pertama kali, silakan mendaftar lewat email paling lambat hari Rabu.',
    keyVocab: [
      { ja: '市役所', reading: 'しやくしょ', id: 'balai kota' },
      { ja: '無料', reading: 'むりょう', id: 'gratis' },
      { ja: '申し込む', reading: 'もうしこむ', id: 'mendaftar' },
    ],
    questions: [
      {
        id: 'dn4-3-q1',
        questionJa: 'この教室に参加するとき、お金はいくら必要ですか。',
        questionId: 'Berapa biaya yang diperlukan saat mengikuti kelas ini?',
        options: [
          'まったくかからない',
          'テキスト代として千円かかる',
          '毎週千円かかる',
          '参加費が二千円かかる',
        ],
        correctIndex: 1,
        explanationId:
          'Biaya ikut gratis (無料), tetapi biaya buku teks (テキスト代) sebesar 1.000 yen.',
      },
      {
        id: 'dn4-3-q2',
        questionJa: '初めて参加する人はどうすればいいですか。',
        questionId: 'Apa yang harus dilakukan peserta baru?',
        options: [
          '土曜日に直接会場へ行く',
          '水曜日までにメールで申し込む',
          '市役所に電話する',
          '本屋でテキストを買う',
        ],
        correctIndex: 1,
        explanationId:
          'Tertulis di kalimat terakhir: 「水曜日までにメールで申し込んでください」.',
      },
    ],
  },
  {
    id: 'dokkai-n4-4',
    level: 'N4',
    categoryId: 'Email Kerja',
    titleJa: 'シフト交換のお願い',
    titleRuby: 'シフト交換[こうかん]のお願[ねが]い',
    titleId: 'Permohonan Tukar Shift',
    readTimeMin: 3,
    bodyRuby:
      '田中[たなか]さん、お疲[つか]れ様[さま]です。来週[らいしゅう]の木曜日[もくようび]ですが、病院[びょういん]へ行[い]かなければならなくなりました。もしよろしければ、木曜日[もくようび]の午後[ごご]のシフトを代[か]わっていただけませんか。そのかわり、金曜日[きんようび]か土曜日[どようび]にわたしが入[はい]れます。お返事[へんじ]をお待[ま]ちしています。',
    translationId:
      'Halo Tanaka-san, terima kasih atas kerja kerasnya. Tentang hari Kamis minggu depan, saya mendadak harus pergi ke rumah sakit. Jika berkenan, maukah menggantikan shift Kamis siang saya? Sebagai gantinya, saya bisa masuk di hari Jumat atau Sabtu. Saya tunggu balasannya.',
    keyVocab: [
      { ja: '代わる', reading: 'かわる', id: 'menggantikan' },
      { ja: 'そのかわり', reading: 'そのかわり', id: 'sebagai gantinya' },
      { ja: '返事', reading: 'へんじ', id: 'balasan' },
    ],
    questions: [
      {
        id: 'dn4-4-q1',
        questionJa: 'このメールを書いた人は、なぜ木曜日に働けませんか。',
        questionId: 'Mengapa pengirim email tidak bisa bekerja hari Kamis?',
        options: [
          '旅行に行くから',
          '病院へ行かなければならないから',
          '試験があるから',
          '家族が日本へ来るから',
        ],
        correctIndex: 1,
        explanationId:
          'Tertulis: 「病院へ行かなければならなくなりました」(harus pergi ke rumah sakit).',
      },
      {
        id: 'dn4-4-q2',
        questionJa: 'メールを書いた人は、かわりにいつ働けると言っていますか。',
        questionId: 'Sebagai gantinya, kapan pengirim bisa masuk kerja?',
        options: ['月曜日か火曜日', '水曜日の午後', '金曜日か土曜日', '日曜日だけ'],
        correctIndex: 2,
        explanationId:
          'Tertulis 「そのかわり、金曜日か土曜日にわたしが入れます」.',
      },
    ],
  },

  // N3 (+2 -> total 4)
  {
    id: 'dokkai-n3-3',
    level: 'N3',
    categoryId: 'Email Bisnis',
    titleJa: '打ち合わせ日程の変更',
    titleRuby: '打[う]ち合[あ]わせ日程[にってい]の変更[へんこう]',
    titleId: 'Perubahan Jadwal Rapat',
    readTimeMin: 3,
    bodyRuby:
      'いつもお世話[せわ]になっております。今週金曜日[こんしゅうきんようび]の午後二時[ごごにじ]に予定[よてい]しておりました打[う]ち合[あ]わせについてご相談[そうだん]です。急[きゅう]な出張[しゅっちょう]が入[はい]ってしまったため、来週火曜日[らいしゅうかようび]の午前十時[ごぜんじゅうじ]、または水曜日[すいようび]の午後三時[ごごさんじ]に変更[へんこう]していただけないでしょうか。直前[ちょくぜん]のご連絡[れんらく]となり大変申[たいへんもう]し訳[わけ]ありません。',
    translationId:
      'Terima kasih atas kerja samanya selama ini. Saya ingin berkonsultasi mengenai rapat yang dijadwalkan Jumat minggu ini pukul 14:00. Karena ada dinas mendadak, apakah berkenan memindahkannya ke Selasa minggu depan pukul 10:00 atau Rabu pukul 15:00? Mohon maaf sebesar-besarnya atas pemberitahuan mendadak ini.',
    keyVocab: [
      { ja: '打ち合わせ', reading: 'うちあわせ', id: 'rapat koordinasi' },
      { ja: '出張', reading: 'しゅっちょう', id: 'perjalanan dinas' },
      { ja: '直前', reading: 'ちょくぜん', id: 'tepat sebelum / mendadak' },
    ],
    questions: [
      {
        id: 'dn3-3-q1',
        questionJa: '打ち合わせの日程を変えたい理由は何か。',
        questionId: 'Apa alasan ingin mengubah jadwal rapat?',
        options: [
          '資料の準備が間に合わないから',
          '急な出張が入ったから',
          '会議室が予約できなかったから',
          '体調を崩したから',
        ],
        correctIndex: 1,
        explanationId:
          'Alasan tertulis jelas dengan 〜ため: 「急な出張が入ってしまったため」.',
      },
      {
        id: 'dn3-3-q2',
        questionJa: '新しい候補として挙げられているのはどれか。',
        questionId: 'Manakah opsi jadwal baru yang diusulkan?',
        options: [
          '今週金曜日の午後三時',
          '来週月曜日の午前十時',
          '来週火曜日の午前十時か水曜日の午後三時',
          '来週金曜日の午後二時',
        ],
        correctIndex: 2,
        explanationId:
          'Dua kandidat waktu yang diusulkan adalah Selasa pukul 10:00 atau Rabu pukul 15:00 minggu depan.',
      },
    ],
  },
  {
    id: 'dokkai-n3-4',
    level: 'N3',
    categoryId: 'Kehidupan Jepang',
    titleJa: '食品ロスを減らす工夫',
    titleRuby: '食品[しょくひん]ロスを減[へ]らす工夫[くふう]',
    titleId: 'Upaya Mengurangi Limbah Makanan',
    readTimeMin: 3,
    bodyRuby:
      '最近[さいきん]、スーパーやコンビニでは、消費期限[しょうひきげん]が近[ちか]づいたお弁当[べんとう]やパンに割引[わりびき]シールを貼[は]るだけでなく、棚[たな]の手前[てまえ]にある商品[しょうひん]から選[えら]ぶ「てまえどり」を呼[よ]びかけている。すぐ食[た]べる予定[よてい]のものを手前[てまえ]から買[か]うだけでも、まだ食[た]べられるのに捨[す]てられてしまう食品[しょくひん]を大[おお]きく減[へ]らすことができるからだ。',
    translationId:
      'Akhir-akhir ini di supermarket dan minimarket, selain menempel stiker diskon pada bento dan roti yang mendekati tanggal kedaluwarsa, mereka juga mengajak gerakan "temaedori" yaitu mengambil produk dari bagian depan rak. Sebab hanya dengan membeli dari barisan depan untuk makanan yang akan segera dimakan, makanan layak konsumsi yang terbuang dapat berkurang drastis.',
    keyVocab: [
      { ja: '消費期限', reading: 'しょうひきげん', id: 'batas layak konsumsi' },
      { ja: '手前', reading: 'てまえ', id: 'bagian depan / terdekat' },
      { ja: '呼びかける', reading: 'よびかける', id: 'mengajak / mengimbau' },
    ],
    questions: [
      {
        id: 'dn3-4-q1',
        questionJa: '「てまえどり」とはどのような行動か。',
        questionId: 'Tindakan seperti apa yang dimaksud dengan "temaedori"?',
        options: [
          '割引シールが貼られるまで店で待つこと',
          'すぐ食べる商品を棚の手前から選ぶこと',
          '賞味期限が一番長い商品を奥から取ること',
          '毎日必要な分だけ家で料理すること',
        ],
        correctIndex: 1,
        explanationId:
          'Dijelaskan secara eksplisit: 「棚の手前にある商品から選ぶ『てまえどり』」.',
      },
    ],
  },

  // N2 (+2 -> total 4)
  {
    id: 'dokkai-n2-3',
    level: 'N2',
    categoryId: 'Lingkungan Kerja',
    titleJa: '報連相のタイミング',
    titleRuby: '報連相[ほうれんそう]のタイミング',
    titleId: 'Ketepatan Waktu Ho-Ren-So',
    readTimeMin: 4,
    bodyRuby:
      '職場[しょくば]でトラブルが起[お]きたとき、自分[じぶん]で解決[かいけつ]してから報告[ほうこく]しようとして時間[じかん]を費[つい]やしてしまう人[ひと]は少[すく]なくない。しかし、問題[もんだい]が小[ちい]さいうちに状況[じょうきょう]を共有[きょうゆう]しておけば、周囲[しゅうい]の助言[じょげん]を得[え]て被害[ひがい]を最小限[さいしょうげん]に抑[おさ]えられる。特[とく]に悪[わる]い報告[ほうこく]ほど早[はや]めに行[おこな]うことが、結果的[けっかてき]にチーム全体[ぜんたい]の信頼[しんらい]を守[まも]ることにつながるのである。',
    translationId:
      'Saat terjadi masalah di tempat kerja, tidak sedikit orang yang menghabiskan waktu mencoba menyelesaikannya sendiri sebelum melapor. Padahal, jika membagikan situasi selagi masalah masih kecil, kita bisa memperoleh saran sekitar dan menekan dampak seminimal mungkin. Justru laporan buruk yang dilakukan lebih awal pada akhirnya menjaga kepercayaan seluruh tim.',
    keyVocab: [
      { ja: '費やす', reading: 'ついやす', id: 'menghabiskan (waktu/biaya)' },
      { ja: '最小限に抑える', reading: 'さいしょうげんにおさえる', id: 'menekan hingga seminimal mungkin' },
      { ja: '信頼', reading: 'しんらい', id: 'kepercayaan' },
    ],
    questions: [
      {
        id: 'dn2-3-q1',
        questionJa: 'トラブルが起きたとき、筆者はどうすべきだと述べているか。',
        questionId: 'Menurut penulis, apa yang sebaiknya dilakukan ketika masalah terjadi?',
        options: [
          '完全に解決してから上司に報告すべきだ',
          '問題が小さいうちに早めに状況を共有すべきだ',
          '周囲に迷惑をかけないよう一人で対応すべきだ',
          '良い報告だけを優先して伝えるべきだ',
        ],
        correctIndex: 1,
        explanationId:
          'Penulis menegaskan agar membagikan situasi selagi masalah kecil (問題が小さいうちに) dan segera menyampaikan laporan buruk (悪い報告ほど早めに行う).',
      },
    ],
  },
  {
    id: 'dokkai-n2-4',
    level: 'N2',
    categoryId: 'Masyarakat',
    titleJa: 'キャッシュレス決済の広がり',
    titleRuby: 'キャッシュレス決済[けっさい]の広[ひろ]がり',
    titleId: 'Meluasnya Pembayaran Nontunai',
    readTimeMin: 4,
    bodyRuby:
      'スマートフォンや交通系[こうつうけい]ICカードによる決済[けっさい]が普及[ふきゅう]し、小銭[こぜに]を出[だ]す手間[てま]が省[はぶ]けるようになった。一方で、お金[かね]を使[つか]っている実感[じっかん]が薄[うす]れ、気[き]づかないうちに支出[ししゅつ]が増[ふ]えてしまうという課題[かだい]も指摘[してき]されている。利便性[りべんせい]を享受[きょうじゅ]しつつも、利用履歴[りようりれき]を定期的[ていきてき]に見直[みなお]す習慣[しゅうかん]を持[も]つことが望[のぞ]ましい。',
    translationId:
      'Pembayaran lewat ponsel pintar dan kartu IC transportasi makin meluas sehingga menghemat repotnya mengeluarkan uang receh. Di sisi lain, turut disoroti persoalan bahwa rasa memakai uang menjadi samar sehingga pengeluaran bertambah tanpa disadari. Sembari menikmati kemudahannya, sebaiknya memiliki kebiasaan meninjau riwayat transaksi secara berkala.',
    keyVocab: [
      { ja: '手間が省ける', reading: 'てまがはぶける', id: 'menghemat kerepotan' },
      { ja: '薄れる', reading: 'うすれる', id: 'memudar / menipis' },
      { ja: '享受する', reading: 'きょうじゅする', id: 'menikmati manfaat' },
    ],
    questions: [
      {
        id: 'dn2-4-q1',
        questionJa: 'キャッシュレス決済の課題として挙げられていることは何か。',
        questionId: 'Masalah apa yang disoroti dari pembayaran nontunai?',
        options: [
          '使える店舗がまだ極端に少ないこと',
          'お金を使う実感が薄れ、気づかぬうちに支出が増えやすいこと',
          '小銭が増えて財布が重くなること',
          '利用履歴が確認できないこと',
        ],
        correctIndex: 1,
        explanationId:
          'Tertulis setelah 一方で: 「お金を使っている実感が薄れ、気づかないうちに支出が増えてしまう」.',
      },
    ],
  },

  // N1 (+2 -> total 4)
  {
    id: 'dokkai-n1-3',
    level: 'N1',
    categoryId: 'Opini Kritis',
    titleJa: '効率化の落とし穴',
    titleRuby: '効率化[こうりつか]の落[お]とし穴[あな]',
    titleId: 'Jebakan Efisiensi Berlebihan',
    readTimeMin: 4,
    bodyRuby:
      '業務[ぎょうむ]の無駄[むだ]を削[けず]ぎ落[お]とし、最短距離[さいたんきょり]で成果[せいか]を追求[ついきゅう]する姿勢[しせい]は現代社会[げんだいしゃかい]において美徳[びとく]とされがちだ。だが、一見[いっけん]すると非効率[ひこうりつ]に映[うつ]る遠回[とおまわ]りや雑談[ざつだん]のなかにこそ、既存[きそん]の枠組[わくぐ]みを超[こ]える発想[はっそう]の種[たね]が潜[ひそ]んでいることがある。短期的な生産性[せいさんせい]だけを尺度[しゃくど]にすべてを切り捨[す]ててしまえば、組織[そしき]は長期的[ちょうきてき]な創造力[そうぞうりょく]を損[そこ]ないかねない。',
    translationId:
      'Sikap memangkas segala hal yang dianggap sia-sia dan mengejar hasil lewat jarak terpendek kerap dianggap kebajikan di masyarakat modern. Namun, justru di dalam jalan memutar atau obrolan ringan yang sekilas tampak tidak efisien, sering tersimpan benih gagasan yang melampaui kerangka lama. Jika memangkas segalanya hanya dengan tolok ukur produktivitas jangka pendek, organisasi berisiko kehilangan daya cipta jangka panjangnya.',
    keyVocab: [
      { ja: '削ぎ落とす', reading: 'そぎおとす', id: 'memangkas habis' },
      { ja: '尺度', reading: 'しゃくど', id: 'tolok ukur / skala penilaian' },
      { ja: '損ないかねない', reading: 'そこないかねない', id: 'berisiko merusak / menghilangkan' },
    ],
    questions: [
      {
        id: 'dn1-3-q1',
        questionJa: '筆者が過度な効率化に対して懸念していることは何か。',
        questionId: 'Apa kekhawatiran penulis terhadap efisiensi yang berlebihan?',
        options: [
          '短期的な生産性がすぐに低下してしまうこと',
          '既存の枠組みを超える長期的な創造力が損なわれる恐れがあること',
          '業務の手順が複雑になって時間がかかること',
          '雑談が増えすぎて仕事が進まなくなること',
        ],
        correctIndex: 1,
        explanationId:
          'Kalimat terakhir memperingatkan bahwa memangkas segalanya demi efisiensi jangka pendek berisiko menggerus kreativitas jangka panjang (長期的な創造力を損ないかねない).',
      },
    ],
  },
  {
    id: 'dokkai-n1-4',
    level: 'N1',
    categoryId: 'Bahasa & Komunikasi',
    titleJa: '「聞く力」の再定義',
    titleRuby: '「聞[き]く力[ちから]」の再定義[さいていぎ]',
    titleId: 'Mendefinisikan Ulang Daya Mendengar',
    readTimeMin: 4,
    bodyRuby:
      '人[ひと]の話[はなし]を聞[き]くという行為[こうい]は、単[たん]に相手[あいて]の発言[はつげん]を黙[だま]って受[う]け止[と]める受動的[じゅどうてき]な作業[さぎょう]ではない。言葉[ことば]の背後[はいご]にある前提[ぜんてい]や感情[かんじょう]の揺[ゆ]れをくみ取[と]り、適切[てきせつ]な問[と]いを返[かえ]すことで、話[はな]し手[て]自身[じしん]も言語化[げんごか]できていなかった本音[ほんね]に気[き]づくことがある。真[しん]の傾聴[けいちょう]とは、対話[たいわ]を通[つう]じて新[あら]たな意味[いみ]を共[とも]に紡[つむ]ぎ出[だ]す能動的[のうどうてき]な営[いとな]みなのである。',
    translationId:
      'Tindakan mendengarkan orang lain bukanlah pekerjaan pasif yang sekadar diam menerima ucapan lawan bicara. Dengan menangkap asumsi dan getaran emosi di balik kata-kata lalu mengembalikan pertanyaan yang tepat, pembicara sendiri kadang menyadari isi hati yang sebelumnya belum mampu diungkapkan. Mendengarkan secara sejati adalah aktivitas aktif yang bersama-sama merajut makna baru melalui dialog.',
    keyVocab: [
      { ja: 'くみ取る', reading: 'くみとる', id: 'menangkap / memahami maksud tersirat' },
      { ja: '傾聴', reading: 'けいちょう', id: 'mendengarkan dengan saksama' },
      { ja: '紡ぎ出す', reading: 'つむぎだす', id: 'merajut / melahirkan (makna/kata)' },
    ],
    questions: [
      {
        id: 'dn1-4-q1',
        questionJa: '筆者が述べる「真の傾聴」の特徴として最も適切なものはどれか。',
        questionId: 'Manakah ciri "mendengarkan sejati" menurut penulis?',
        options: [
          '途中で質問を一切せず、最後まで黙って聞き続けること',
          '相手の言葉の裏にある前提や感情をくみ取り、対話で新たな意味を生み出すこと',
          '自分の意見を先に提示して、相手の考えを素早く誘導すること',
          '発言の内容を正確に記録して客観的に評価すること',
        ],
        correctIndex: 1,
        explanationId:
          'Penulis mendefinisikan 真の傾聴 sebagai aktivitas aktif (能動的な営み) yang menangkap latar belakang/emosi dan merajut makna baru bersama melalui dialog.',
      },
    ],
  },
];

export const GRADED_DOKKAI_PASSAGES: GradedDokkaiPassage[] = [
  ...MINI_DOKKAI_PASSAGES.map((passage) => {
    const override = EXISTING_RUBY_OVERRIDES[passage.id];
    const bodyRuby = override?.bodyRuby ?? passage.bodyJa;
    return {
      ...passage,
      categoryId: override?.categoryId ?? 'Bacaan Pendek',
      titleRuby: override?.titleRuby ?? passage.titleJa,
      bodyRuby,
      bodyJa: passage.bodyJa,
    };
  }),
  ...ADDITIONAL_GRADED_PASSAGES.map((passage) => ({
    ...passage,
    bodyJa: stripRubyMarkup(passage.bodyRuby),
  })),
];

export function getGradedDokkaiByLevel(
  level: JlptLevel,
): GradedDokkaiPassage[] {
  return GRADED_DOKKAI_PASSAGES.filter((p) => p.level === level);
}
