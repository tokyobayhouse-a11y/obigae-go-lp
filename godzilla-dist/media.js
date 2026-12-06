// ゴジラずかん v30 - 画像・なきごえの場所
// assets/ に本物の画像があれば そちら、なければ 旧イラスト(images-old/)
(function() {
  const M = window.MEDIA_MANIFEST || {};
  function img(id, n) {
    n = n || 1;
    const e = M[id];
    if (e && e.images && e.images.length) {
      const f = e.images[Math.min(n, e.images.length) - 1];
      return "assets/images/" + f;
    }
    return `images-old/${id}-${n}.jpg`;
  }
  // 小さい版(一覧・カード用)
  function thumb(id, n) {
    const u = img(id, n);
    return u.startsWith("assets/images/") ? u.replace("assets/images/", "assets/thumbs/") : u;
  }
  function imgCount(id) {
    const e = M[id];
    return e && e.images ? e.images.length : 3;
  }
  function roar(id) {
    const e = M[id];
    return e && e.sound ? "assets/sounds/" + e.sound : null;
  }
  window.Media = { img, thumb, imgCount, roar };
})();
