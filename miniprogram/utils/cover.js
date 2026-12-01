const artwork = {
  walk: '/assets/river.jpg', cinema: '/assets/cinema.jpg', lift: '/assets/gym.jpg',
  food: '/assets/food.jpg', show: '/assets/anime.jpg', run: '/assets/run.jpg'
};
const defaults = { moment: artwork.walk, movie: artwork.cinema, gym: artwork.lift, ledger: '/assets/wallet.svg' };

function recordCover(entry) {
  const media = (entry.attachments || []).find(item => (
    (item.filePath || item.mediaUrl) && item.type !== 'video' && !item.video
  ));
  return (media && (media.filePath || media.mediaUrl))
    || (entry.catalog && entry.catalog.coverUrl)
    || artwork[entry.id]
    || defaults[entry.kind];
}
module.exports = { recordCover };
