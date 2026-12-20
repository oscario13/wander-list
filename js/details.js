/*
  How big every piece is, and its record in the museum's Open Data, for
  the "About this piece" panel (js/piece-sheet.js). Checked against the
  museum's pages on 19 December 2026.

  size: [height, width, kind] in centimeters. The width is null where the
  museum gives only the height. kind says how to put it in words: "t" tall
  and wide, "l" long and wide (flat pieces, drawn upright), "d" across and
  tall (round and shallow), "r" a round mirror, "b" the ivory ball on its
  chains. record and no: the piece's Open Data page and number. photos: how
  many high-resolution photos its viewer there has (0: it has no viewer).
  of: which one was measured, for a set. title: what Open Data calls the piece, where that differs, for the credit.
*/
(function (root) {
  const DETAILS = {
    "coiled-dragon-pan": {"size": [16.3, 43, "d"], "record": 191, "no": "中銅001513", "photos": 25},
    "ya-chou-fang-zun": {"size": [39.1, 29.9, "t"], "record": 201, "no": "中銅001870", "photos": 25},
    "turquoise-yue": {"size": [20, 13.5, "l"], "record": 195, "no": "購銅000107", "photos": 7},
    "ya-qin-zun": {"size": [28, null, "t"], "record": 2829, "no": "中銅000819", "photos": 13},
    "ya-chou-gui": {"size": [18.5, null, "t"], "record": 211, "no": "故銅002379", "photos": 18},
    "double-dragon-gui": {"size": [21.3, null, "t"], "record": 338, "no": "故銅002388", "photos": 23},
    "kang-hou-ding": {"size": [27.8, 20.4, "t"], "record": 280, "no": "中銅000123", "photos": 12},
    "phoenix-gui": {"size": [28.2, null, "t"], "record": 5862, "no": "中銅000464", "photos": 10},
    "zu-yi-zun": {"size": [34.5, 25.6, "t"], "record": 304, "no": "故銅002390", "photos": 23},
    "bo-ding-he": {"size": [24.9, null, "t"], "record": 1420, "no": "故銅002389", "photos": 13},
    "xuan-ji-gui": {"size": [13.6, null, "t"], "record": 1397, "no": "中銅000097", "photos": 14},
    "mao-gong-ding": {"size": [53.8, 47, "t"], "record": 1438, "no": "中銅000651", "photos": 41},
    "sanshi-pan": {"size": [20.6, 54.6, "d"], "record": 1462, "no": "故銅002376", "photos": 36, "title": "散盤"},
    "zhou-bell": {"size": [65.6, 35.2, "t"], "record": 1464, "no": "故銅002377", "photos": 16},
    "song-hu": {"size": [63, null, "t"], "record": 1458, "no": "中銅001888", "photos": 43},
    "le-ji-xian-xu": {"size": [17.7, null, "t"], "record": 1453, "no": "故銅001941", "photos": 13},
    "zifan-bells": {"size": [71.2, 38.2, "t"], "record": 14849, "no": "購銅000090", "photos": 11, "title": "子犯龢鐘", "of": ["the largest bell", "最大的一口"]},
    "kui-dragon-pan": {"size": [11.1, null, "t"], "record": 6322, "no": "中銅001298", "photos": 4},
    "hui-snake-ding": {"size": [9, 22, "t"], "record": 47087, "no": "購銅000208", "photos": 10},
    "hunting-hu": {"size": [36.6, 27, "t"], "record": 1760, "no": "中銅001280", "photos": 28},
    "xi-zun": {"size": [28.5, 39.7, "t"], "record": 47077, "no": "故銅002382", "photos": 22},
    "qin-measure": {"size": [6.2, 21.9, "t"], "record": 47082, "no": "中銅000106", "photos": 24},
    "ram-lei": {"size": [37.3, null, "t"], "record": 180, "no": "故銅002383", "photos": 20},
    "tlv-mirror": {"size": [16.6, 16.6, "r"], "record": 5244, "no": "故銅000506", "photos": 2},
    "jia-liang": {"size": [25.6, null, "t"], "record": 422, "no": "故銅002384", "photos": 23},
    "boshan-zun": {"size": [19.6, null, "t"], "record": 225, "no": "故銅002044", "photos": 20},
    "hooked-cloud-pei": {"size": [14.2, 19.1, "t"], "record": 52219, "no": "購玉000271", "photos": 18},
    "pig-dragon": {"size": [7.8, 5.6, "t"], "record": 52252, "no": "購玉000316", "photos": 9},
    "jade-cong": {"size": [47.2, 7.8, "t"], "record": 359, "no": "故玉002037", "photos": 24},
    "jade-gui": {"size": [24.6, 7, "l"], "record": 778, "no": "故玉002100", "photos": 12},
    "eagle-gui": {"size": [30.7, 7.2, "l"], "record": 777, "no": "故玉001856", "photos": 11},
    "dragon-phoenix-jade": {"size": [11.35, 5, "l"], "record": 361, "no": "故雜000960", "photos": 12},
    "bi-xie": {"size": [9.3, 13.6, "t"], "record": 223, "no": "故玉002789", "photos": 12},
    "lotus-leaf-wash": {"size": [9.5, 15.2, "t"], "record": 83, "no": "故玉001859", "photos": 13, "title": "玉荷葉杯"},
    "jade-duck": {"size": [4.5, 8.5, "t"], "record": 84, "no": "故玉003698", "photos": 19, "title": "玉鴨"},
    "white-gui-pitcher": {"size": [29.5, null, "t"], "record": 43475, "no": "贈瓷000445", "photos": 0},
    "black-stem-cup": {"size": [24, 11, "t"], "record": 43477, "no": "贈瓷000447", "photos": 9},
    "cocoon-jar": {"size": [32, null, "t"], "record": 1466, "no": "故雜001175", "photos": 25},
    "tang-lady": {"size": [75.5, 26.6, "t"], "record": 2628, "no": "贈瓷000434", "photos": 0},
    "tang-lady-polo": {"size": [35.5, 33.2, "t"], "record": 43011, "no": "購瓷000134", "photos": 12},
    "xing-flask": {"size": [20.2, null, "t"], "record": 1467, "no": "中瓷004012", "photos": 6},
    "yue-washer": {"size": [10.3, 30.7, "d"], "record": 1468, "no": "故瓷014979", "photos": 4},
    "baby-pillow": {"size": [18.8, 31, "t"], "record": 72, "no": "故瓷004923", "photos": 32},
    "ru-narcissus-bowl": {"size": [6.9, 23, "t"], "record": 34, "no": "故瓷017851", "photos": 82},
    "guan-washer": {"size": [9.3, 16.9, "t"], "record": 22, "no": "故瓷014018", "photos": 5},
    "longquan-vase": {"size": [25.5, null, "t"], "record": 49, "no": "故瓷017827", "photos": 5},
    "jun-pillow": {"size": [13.4, 30.8, "t"], "record": 1319, "no": "故瓷017425", "photos": 20},
    "ge-stem-bowl": {"size": [10.4, 13, "t"], "record": 2748, "no": "故瓷017708", "photos": 7},
    "blue-white-flask": {"size": [29.7, null, "t"], "record": 1479, "no": "故瓷012549", "photos": 15},
    "doucai-chicken-cup": {"size": [4, 8.3, "t"], "record": 1782, "no": "故瓷005192", "photos": 12},
    "hundred-deer-zun": {"size": [34.6, null, "t"], "record": 2322, "no": "故瓷012030", "photos": 38},
    "red-glaze-zun": {"size": [25.6, null, "t"], "record": 1792, "no": "故瓷014307", "photos": 4, "title": "寶石紅釉觀音瓶"},
    "falangcai-teapot": {"size": [9.2, null, "t"], "record": 1135, "no": "故瓷017753", "photos": 7},
    "qianlong-vase": {"size": [23.5, 18.5, "t"], "record": 2, "no": "故瓷017646", "photos": 10},
    "eight-trigram-vase": {"size": [19.5, null, "t"], "record": 2725, "no": "故瓷017214", "photos": 1},
    "elephant-zun": {"size": [27.5, 25.5, "t"], "record": 41437, "no": "故瓷010711", "photos": 11},
    "red-gold-jar": {"size": [16.5, null, "t"], "record": 1206, "no": "故瓷008208", "photos": 2},
    "fish-dragon-vase": {"size": [51.6, 33.5, "t"], "record": 1807, "no": "故瓷017960", "photos": 12},
    "silver-raft-cup": {"size": [14.8, 23.6, "t"], "record": 1516, "no": "中雜000100", "photos": 8, "title": "「張騫乘槎」銀槎"},
    "cloisonne-lotus-box": {"size": [6.3, 12.4, "d"], "record": 1520, "no": "中琺000714", "photos": 15},
    "duck-censer": {"size": [24, 25, "t"], "record": 1526, "no": "故琺001005", "photos": 12},
    "ming-lacquer-cabinet": {"size": [41.2, 48.4, "t"], "record": 62081, "no": "故漆000439", "photos": 8, "title": "剔紅雲龍紋小櫃多寶格"},
    "enamel-dragon-vase": {"size": [21.3, null, "t"], "record": 1607, "no": "故琺000690", "photos": 9},
    "bamboo-monkey-horse": {"size": [3.7, 6.7, "t"], "record": 24262, "no": "故雕000117", "photos": 7},
    "flint-case": {"size": [4.5, 6.5, "t"], "record": 62845, "no": "故雜000855", "photos": 6, "title": "鍍金嵌松石珊瑚火鐮盒"},
    "coral-kuixing": {"size": [34.5, 18.1, "t"], "record": 63290, "no": "故雜001375", "photos": 1},
    "bovet-watch": {"size": [4.66, 3.32, "t"], "record": 65069, "no": "故雜003278", "photos": 8},
    "ivory-ball": {"size": [54.8, 10.1, "b"], "record": 1, "no": "故雕000055", "photos": 65}
  };
  const ARCHIVE = "https://digitalarchive.npm.gov.tw/opendata";
  const PHONE = Object.freeze({ h: 15, w: 7.2 });   // a typical phone, to compare with

  // "39.1 cm tall, 29.9 cm wide", in either language
  function sizeWords(id, zh) {
    const d = DETAILS[id];
    if (!d) return "";
    const [h, w, kind] = d.size;
    if (kind === "r") return zh ? `直徑${h}公分` : `${h} cm across`;
    if (kind === "b") return zh ? `連同鏈子全長${h}公分，球的直徑${w}公分` : `${h} cm from hook to tassel; the ball is ${w} cm across`;
    if (kind === "d") return zh ? `直徑${w}公分，高${h}公分` : `${w} cm across, ${h} cm tall`;
    const tall = zh ? `${kind === "l" ? "長" : "高"}${h}公分` : `${h} cm ${kind === "l" ? "long" : "tall"}`;
    const words = w ? tall + (zh ? `，寬${w}公分` : `, ${w} cm wide`) : tall;
    return d.of ? words + (zh ? `（${d.of[1]}）` : ` (${d.of[0]})`) : words;
  }

  // the museum's viewer, where you can zoom right in; its record page for a piece without one
  function closeUp(id) {
    const d = DETAILS[id];
    if (!d) return null;
    return d.photos
      ? `${ARCHIVE}/Integrate/IIIFViewer?id=${d.record}&dep=U&imageName=`
      : `${ARCHIVE}/Pub/Detail/${d.record}?dep=U&mode=full`;
  }

  const api = { DETAILS, PHONE, sizeWords, closeUp };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.WanderDetails = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
