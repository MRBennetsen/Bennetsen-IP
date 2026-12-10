const fs = require('fs');
const path = require('path');
const { renderHtml } = require('../api/shared/page');

const outPath = path.join(__dirname, '..', 'app', 'index.html');
fs.writeFileSync(outPath, renderHtml(null), 'utf8');
console.log(`Synced ${outPath}`);
