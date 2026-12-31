// Packs the app into one file, dist/Atelier-Wardrobe.html, that opens with a double-click. Run: npm run build
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(R, f), 'utf8');
const css = f => rd(f).replace(/url\(\.\.\/\.\.\/(assets\/fonts\/[^)]+)\)/g, (_, p) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(R, p)).toString('base64')})`);
const html = rd('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, f) => `<style>${css(f)}</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>\n${rd(f).replace(/<\/script/gi, '<\\/script')}\n</script>`);
fs.mkdirSync(path.join(R, 'dist'), { recursive: true });
fs.writeFileSync(path.join(R, 'dist/Atelier-Wardrobe.html'), html);
console.log('Built dist/Atelier-Wardrobe.html', Math.round(html.length / 1024) + ' KB');
