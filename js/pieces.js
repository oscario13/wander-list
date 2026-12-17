/*
  The pieces in the ring: the museum's best-known treasures, the ones
  people come to Taipei to see, top floor down. `hook` is the one-line
  reason to go and look, shown under the name when the piece turns to
  face you (wording drawn from the piece's label in js/collection.js).
  `photo` is the museum's open-data photograph in images/.
*/
(function (root) {
  const PIECES = [
    { id: "mao-gong-ding", name: "Ding of Duke Mao", zh: "毛公鼎", floor: 3, room: "305",
      hook: "The longest inscription on any known bronze: about 500 characters.", hookZh: "目前所知最長的青銅器銘文，約五百字。" },
    { id: "sanshi-pan", name: "Basin of San", zh: "散氏盤", floor: 3, room: "305",
      hook: "A land deal between two states, cast inside in 350 characters.", hookZh: "盤內350字，記下兩國的土地交割。" },
    { id: "zhou-bell", name: "Bell of Zong Zhou", zh: "宗周鐘（㝬鐘）", floor: 3, room: "305",
      hook: "A Western Zhou royal bell, with 111 characters from hard times.", hookZh: "西周晚期的王室甬鐘，鑄有111字銘文。" },
    { id: "jade-cong", name: "Jade Cong", zh: "玉琮", floor: 3, room: "306",
      hook: "Made by the Liangzhu culture more than four thousand years ago.", hookZh: "四千多年前良渚文化的作品。" },
    { id: "pig-dragon", name: "Jade Pig-dragon", zh: "玉豬龍", floor: 3, room: "306",
      hook: "Curled up like an embryo, only 7.8 centimeters tall.", hookZh: "蜷成一圈，高只有7.8公分。" },
    { id: "ru-narcissus-bowl", name: "Ru Narcissus Basin", zh: "汝窯 青瓷無紋水仙盆", floor: 2, room: "205",
      hook: "Sky-blue Ru glaze without a single crackle. Almost unheard of.", hookZh: "天青釉純淨無紋片，傳世汝窯中非常罕見。" },
    { id: "baby-pillow", name: "Ding Ware Baby Pillow", zh: "定窯 白瓷嬰兒枕", floor: 2, room: "205",
      hook: "Yes, it's a pillow. The child's back is where your head goes.", hookZh: "沒錯，這是枕頭！小孩的背就是枕的地方。" },
    { id: "doucai-chicken-cup", name: "Chicken Cup", zh: "鬥彩雞缸杯", floor: 2, room: "205",
      hook: "Just 4 centimeters tall, yet a pair already cost a fortune in the late Ming.", hookZh: "高只有4公分，晚明已「一雙值錢十萬」。" },
    { id: "qianlong-vase", name: "Revolving Goldfish Vase", zh: "霽青描金游魚轉心瓶", floor: 2, room: "205",
      hook: "A vase inside a vase: turn the neck and the goldfish swim.", hookZh: "瓶中有瓶，轉動瓶頸，金魚就游了起來。" },
    { id: "tang-lady-polo", name: "Tang Lady Playing Polo", zh: "三彩馬球仕女俑", floor: 2, room: "201",
      hook: "A Tang lady on horseback, polo stick in hand.", hookZh: "騎馬持桿的唐代仕女，正在打馬球。" },
    { id: "ivory-ball", name: "Ivory Concentric Balls", zh: "象牙雕鏤空人物套球", floor: 1, room: "106",
      hook: "Eighteen balls nested one inside another, and every layer still turns.", hookZh: "十八層一層套一層，每層都還能轉動。" },
    { id: "bamboo-monkey-horse", name: "Monkey on a Horse", zh: "竹根雕馬上封侯", floor: 1, room: "106",
      hook: "A horse and a little monkey with a peach, in 6.7 cm of bamboo root.", hookZh: "6.7公分的竹根，刻出駿馬和捧桃的小猴。" }
  ];
  root.PIECES = PIECES.map(p => ({ ...p, photo: `images/${p.id}.jpg` }));
})(window);
